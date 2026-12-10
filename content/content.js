/**
 * MD Reader Pro - Content Script
 * High-performance, rich markdown rendering engine for Chrome
 */

(function () {
  'use strict';

  // Prevent double injection
  if (window.__MD_READER_INITIALIZED__) return;
  window.__MD_READER_INITIALIZED__ = true;

  // 1. Detection: Is this a Markdown file/page?
  function isMarkdownPage() {
    const url = window.location.href;
    const pathname = window.location.pathname.toLowerCase();
    const isMdExt = /\.(md|markdown|mdown|mkd|mdwn)($|\?|#)/i.test(url) || /\.(md|markdown|mdown|mkd|mdwn)$/i.test(pathname);
    const isTextDoc = document.contentType === 'text/markdown' || 
                      document.contentType === 'text/x-markdown' ||
                      (document.contentType === 'text/plain' && isMdExt);
    const isLocalPre = window.location.protocol === 'file:' && isMdExt;

    return isMdExt || isTextDoc || isLocalPre || window.__MD_READER_FORCE__;
  }

  if (!isMarkdownPage()) {
    // Listen for manual trigger from popup / background
    chrome.runtime?.onMessage?.addListener((req, sender, sendResponse) => {
      if (req.action === 'toggle-render') {
        window.__MD_READER_FORCE__ = true;
        initMDReader();
        sendResponse({ success: true });
      }
    });
    return;
  }

  // 2. Default Configuration & Storage
  const DEFAULT_SETTINGS = {
    theme: 'dark', // 'dark', 'light', 'dracula', 'sepia', 'cyberpunk', 'nord'
    centerContent: true,
    contentWidth: 860,
    fontFamily: 'sans', // 'sans', 'inter', 'serif', 'mono'
    fontSize: 16,
    lineHeight: 1.65,
    autoRefresh: true,
    autoRefreshInterval: 2, // seconds
    customCss: '/* Add your custom styles here */\n',
    plugins: {
      highlight: true,
      copyButton: true,
      codeLineNumbers: false,
      katex: true,
      mermaid: true,
      taskList: true,
      emojis: true,
      callouts: true,
      headingAnchors: true,
      lightbox: true
    },
    sidebarOpen: true,
    sidebarTab: 'outline', // 'outline' | 'folder'
    viewMode: 'rendered', // 'rendered' | 'raw' | 'split'
    recentFiles: []
  };

  let settings = { ...DEFAULT_SETTINGS };
  let originalRawMarkdown = '';
  let autoRefreshTimer = null;
  let activeHeadingId = null;
  let scrollspyObserver = null;
  let openSearch = null;

  // Comprehensive Markdown Emoji Mapping
  const EMOJI_MAP = {
    ':smile:': '😄', ':laughing:': '😆', ':blush:': '😊', ':heart:': '❤️', ':rocket:': '🚀',
    ':white_check_mark:': '✅', ':check:': '✅', ':x:': '❌', ':warning:': '⚠️', ':tada:': '🎉',
    ':sparkles:': '✨', ':fire:': '🔥', ':star:': '⭐', ':bulb:': '💡', ':memo:': '📝',
    ':book:': '📖', ':books:': '📚', ':link:': '🔗', ':lock:': '🔒', ':key:': '🔑',
    ':hammer:': '🔨', ':wrench:': '🔧', ':gear:': '⚙️', ':bug:': '🐛', ':package:': '📦',
    ':art:': '🎨', ':zap:': '⚡', ':eyes:': '👀', ':point_right:': '👉', ':thumbsup:': '👍',
    ':+1:': '👍', ':-1:': '👎', ':clap:': '👏', ':wave:': '👋', ':pin:': '📌',
    ':calendar:': '📅', ':chart_with_upwards_trend:': '📈', ':construction:': '🚧',
    ':100:': '💯', ':bell:': '🔔', ':mega:': '📣', ':speech_balloon:': '💬',
    ':computer:': '💻', ':globe_with_meridians:': '🌐', ':shield:': '🛡️', ':hourglass:': '⏳'
  };

  // 3. Settings Normalization & Storage Validation
  function normalizeSettings(raw) {
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
    const s = { ...DEFAULT_SETTINGS, ...raw };
    s.fontSize = Math.min(24, Math.max(13, parseInt(s.fontSize, 10) || 16));
    s.contentWidth = Math.min(1600, Math.max(550, parseInt(s.contentWidth, 10) || 860));
    s.lineHeight = Math.min(2.3, Math.max(1.3, parseFloat(s.lineHeight) || 1.65));
    s.autoRefreshInterval = Math.min(30, Math.max(1, parseInt(s.autoRefreshInterval, 10) || 2));
    const validThemes = ['dark', 'light', 'dracula', 'sepia', 'cyberpunk', 'nord'];
    if (!validThemes.includes(s.theme)) s.theme = 'dark';
    const validFonts = ['sans', 'inter', 'serif', 'mono', 'dyslexic'];
    if (!validFonts.includes(s.fontFamily)) s.fontFamily = 'sans';
    s.plugins = { ...DEFAULT_SETTINGS.plugins, ...(raw.plugins || {}) };
    s.recentFiles = Array.isArray(raw.recentFiles) ? raw.recentFiles.slice(0, 8) : [];
    return s;
  }

  function initMDReader() {
    // Capture raw markdown text from DOM
    let rawText = '';
    const preEl = document.querySelector('body > pre');
    if (preEl) {
      rawText = preEl.textContent || '';
      preEl.classList.add('md-reader-hidden-source');
    } else {
      rawText = document.body.innerText || '';
    }
    originalRawMarkdown = rawText;

    // Load persisted settings
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['md_reader_settings'], (res) => {
        if (res.md_reader_settings) {
          settings = normalizeSettings(res.md_reader_settings);
        }
        buildAppLayout();
        saveRecentFile(getDocTitle(), window.location.href);
      });
    } else {
      // LocalStorage fallback
      try {
        const saved = localStorage.getItem('md_reader_settings');
        if (saved) settings = normalizeSettings(JSON.parse(saved));
      } catch (e) {}
      buildAppLayout();
    }
  }

  function saveSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ md_reader_settings: settings });
    } else {
      try {
        localStorage.setItem('md_reader_settings', JSON.stringify(settings));
      } catch (e) {}
    }
  }

  function getDocTitle() {
    try {
      const parts = window.location.pathname.split('/');
      const last = parts[parts.length - 1];
      if (last) return decodeURIComponent(last);
    } catch (e) {}
    return 'Document.md';
  }

  function saveRecentFile(name, url) {
    if (!settings.recentFiles) settings.recentFiles = [];
    settings.recentFiles = settings.recentFiles.filter(f => f.url !== url);
    settings.recentFiles.unshift({
      name: String(name || 'Document.md').slice(0, 100),
      url: String(url || '').slice(0, 500),
      time: new Date().toLocaleTimeString()
    });
    if (settings.recentFiles.length > 8) settings.recentFiles.pop();
    saveSettings();
  }

  // 4. Build Complete UI Architecture
  function buildAppLayout() {
    document.documentElement.classList.add('md-reader-active');
    document.body.classList.add('md-reader-active');
    document.body.setAttribute('data-theme', settings.theme);

    // Remove any previously injected reader app
    const oldApp = document.getElementById('md-reader-app');
    if (oldApp) oldApp.remove();

    const app = document.createElement('div');
    app.id = 'md-reader-app';
    if (!settings.centerContent) app.classList.add('align-left');

    const fileName = getDocTitle();
    document.title = fileName + ' - MD Reader';

    app.innerHTML = `
      <!-- Top Navigation Bar -->
      <header id="md-reader-topbar">
        <div class="md-nav-left">
          <div class="md-brand" id="md-btn-brand" title="MD Reader Pro">
            <svg class="md-brand-icon" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="7" fill="url(#brandGrad)"/>
              <path d="M7 23V9L12 15L17 9V23M21 16L24.5 19.5L28 16M24.5 10V19" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
              <defs>
                <linearGradient id="brandGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#0284c7"/>
                  <stop offset="1" stop-color="#6366f1"/>
                </linearGradient>
              </defs>
            </svg>
            <span>MD Reader</span>
          </div>

          <button class="md-btn ${settings.sidebarOpen ? 'active' : ''}" id="md-btn-toggle-sidebar" title="Toggle Outline / Sidebar (Alt+O)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            <span>Outline</span>
          </button>

          <div class="md-doc-title" title="${escapeHtml(window.location.href)}">${escapeHtml(fileName)}</div>

          <div class="md-live-badge ${settings.autoRefresh ? '' : 'disabled'}" id="md-live-badge" title="Auto-refresh status. Click to toggle.">
            <div class="md-live-dot"></div>
            <span id="md-live-text">${settings.autoRefresh ? 'Live Sync' : 'Sync Off'}</span>
          </div>
        </div>

        <div class="md-nav-center">
          <!-- View Modes: Rendered / Source / Split -->
          <div style="display:flex; background:var(--md-bg); border:1px solid var(--md-border); border-radius:6px; padding:2px;">
            <button class="md-btn md-btn-icon-only ${settings.viewMode === 'rendered' ? 'active' : ''}" id="md-btn-view-rendered" title="Rendered View" style="border:none; height:26px; width:28px;">👁️</button>
            <button class="md-btn md-btn-icon-only ${settings.viewMode === 'split' ? 'active' : ''}" id="md-btn-view-split" title="Side-by-Side Split View" style="border:none; height:26px; width:28px;">🔀</button>
            <button class="md-btn md-btn-icon-only ${settings.viewMode === 'raw' ? 'active' : ''}" id="md-btn-view-raw" title="Raw Markdown View" style="border:none; height:26px; width:28px;">📝</button>
          </div>
        </div>

        <div class="md-nav-right">
          <button class="md-btn md-btn-icon-only" id="md-btn-search" title="Search in Document (Ctrl+F)">🔍</button>
          
          <button class="md-btn" id="md-btn-theme" title="Switch Theme">
            <span id="md-theme-icon">🌙</span>
            <span id="md-theme-label" style="text-transform: capitalize;">${settings.theme}</span>
          </button>

          <button class="md-btn md-btn-icon-only" id="md-btn-export-pdf" title="Print / Export to PDF">🖨️</button>

          <button class="md-btn md-btn-icon-only" id="md-btn-zen" title="Zen / Fullscreen Mode">⛶</button>

          <button class="md-btn" id="md-btn-settings" title="Settings & Plugins">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            <span>Options</span>
          </button>
        </div>
      </header>

      <!-- Quick Search Floating Bar -->
      <div class="md-search-container" id="md-search-bar">
        <input type="text" class="md-search-input" id="md-search-input" placeholder="Search in document..." />
        <span class="md-search-count" id="md-search-count">0/0</span>
        <button class="md-btn md-btn-icon-only" id="md-search-prev" style="height:26px; width:26px;" title="Previous Match">▲</button>
        <button class="md-btn md-btn-icon-only" id="md-search-next" style="height:26px; width:26px;" title="Next Match">▼</button>
        <button class="md-btn md-btn-icon-only" id="md-search-close" style="height:26px; width:26px;" title="Close Search">✕</button>
      </div>

      <!-- Main Workspace -->
      <div id="md-reader-workspace">
        <!-- Sidebar: Outline & Folder Directory -->
        <aside id="md-reader-sidebar" class="${settings.sidebarOpen ? '' : 'collapsed'}">
          <div class="md-sidebar-tabs">
            <div class="md-sidebar-tab ${settings.sidebarTab === 'outline' ? 'active' : ''}" id="md-tab-outline">Outline</div>
            <div class="md-sidebar-tab ${settings.sidebarTab === 'folder' ? 'active' : ''}" id="md-tab-folder">Files & Folder</div>
          </div>

          <!-- Outline Panel -->
          <div class="md-sidebar-panel ${settings.sidebarTab === 'outline' ? 'active' : ''}" id="md-panel-outline">
            <input type="text" class="md-outline-search" id="md-outline-filter" placeholder="Filter headings..." />
            <div class="md-outline-tree" id="md-outline-container">
              <div style="color:var(--md-text-muted); font-size:12px; padding:10px;">Generating outline...</div>
            </div>
          </div>

          <!-- Folder Directory Panel -->
          <div class="md-sidebar-panel ${settings.sidebarTab === 'folder' ? 'active' : ''}" id="md-panel-folder">
            <div class="md-folder-section">
              <div class="md-folder-title">Current File</div>
              <div class="md-file-card">
                <div class="md-file-card-name">${escapeHtml(fileName)}</div>
                <div class="md-file-card-path">${escapeHtml(window.location.href)}</div>
              </div>
            </div>

            <div class="md-folder-section">
              <div class="md-folder-title">Open Local Markdown File</div>
              <div class="md-file-upload-box" id="md-file-dropzone">
                <div style="font-size:24px; margin-bottom:6px;">📂</div>
                <div style="font-size:12px; font-weight:600; color:var(--md-text);">Click to select file</div>
                <div style="font-size:11px; color:var(--md-text-muted); margin-top:2px;">or drag & drop .md here</div>
                <input type="file" id="md-file-input" accept=".md,.markdown,.mdown,.txt" style="display:none;" />
              </div>
            </div>

            <div class="md-folder-section">
              <div class="md-folder-title">Recent Files</div>
              <div class="md-recent-list" id="md-recent-list">
                ${renderRecentFilesList()}
              </div>
            </div>
          </div>
        </aside>

        <!-- Main Reading Area -->
        <main id="md-reader-main">
          <div class="md-view-wrapper">
            <!-- Source Viewer (for Split / Raw view) -->
            <pre id="md-reader-source-viewer"></pre>

            <!-- Rendered Markdown Article Container -->
            <div id="md-reader-container">
              <article id="md-reader-article"></article>
            </div>
          </div>
        </main>
      </div>

      <!-- Settings & Plugins Drawer -->
      <div id="md-settings-drawer">
        <div class="md-drawer-header">
          <div class="md-drawer-title">Reader Settings & Plugins</div>
          <button class="md-drawer-close" id="md-drawer-close">✕</button>
        </div>

        <!-- Layout & Geometry -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Layout & Display</div>
          <div class="md-setting-row">
            <label for="md-set-center">Center Document Content</label>
            <label class="md-switch">
              <input type="checkbox" id="md-set-center" ${settings.centerContent ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label>Content Width: <span id="md-val-width">${settings.contentWidth}px</span></label>
            <input type="range" class="md-range-slider" id="md-set-width" min="550" max="1600" step="20" value="${settings.contentWidth}" />
          </div>
        </div>

        <!-- Typography -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Typography & Font</div>
          <div class="md-setting-row">
            <label for="md-set-font">Font Family</label>
            <select class="md-select" id="md-set-font">
              <option value="sans" ${settings.fontFamily === 'sans' ? 'selected' : ''}>System Sans</option>
              <option value="inter" ${settings.fontFamily === 'inter' ? 'selected' : ''}>Inter / Modern</option>
              <option value="serif" ${settings.fontFamily === 'serif' ? 'selected' : ''}>Elegant Serif</option>
              <option value="mono" ${settings.fontFamily === 'mono' ? 'selected' : ''}>Developer Mono</option>
              <option value="dyslexic" ${settings.fontFamily === 'dyslexic' ? 'selected' : ''}>Dyslexic Friendly</option>
            </select>
          </div>

          <div class="md-setting-row">
            <label>Font Size: <span id="md-val-size">${settings.fontSize}px</span></label>
            <input type="range" class="md-range-slider" id="md-set-size" min="13" max="24" step="1" value="${settings.fontSize}" />
          </div>

          <div class="md-setting-row">
            <label>Line Height: <span id="md-val-height">${settings.lineHeight}</span></label>
            <input type="range" class="md-range-slider" id="md-set-height" min="1.3" max="2.3" step="0.05" value="${settings.lineHeight}" />
          </div>
        </div>

        <!-- Auto Refresh -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Document Sync</div>
          <div class="md-setting-row">
            <label for="md-set-autorefresh">Auto-refresh Document</label>
            <label class="md-switch">
              <input type="checkbox" id="md-set-autorefresh" ${settings.autoRefresh ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-set-refresh-interval">Refresh Interval</label>
            <select class="md-select" id="md-set-refresh-interval">
              <option value="1" ${settings.autoRefreshInterval === 1 ? 'selected' : ''}>1 second</option>
              <option value="2" ${settings.autoRefreshInterval === 2 ? 'selected' : ''}>2 seconds (Default)</option>
              <option value="3" ${settings.autoRefreshInterval === 3 ? 'selected' : ''}>3 seconds</option>
              <option value="5" ${settings.autoRefreshInterval === 5 ? 'selected' : ''}>5 seconds</option>
            </select>
          </div>
        </div>

        <!-- Built-in Markdown Plugins -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Built-in Markdown Plugins</div>
          
          <div class="md-setting-row">
            <label for="md-plug-highlight">Syntax Highlighting (Prism)</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-highlight" ${settings.plugins.highlight ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-copy">Copy Code Button</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-copy" ${settings.plugins.copyButton ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-katex">Math & LaTeX (KaTeX)</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-katex" ${settings.plugins.katex ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-mermaid">Mermaid Diagrams</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-mermaid" ${settings.plugins.mermaid ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-callouts">GitHub / Obsidian Callouts</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-callouts" ${settings.plugins.callouts ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-tasks">Interactive Task Lists</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-tasks" ${settings.plugins.taskList ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>

          <div class="md-setting-row">
            <label for="md-plug-emojis">Markdown Emoji Shortcuts</label>
            <label class="md-switch">
              <input type="checkbox" id="md-plug-emojis" ${settings.plugins.emojis ? 'checked' : ''} />
              <span class="md-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- Custom CSS -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Custom CSS</div>
          <textarea class="md-css-textarea" id="md-set-custom-css" placeholder="e.g. h1 { color: #f43f5e; }">${escapeHtml(settings.customCss)}</textarea>
          <div style="display:flex; justify-content:space-between; margin-top:8px;">
            <button class="md-btn" id="md-btn-apply-css">Apply CSS</button>
            <button class="md-btn" id="md-btn-reset-css" style="color:var(--md-text-muted);">Reset</button>
          </div>
        </div>

        <!-- Export Suite -->
        <div class="md-settings-group">
          <div class="md-settings-group-title">Export Document</div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button class="md-btn" id="md-btn-export-html">🌐 Export as Standalone HTML</button>
            <button class="md-btn" id="md-btn-copy-raw">📋 Copy Raw Markdown</button>
            <button class="md-btn" id="md-btn-copy-html">📋 Copy Formatted HTML</button>
          </div>
        </div>
      </div>

      <!-- Image Lightbox Modal -->
      <div id="md-lightbox-overlay">
        <img id="md-lightbox-img" src="" alt="Fullscreen Preview" />
      </div>

      <!-- Bottom Status Bar -->
      <div id="md-reader-statusbar">
        <div class="md-status-item" id="md-stat-words">📝 0 words</div>
        <div class="md-status-item" id="md-stat-time">⏱️ 1 min read</div>
        <div class="md-status-item" id="md-stat-chars">🔤 0 chars</div>
      </div>

      <!-- Toast Feedback -->
      <div id="md-reader-toast">Notification</div>
    `;

    document.body.appendChild(app);

    // Apply User Styles & Fonts
    applyAppearanceSettings();
    applyCustomCss();

    // Render Initial Markdown
    renderMarkdown(originalRawMarkdown);

    // Bind Event Listeners
    setupEventListeners();

    // Initialize Auto-Refresh
    setupAutoRefresh();
  }

  function renderRecentFilesList() {
    if (!settings.recentFiles || settings.recentFiles.length === 0) {
      return '<div style="color:var(--md-text-muted); font-size:11px;">No recent files yet.</div>';
    }
    return settings.recentFiles.map(f => `
      <div class="md-recent-item" data-url="${escapeHtml(f.url)}" title="${escapeHtml(f.url)}">
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:200px;">📄 ${escapeHtml(f.name)}</span>
        <span style="font-size:10px; color:var(--md-text-faint);">${escapeHtml(f.time || '')}</span>
      </div>
    `).join('');
  }

  // 5. High-Performance Markdown Rendering Pipeline
  function renderMarkdown(rawMd) {
    if (!rawMd) rawMd = '*No markdown content.*';

    // Update raw source viewer
    const rawViewer = document.getElementById('md-reader-source-viewer');
    if (rawViewer) rawViewer.textContent = rawMd;

    // A. Stash and Protect Code Blocks (fenced and inline code)
    const codeTokens = [];
    let processed = rawMd;

    // Stash fenced code blocks (``` or ~~~)
    processed = processed.replace(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g, (match) => {
      const id = codeTokens.length;
      codeTokens.push(match);
      return `\n\n%%MD_CODE_STASH_${id}%%\n\n`;
    });

    // Stash inline code snippets
    processed = processed.replace(/(`[^`\n]+`)/g, (match) => {
      const id = codeTokens.length;
      codeTokens.push(match);
      return `%%MD_CODE_STASH_${id}%%`;
    });

    // B. Pre-process Math equations (pure text only now!)
    const mathBlocks = [];
    const mathInlines = [];

    if (settings.plugins.katex) {
      // Protect block math: $$...$$
      processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
        const id = mathBlocks.length;
        mathBlocks.push(formula);
        return `\n\n%%KATEX_BLOCK_${id}%%\n\n`;
      });

      // Protect inline math: $...$ (ensure not preceded by backslash and non-empty)
      processed = processed.replace(/(^|[^\\])\$([^\$\n\s][^\$\n]*?)\$/gm, (match, prefix, formula) => {
        const id = mathInlines.length;
        mathInlines.push(formula);
        return `${prefix}%%KATEX_INLINE_${id}%%`;
      });
    }

    // C. Pre-process Emojis (safely ignores code!)
    if (settings.plugins.emojis) {
      for (const [code, emoji] of Object.entries(EMOJI_MAP)) {
        processed = processed.split(code).join(emoji);
      }
    }

    // D. Restore Code Blocks before passing to Marked parser
    if (codeTokens.length > 0) {
      processed = processed.replace(/%%MD_CODE_STASH_(\d+)%%/g, (match, id) => {
        return codeTokens[parseInt(id, 10)] ?? match;
      });
    }

    // C. Parse via Marked.js
    let html = '';
    try {
      if (typeof marked !== 'undefined' && marked.parse) {
        html = marked.parse(processed, { gfm: true, breaks: true });
      } else {
        html = `<pre>${escapeHtml(rawMd)}</pre>`;
      }
    } catch (e) {
      console.error('Markdown parse error:', e);
      html = `<div style="color:red;">Error parsing markdown: ${e.message}</div><pre>${escapeHtml(rawMd)}</pre>`;
    }

    // D. Restore KaTeX Equations
    if (settings.plugins.katex && typeof katex !== 'undefined') {
      html = html.replace(/%%KATEX_BLOCK_(\d+)%%/g, (match, id) => {
        const formula = mathBlocks[parseInt(id, 10)];
        try {
          return katex.renderToString(formula, { displayMode: true, throwOnError: false });
        } catch (err) {
          return `<div class="katex-error">$$ ${escapeHtml(formula)} $$</div>`;
        }
      });

      html = html.replace(/%%KATEX_INLINE_(\d+)%%/g, (match, id) => {
        const formula = mathInlines[parseInt(id, 10)];
        try {
          return katex.renderToString(formula, { displayMode: false, throwOnError: false });
        } catch (err) {
          return `<span class="katex-error">$ ${escapeHtml(formula)} $</span>`;
        }
      });
    }

    // E. Post-process Obsidian / GitHub Callouts
    if (settings.plugins.callouts) {
      html = html.replace(/<blockquote>\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|INFO|TODO)\]<br\s*\/?>([\s\S]*?)<\/p>\s*<\/blockquote>/gi, (match, type, content) => {
        const t = type.toLowerCase();
        const icons = { note: 'ℹ️', tip: '💡', important: '⭐', warning: '⚠️', caution: '🛑', info: 'ℹ️', todo: '📌' };
        return `
          <div class="md-callout md-callout-${t}">
            <div class="md-callout-header">
              <span>${icons[t] || 'ℹ️'}</span>
              <span>${type}</span>
            </div>
            <p>${content}</p>
          </div>
        `;
      });
    }

    // Inject into article with DOMPurify sanitization
    const article = document.getElementById('md-reader-article');
    if (!article) return;
    article.innerHTML = sanitizeHtml(html);

    // F. Transform Code Blocks (Syntax Highlighting, Copy Button, Language Badge)
    processCodeBlocks(article);

    // G. Render Mermaid Diagrams
    if (settings.plugins.mermaid) {
      processMermaidDiagrams(article);
    }

    // H. Process Interactive Task Lists
    if (settings.plugins.taskList) {
      processTaskLists(article);
    }

    // I. Headings, Anchors & Outline Generation
    generateOutline(article);

    // J. Update Document Statistics
    updateDocumentStats(rawMd);

    // K. External Link Security
    article.querySelectorAll('a').forEach(a => {
      if (a.getAttribute('href') && !a.getAttribute('href').startsWith('#')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });

    // L. Image Lightbox
    if (settings.plugins.lightbox) {
      article.querySelectorAll('img').forEach(img => {
        img.addEventListener('click', () => openLightbox(img.src));
      });
    }

    // M. Scroll to hash target on initial load
    if (window.location.hash) {
      const hashTarget = document.getElementById(window.location.hash.substring(1));
      if (hashTarget) {
        requestAnimationFrame(() => {
          const topbarHeight = document.getElementById('md-reader-topbar')?.offsetHeight || 65;
          const scrollEl = document.scrollingElement || document.documentElement;
          const y = hashTarget.getBoundingClientRect().top + scrollEl.scrollTop - topbarHeight;
          scrollEl.scrollTo({ top: y, behavior: 'smooth' });
        });
      }
    }
  }

  // 6. Code Blocks & Syntax Highlighting Enhancement
  function processCodeBlocks(container) {
    const preBlocks = container.querySelectorAll('pre');
    preBlocks.forEach((pre) => {
      const code = pre.querySelector('code');
      if (!code) return;

      // Extract language class e.g. language-python
      let lang = 'CODE';
      const classes = code.className.split(' ');
      for (const c of classes) {
        if (c.startsWith('language-')) {
          lang = c.replace('language-', '').toUpperCase();
          break;
        }
      }

      // Check if it's a mermaid block - handled separately
      if (lang.toLowerCase() === 'mermaid') return;

      // Syntax Highlight via Prism
      if (settings.plugins.highlight && typeof Prism !== 'undefined') {
        try {
          Prism.highlightElement(code);
        } catch (e) {}
      }

      // Create enhanced container
      const wrapper = document.createElement('div');
      wrapper.className = 'md-code-block-container';

      const header = document.createElement('div');
      header.className = 'md-code-header';

      const langSpan = document.createElement('span');
      langSpan.className = 'md-code-lang';
      langSpan.textContent = lang;
      header.appendChild(langSpan);

      if (settings.plugins.copyButton) {
        const copyBtn = document.createElement('button');
        copyBtn.className = 'md-copy-code-btn';
        copyBtn.innerHTML = `<span>📋</span><span>Copy</span>`;
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(code.innerText).then(() => {
            copyBtn.classList.add('copied');
            copyBtn.innerHTML = `<span>✓</span><span>Copied!</span>`;
            setTimeout(() => {
              copyBtn.classList.remove('copied');
              copyBtn.innerHTML = `<span>📋</span><span>Copy</span>`;
            }, 2000);
          }).catch(() => {
            showToast('Failed to copy code to clipboard');
          });
        });
        header.appendChild(copyBtn);
      }

      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });
  }

  // 7. Mermaid Diagrams
  function processMermaidDiagrams(container) {
    const mermaidCodes = container.querySelectorAll('code.language-mermaid');
    if (mermaidCodes.length === 0) return;

    // Built-in SVG diagram renderer for instant flowchart and sequence diagrams
    function renderSvgDiagram(text) {
      const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));
      const first = lines[0]?.toLowerCase() || '';

      if (first.startsWith('graph') || first.startsWith('flowchart')) {
        // Flowchart renderer
        const isLR = first.includes('lr');
        const nodes = new Map();
        const edges = [];

        function getNode(id, label) {
          if (!nodes.has(id)) {
            nodes.set(id, { id, label: label || id, shape: 'rect' });
          } else if (label) {
            nodes.get(id).label = label;
          }
          return nodes.get(id);
        }

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i];
          // Matches: A[Text] -->|Label| B(Text) or A --> B
          const linkMatch = line.match(/^([A-Za-z0-9_]+)(?:\[(.*?)\]|\((.*?)\)|\{(.*?)\})?\s*(-->|-->\|.*?\|)\s*([A-Za-z0-9_]+)(?:\[(.*?)\]|\((.*?)\)|\{(.*?)\})?/);
          if (linkMatch) {
            const [, id1, b1, r1, d1, arrow, id2, b2, r2, d2] = linkMatch;
            const l1 = b1 || r1 || d1 || id1;
            const l2 = b2 || r2 || d2 || id2;
            const n1 = getNode(id1, l1);
            if (d1) n1.shape = 'diamond'; else if (r1) n1.shape = 'round';
            const n2 = getNode(id2, l2);
            if (d2) n2.shape = 'diamond'; else if (r2) n2.shape = 'round';

            const edgeLabelMatch = arrow.match(/-->\|(.*?)\|/);
            const edgeLabel = edgeLabelMatch ? edgeLabelMatch[1] : '';
            edges.push({ from: id1, to: id2, label: edgeLabel });
          }
        }

        const nodeArr = Array.from(nodes.values());
        if (nodeArr.length === 0) return null;

        const nodeW = 150, nodeH = 46, gapX = 60, gapY = 60;
        let svgW = 600, svgH = 100;

        nodeArr.forEach((n, idx) => {
          if (isLR) {
            n.x = 30 + idx * (nodeW + gapX);
            n.y = 40;
            svgW = Math.max(svgW, n.x + nodeW + 50);
            svgH = 120;
          } else {
            n.x = 200;
            n.y = 30 + idx * (nodeH + gapY);
            svgH = Math.max(svgH, n.y + nodeH + 50);
            svgW = 550;
          }
        });

        const arrowId = 'md_flow_arr_' + Math.random().toString(36).substring(2, 9);
        let svgHtml = `<svg width="100%" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:${svgW}px; font-family:sans-serif;">
          <defs>
            <marker id="${arrowId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
          </defs>`;

        // Draw edges
        edges.forEach(e => {
          const from = nodes.get(e.from);
          const to = nodes.get(e.to);
          if (from && to) {
            let x1 = from.x + (isLR ? nodeW : nodeW / 2);
            let y1 = from.y + (isLR ? nodeH / 2 : nodeH);
            let x2 = to.x + (isLR ? 0 : nodeW / 2);
            let y2 = to.y + (isLR ? nodeH / 2 : 0);

            svgHtml += `<path d="M ${x1} ${y1} L ${x2} ${y2}" stroke="#38bdf8" stroke-width="2" fill="none" marker-end="url(#${arrowId})" />`;
            if (e.label) {
              const mx = (x1 + x2) / 2 + 10;
              const my = (y1 + y2) / 2 - 6;
              svgHtml += `<text x="${mx}" y="${my}" fill="#94a3b8" font-size="11" font-weight="600">${escapeHtml(e.label)}</text>`;
            }
          }
        });

        // Draw nodes
        nodeArr.forEach(n => {
          const rx = n.shape === 'round' ? 20 : 6;
          svgHtml += `
            <g transform="translate(${n.x}, ${n.y})">
              <rect width="${nodeW}" height="${nodeH}" rx="${rx}" fill="var(--md-surface, #1e293b)" stroke="#38bdf8" stroke-width="1.8" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.2))" />
              <text x="${nodeW / 2}" y="${nodeH / 2 + 4}" text-anchor="middle" fill="var(--md-text, #f8fafc)" font-size="12" font-weight="600">${escapeHtml(n.label)}</text>
            </g>`;
        });

        svgHtml += `</svg>`;
        return svgHtml;
      } else if (first.startsWith('sequencediagram')) {
        // Sequence Diagram renderer
        const participants = [];
        const messages = [];

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i];
          const partMatch = line.match(/^(?:actor|participant)\s+([A-Za-z0-9_]+)(?:\s+as\s+(.*))?/i);
          if (partMatch) {
            participants.push({ id: partMatch[1], label: partMatch[2] || partMatch[1] });
            continue;
          }
          const msgMatch = line.match(/^([A-Za-z0-9_]+)\s*(->>|-->>|->|-->)\s*([A-Za-z0-9_]+)\s*:\s*(.*)/);
          if (msgMatch) {
            const [, from, arrow, to, text] = msgMatch;
            if (!participants.find(p => p.id === from)) participants.push({ id: from, label: from });
            if (!participants.find(p => p.id === to)) participants.push({ id: to, label: to });
            messages.push({ from, to, text, dashed: arrow.includes('--') });
          }
        }

        if (participants.length === 0) return null;

        const partW = 120, partH = 36, gapX = 80, stepY = 48;
        const totalW = 60 + participants.length * (partW + gapX);
        const totalH = 80 + messages.length * stepY + 40;

        participants.forEach((p, idx) => {
          p.x = 40 + idx * (partW + gapX);
        });

        const seqArrowId = 'md_seq_arr_' + Math.random().toString(36).substring(2, 9);
        let svgHtml = `<svg width="100%" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" xmlns="http://www.w3.org/2000/svg" style="max-width:${totalW}px; font-family:sans-serif;">
          <defs>
            <marker id="${seqArrowId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
          </defs>`;

        // Lifelines
        participants.forEach(p => {
          const cx = p.x + partW / 2;
          svgHtml += `<line x1="${cx}" y1="${partH + 20}" x2="${cx}" y2="${totalH - 20}" stroke="var(--md-border, #334155)" stroke-width="1.5" stroke-dasharray="4,4" />`;
          // Header box
          svgHtml += `
            <g transform="translate(${p.x}, 20)">
              <rect width="${partW}" height="${partH}" rx="6" fill="var(--md-surface, #1e293b)" stroke="#38bdf8" stroke-width="1.5" />
              <text x="${partW / 2}" y="${partH / 2 + 4}" text-anchor="middle" fill="var(--md-text, #f8fafc)" font-size="12" font-weight="600">${escapeHtml(p.label)}</text>
            </g>`;
        });

        // Messages
        messages.forEach((m, idx) => {
          const p1 = participants.find(p => p.id === m.from);
          const p2 = participants.find(p => p.id === m.to);
          if (p1 && p2) {
            const y = 80 + idx * stepY;
            const x1 = p1.x + partW / 2;
            const x2 = p2.x + partW / 2;
            const strokeDash = m.dashed ? 'stroke-dasharray="4,4"' : '';
            svgHtml += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#38bdf8" stroke-width="2" ${strokeDash} marker-end="url(#${seqArrowId})" />`;
            const textX = (x1 + x2) / 2;
            svgHtml += `<text x="${textX}" y="${y - 8}" text-anchor="middle" fill="var(--md-text-muted, #94a3b8)" font-size="11" font-weight="500">${escapeHtml(m.text)}</text>`;
          }
        });

        svgHtml += `</svg>`;
        return svgHtml;
      }

      return null;
    }

    mermaidCodes.forEach((codeEl) => {
      const codeText = codeEl.textContent.trim();
      const parentPre = codeEl.closest('pre');
      const diagramContainer = document.createElement('div');
      diagramContainer.className = 'md-mermaid-container';

      const svgResult = renderSvgDiagram(codeText);
      if (svgResult) {
        diagramContainer.innerHTML = svgResult;
        if (parentPre && parentPre.parentNode) {
          parentPre.parentNode.replaceChild(diagramContainer, parentPre);
        }
      } else {
        // Fallback display
        diagramContainer.innerHTML = `<pre style="margin:0; background:transparent;">${escapeHtml(codeText)}</pre>`;
        if (parentPre && parentPre.parentNode) {
          parentPre.parentNode.replaceChild(diagramContainer, parentPre);
        }
      }
    });
  }

  // 8. Task Lists Interactive Enhancements
  function processTaskLists(container) {
    // 1. Process GFM checkboxes rendered by Marked
    const checkboxes = container.querySelectorAll('li input[type="checkbox"]');
    checkboxes.forEach(cb => {
      cb.removeAttribute('disabled');
      cb.classList.add('md-task-checkbox');
      const parentLi = cb.closest('li');
      if (parentLi) {
        parentLi.classList.add('md-task-list-item');
        if (cb.checked) parentLi.classList.add('completed');
      }
      cb.addEventListener('change', () => {
        if (parentLi) parentLi.classList.toggle('completed', cb.checked);
      });
    });

    // 2. Fallback for unparsed [ ] / [x] inside list items
    const listItems = container.querySelectorAll('li');
    listItems.forEach(li => {
      if (li.querySelector('input[type="checkbox"]')) return;
      const text = li.innerHTML.trim();
      if (text.startsWith('[ ] ') || text.startsWith('[x] ') || text.startsWith('[X] ')) {
        li.classList.add('md-task-list-item');
        const checked = text.startsWith('[x] ') || text.startsWith('[X] ');
        if (checked) li.classList.add('completed');
        const cleanContent = text.substring(4);
        li.innerHTML = `
          <input type="checkbox" class="md-task-checkbox" ${checked ? 'checked' : ''} />
          <span>${cleanContent}</span>
        `;
        const newCb = li.querySelector('.md-task-checkbox');
        newCb?.addEventListener('change', () => {
          li.classList.toggle('completed', newCb.checked);
        });
      }
    });
  }

  // 9. Auto-Generate Outline (Table of Contents) & Scrollspy
  function generateOutline(container) {
    const headings = container.querySelectorAll('h1, h2, h3, h4, h5, h6');
    const outlineTree = document.getElementById('md-outline-container');
    if (!outlineTree) return;

    if (headings.length === 0) {
      outlineTree.innerHTML = '<div style="color:var(--md-text-muted); font-size:12px; padding:10px;">No headings found in document.</div>';
      return;
    }

    outlineTree.innerHTML = '';
    const slugCounts = new Map();

    headings.forEach((heading) => {
      const level = parseInt(heading.tagName.substring(1), 10);
      const text = heading.innerText.trim();
      let baseSlug = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
      if (!baseSlug) baseSlug = 'heading';

      const count = slugCounts.get(baseSlug) || 0;
      slugCounts.set(baseSlug, count + 1);
      const slug = count === 0 ? baseSlug : `${baseSlug}-${count}`;

      heading.id = slug;

      // Add clickable anchor
      if (settings.plugins.headingAnchors) {
        const anchor = document.createElement('a');
        anchor.className = 'md-heading-anchor';
        anchor.href = '#' + slug;
        anchor.innerHTML = '🔗';
        anchor.title = 'Copy anchor link';
        anchor.setAttribute('aria-label', `Copy link to ${text}`);
        anchor.addEventListener('click', (e) => {
          e.preventDefault();
          const url = window.location.origin + window.location.pathname + '#' + slug;
          navigator.clipboard.writeText(url).then(() => {
            showToast('Anchor link copied to clipboard!');
          }).catch(() => {
            window.location.hash = slug;
          });
          history.pushState(null, null, '#' + slug);
          setActiveOutlineItem(slug);
        });
        heading.appendChild(anchor);
      }

      // Outline item link
      const item = document.createElement('a');
      item.className = `md-outline-item md-outline-level-${level}`;
      item.href = '#' + slug;
      item.dataset.target = slug;
      item.innerHTML = `
        <span class="md-outline-badge">H${level}</span>
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(text)}</span>
      `;

      item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(slug);
        if (target) {
          const topbarHeight = document.getElementById('md-reader-topbar')?.offsetHeight || 65;
          const scrollEl = document.scrollingElement || document.documentElement;
          const y = target.getBoundingClientRect().top + scrollEl.scrollTop - topbarHeight;
          scrollEl.scrollTo({ top: y, behavior: 'smooth' });
          history.pushState(null, null, '#' + slug);
          setActiveOutlineItem(slug);
        }
      });

      outlineTree.appendChild(item);
    });

    setupScrollspy(headings);
  }

  function setActiveOutlineItem(id) {
    activeHeadingId = id;
    const items = document.querySelectorAll('.md-outline-item');
    items.forEach(el => {
      if (el.dataset.target === id) {
        el.classList.add('active');
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        el.classList.remove('active');
      }
    });
  }

  function setupScrollspy(headings) {
    if (scrollspyObserver) {
      scrollspyObserver.disconnect();
      scrollspyObserver = null;
    }
    if (!headings || headings.length === 0) return;

    scrollspyObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setActiveOutlineItem(entry.target.id);
        }
      });
    }, { rootMargin: '-70px 0px -70% 0px' });

    headings.forEach(h => scrollspyObserver.observe(h));
  }

  // 10. Document Statistics Calculation
  function updateDocumentStats(rawMd) {
    const text = rawMd.replace(/[#*`_~\[\]()>-]/g, ' ').trim();
    const words = text ? text.split(/\s+/).filter(w => w.length > 0).length : 0;
    const chars = text.length;
    const readTime = Math.max(1, Math.ceil(words / 200));

    const wordsEl = document.getElementById('md-stat-words');
    const timeEl = document.getElementById('md-stat-time');
    const charsEl = document.getElementById('md-stat-chars');

    if (wordsEl) wordsEl.textContent = `📝 ${words.toLocaleString()} words`;
    if (timeEl) timeEl.textContent = `⏱️ ${readTime} min read`;
    if (charsEl) charsEl.textContent = `🔤 ${chars.toLocaleString()} chars`;
  }

  // 11. Auto-Refresh Document Engine (Adaptive with Page Visibility)
  function setupAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    if (!settings.autoRefresh) return;

    const intervalMs = (settings.autoRefreshInterval || 2) * 1000;
    autoRefreshTimer = setInterval(() => {
      // Pause polling when tab is hidden to save CPU, battery, and disk IO
      if (document.hidden) return;
      fetchDocumentUpdate();
    }, intervalMs);
  }

  // Refresh immediately when returning to the tab
  if (typeof document !== 'undefined' && !window.__MD_VISIBILITY_BOUND__) {
    window.__MD_VISIBILITY_BOUND__ = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && settings.autoRefresh) {
        fetchDocumentUpdate();
      }
    });
  }

  function fetchDocumentUpdate() {
    if (!settings.autoRefresh || document.hidden) return;
    if (window.location.protocol === 'file:' || window.location.protocol.startsWith('http')) {
      fetch(window.location.href, { cache: 'no-store' })
        .then(res => {
          if (!res.ok) return null;
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('text/html')) return null;
          return res.text();
        })
        .then(text => {
          if (text && /^\s*<!DOCTYPE\s|^\s*<html[\s>]/i.test(text)) return null;
          return text;
        })
        .then(newContent => {
          if (newContent && newContent !== originalRawMarkdown) {
            const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrollRatio = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
            originalRawMarkdown = newContent;
            renderMarkdown(newContent);
            const newScrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
            const targetY = newScrollableHeight > 0 ? scrollRatio * newScrollableHeight : 0;
            window.scrollTo(0, targetY);
            showToast('Document refreshed (live sync)');
          }
        })
        .catch(() => {});
    }
  }

  // 12. Appearance & Typography Styles Applicator
  function applyAppearanceSettings() {
    const root = document.documentElement;
    const app = document.getElementById('md-reader-app');
    document.body.setAttribute('data-theme', settings.theme);

    // Center content
    if (settings.centerContent) {
      app?.classList.remove('align-left');
    } else {
      app?.classList.add('align-left');
    }

    // Width
    root.style.setProperty('--content-max-width', settings.contentWidth + 'px');

    // Font family
    const fontFamilies = {
      sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      inter: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      serif: 'Georgia, Cambria, "Times New Roman", Times, serif',
      mono: '"JetBrains Mono", "Fira Code", Consolas, Monaco, "Courier New", monospace',
      dyslexic: '"Comic Sans MS", "Arial Rounded MT Bold", sans-serif'
    };
    root.style.setProperty('--content-font-family', fontFamilies[settings.fontFamily] || fontFamilies.sans);

    // Font size & line height
    root.style.setProperty('--content-font-size', settings.fontSize + 'px');
    root.style.setProperty('--content-line-height', settings.lineHeight);

    // Update Theme display in topbar
    const themeIcon = document.getElementById('md-theme-icon');
    const themeLabel = document.getElementById('md-theme-label');
    const themeIcons = { dark: '🌙', light: '☀️', dracula: '🧛', sepia: '📜', cyberpunk: '🌌', nord: '❄️' };
    if (themeIcon) themeIcon.textContent = themeIcons[settings.theme] || '🌙';
    if (themeLabel) themeLabel.textContent = settings.theme;
  }

  function applyCustomCss() {
    let styleTag = document.getElementById('md-reader-custom-css-tag');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'md-reader-custom-css-tag';
      document.head.appendChild(styleTag);
    }
    const safeCss = (settings.customCss || '').replace(/<\/style/gi, '<\\/style');
    styleTag.textContent = safeCss;
  }

  // 13. Lightbox Functionality
  function openLightbox(src) {
    const overlay = document.getElementById('md-lightbox-overlay');
    const img = document.getElementById('md-lightbox-img');
    if (overlay && img) {
      img.src = src;
      overlay.classList.add('active');
    }
  }

  // 14. Toast Notification
  function showToast(msg) {
    const toast = document.getElementById('md-reader-toast');
    if (toast) {
      toast.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2500);
    }
  }

  // 15. Helper: Escape HTML & Security Sanitization
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[m]);
  }

  function sanitizeHtml(dirtyHtml) {
    if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
      return DOMPurify.sanitize(dirtyHtml, {
        USE_PROFILES: { html: true, svg: true, mathMl: true },
        ADD_TAGS: ['input', 'mark'],
        ADD_ATTR: ['target', 'rel', 'checked', 'type', 'data-target', 'data-url'],
        ALLOW_DATA_ATTR: true
      });
    }
    // Fallback if DOMPurify is unavailable
    return escapeHtml(dirtyHtml);
  }

  // 16. Event Listeners Setup
  function setupEventListeners() {
    // Sidebar Toggle
    const sidebar = document.getElementById('md-reader-sidebar');
    const btnSidebar = document.getElementById('md-btn-toggle-sidebar');
    btnSidebar?.addEventListener('click', () => {
      settings.sidebarOpen = !settings.sidebarOpen;
      sidebar?.classList.toggle('collapsed', !settings.sidebarOpen);
      btnSidebar.classList.toggle('active', settings.sidebarOpen);
      saveSettings();
    });

    // Keyboard shortcut for Outline: Alt + O and Search: Ctrl + F
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;

      if (e.altKey && (e.key === 'o' || e.key === 'O')) {
        btnSidebar?.click();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
        if (!isInput) {
          e.preventDefault();
          openSearch();
        }
      }
    });

    // Sidebar Tab Switching
    const tabOutline = document.getElementById('md-tab-outline');
    const tabFolder = document.getElementById('md-tab-folder');
    const panelOutline = document.getElementById('md-panel-outline');
    const panelFolder = document.getElementById('md-panel-folder');

    tabOutline?.addEventListener('click', () => {
      settings.sidebarTab = 'outline';
      tabOutline.classList.add('active');
      tabFolder?.classList.remove('active');
      panelOutline?.classList.add('active');
      panelFolder?.classList.remove('active');
      saveSettings();
    });

    tabFolder?.addEventListener('click', () => {
      settings.sidebarTab = 'folder';
      tabFolder.classList.add('active');
      tabOutline?.classList.remove('active');
      panelFolder?.classList.add('active');
      panelOutline?.classList.remove('active');
      saveSettings();
    });

    // Outline Filter
    const filterInput = document.getElementById('md-outline-filter');
    filterInput?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll('.md-outline-item').forEach(item => {
        item.style.display = item.innerText.toLowerCase().includes(q) ? 'flex' : 'none';
      });
    });

    // View Mode Buttons (Rendered, Split, Raw)
    const btnRendered = document.getElementById('md-btn-view-rendered');
    const btnSplit = document.getElementById('md-btn-view-split');
    const btnRaw = document.getElementById('md-btn-view-raw');
    const app = document.getElementById('md-reader-app');

    function setViewMode(mode) {
      settings.viewMode = mode;
      btnRendered?.classList.toggle('active', mode === 'rendered');
      btnSplit?.classList.toggle('active', mode === 'split');
      btnRaw?.classList.toggle('active', mode === 'raw');
      app?.classList.toggle('split-view', mode === 'split');
      app?.classList.toggle('raw-mode', mode === 'raw');
      saveSettings();
    }

    btnRendered?.addEventListener('click', () => setViewMode('rendered'));
    btnSplit?.addEventListener('click', () => setViewMode('split'));
    btnRaw?.addEventListener('click', () => setViewMode('raw'));

    // Theme Switcher Cycle: Dark -> Light -> Dracula -> Sepia -> Cyberpunk -> Nord
    const themes = ['dark', 'light', 'dracula', 'sepia', 'cyberpunk', 'nord'];
    const btnTheme = document.getElementById('md-btn-theme');
    btnTheme?.addEventListener('click', () => {
      const currentIndex = themes.indexOf(settings.theme);
      const nextTheme = themes[(currentIndex + 1) % themes.length];
      settings.theme = nextTheme;
      applyAppearanceSettings();
      saveSettings();
      showToast(`Theme switched to ${nextTheme}`);
    });

    // Zen / Fullscreen
    const btnZen = document.getElementById('md-btn-zen');
    btnZen?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
        app?.classList.add('zen-mode');
      } else {
        document.exitFullscreen().catch(() => {});
        app?.classList.remove('zen-mode');
      }
    });

    // Print / PDF Export
    document.getElementById('md-btn-export-pdf')?.addEventListener('click', () => {
      window.print();
    });

    // Settings Drawer Toggle
    const drawer = document.getElementById('md-settings-drawer');
    const btnSettings = document.getElementById('md-btn-settings');
    const btnCloseDrawer = document.getElementById('md-drawer-close');

    btnSettings?.addEventListener('click', () => drawer?.classList.toggle('open'));
    btnCloseDrawer?.addEventListener('click', () => drawer?.classList.remove('open'));

    // Center Toggle Setting
    document.getElementById('md-set-center')?.addEventListener('change', (e) => {
      settings.centerContent = e.target.checked;
      applyAppearanceSettings();
      saveSettings();
    });

    // Width Slider Setting
    const setWidth = document.getElementById('md-set-width');
    const valWidth = document.getElementById('md-val-width');
    setWidth?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      settings.contentWidth = val;
      if (valWidth) valWidth.textContent = val + 'px';
      applyAppearanceSettings();
      saveSettings();
    });

    // Font Family Setting
    document.getElementById('md-set-font')?.addEventListener('change', (e) => {
      settings.fontFamily = e.target.value;
      applyAppearanceSettings();
      saveSettings();
    });

    // Font Size Slider
    const setSize = document.getElementById('md-set-size');
    const valSize = document.getElementById('md-val-size');
    setSize?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      settings.fontSize = val;
      if (valSize) valSize.textContent = val + 'px';
      applyAppearanceSettings();
      saveSettings();
    });

    // Line Height Slider
    const setHeight = document.getElementById('md-set-height');
    const valHeight = document.getElementById('md-val-height');
    setHeight?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      settings.lineHeight = val;
      if (valHeight) valHeight.textContent = val;
      applyAppearanceSettings();
      saveSettings();
    });

    // Auto-refresh Toggle & Interval
    const setAutoRefresh = document.getElementById('md-set-autorefresh');
    const liveBadge = document.getElementById('md-live-badge');
    const liveText = document.getElementById('md-live-text');

    function toggleAutoRefresh(val) {
      settings.autoRefresh = val;
      if (setAutoRefresh) setAutoRefresh.checked = val;
      liveBadge?.classList.toggle('disabled', !val);
      if (liveText) liveText.textContent = val ? 'Live Sync' : 'Sync Off';
      setupAutoRefresh();
      saveSettings();
      showToast(val ? 'Auto-refresh enabled' : 'Auto-refresh paused');
    }

    setAutoRefresh?.addEventListener('change', (e) => toggleAutoRefresh(e.target.checked));
    liveBadge?.addEventListener('click', () => toggleAutoRefresh(!settings.autoRefresh));

    document.getElementById('md-set-refresh-interval')?.addEventListener('change', (e) => {
      settings.autoRefreshInterval = parseInt(e.target.value, 10);
      setupAutoRefresh();
      saveSettings();
      showToast(`Refresh interval set to ${settings.autoRefreshInterval}s`);
    });

    // Markdown Plugin Toggles
    const bindPlugin = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        settings.plugins[key] = e.target.checked;
        saveSettings();
        renderMarkdown(originalRawMarkdown);
        showToast(`${key} plugin ${e.target.checked ? 'enabled' : 'disabled'}`);
      });
    };

    bindPlugin('md-plug-highlight', 'highlight');
    bindPlugin('md-plug-copy', 'copyButton');
    bindPlugin('md-plug-katex', 'katex');
    bindPlugin('md-plug-mermaid', 'mermaid');
    bindPlugin('md-plug-callouts', 'callouts');
    bindPlugin('md-plug-tasks', 'taskList');
    bindPlugin('md-plug-emojis', 'emojis');

    // Custom CSS Actions
    document.getElementById('md-btn-apply-css')?.addEventListener('click', () => {
      const css = document.getElementById('md-set-custom-css')?.value || '';
      settings.customCss = css;
      applyCustomCss();
      saveSettings();
      showToast('Custom CSS applied!');
    });

    document.getElementById('md-btn-reset-css')?.addEventListener('click', () => {
      settings.customCss = '';
      const ta = document.getElementById('md-set-custom-css');
      if (ta) ta.value = '';
      applyCustomCss();
      saveSettings();
      showToast('Custom CSS reset to defaults');
    });

    // Export Standalone HTML
    document.getElementById('md-btn-export-html')?.addEventListener('click', () => {
      exportStandaloneHtml();
    });

    // Copy Raw Markdown
    document.getElementById('md-btn-copy-raw')?.addEventListener('click', () => {
      navigator.clipboard.writeText(originalRawMarkdown).then(() => showToast('Raw Markdown copied!'));
    });

    // Copy Formatted HTML
    document.getElementById('md-btn-copy-html')?.addEventListener('click', () => {
      const article = document.getElementById('md-reader-article');
      if (article) {
        navigator.clipboard.writeText(article.innerHTML).then(() => showToast('Formatted HTML copied!'));
      }
    });

    // Lightbox Close
    const lightbox = document.getElementById('md-lightbox-overlay');
    lightbox?.addEventListener('click', () => lightbox.classList.remove('active'));

    // File Input & Drag and Drop for Local Files
    const fileInput = document.getElementById('md-file-input');
    const dropzone = document.getElementById('md-file-dropzone');

    dropzone?.addEventListener('click', () => fileInput?.click());

    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) loadMarkdownFile(file);
    });

    // Drag & Drop on file dropzone and reader container
    const dropTargets = [dropzone, document.getElementById('md-reader-container')].filter(Boolean);
    dropTargets.forEach(target => {
      target.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone?.classList.add('dragover');
      });
      target.addEventListener('dragleave', () => dropzone?.classList.remove('dragover'));
      target.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone?.classList.remove('dragover');
        const file = e.dataTransfer?.files?.[0];
        if (file && (file.name.endsWith('.md') || file.name.endsWith('.markdown') || file.name.endsWith('.txt'))) {
          loadMarkdownFile(file);
        }
      });
    });

    // Recent Files Click
    document.getElementById('md-recent-list')?.addEventListener('click', (e) => {
      const item = e.target.closest('.md-recent-item');
      if (item && item.dataset.url) {
        window.location.href = item.dataset.url;
      }
    });

    // Search Box Functionality
    setupSearch();
  }

  // 17. Load Local Markdown File via FileReader
  function loadMarkdownFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result;
      if (typeof content === 'string') {
        originalRawMarkdown = content;
        document.title = file.name + ' - MD Reader';
        const docTitle = document.querySelector('.md-doc-title');
        if (docTitle) {
          docTitle.textContent = file.name;
          docTitle.title = file.name;
        }
        renderMarkdown(content);
        saveRecentFile(file.name, file.name);
        const recentList = document.getElementById('md-recent-list');
        if (recentList) recentList.innerHTML = renderRecentFilesList();
        showToast(`Loaded ${file.name}`);
      }
    };
    reader.readAsText(file);
  }

  // 18. Standalone HTML Exporter
  function exportStandaloneHtml() {
    const article = document.getElementById('md-reader-article');
    if (!article) return;

    const safeCustomCss = (settings.customCss || '').replace(/<\/style/gi, '<\\/style');
    const sanitizedBody = sanitizeHtml(article.innerHTML);
    const safeFontFamily = (document.documentElement.style.getPropertyValue('--content-font-family') || 'sans-serif').replace(/[<>"';{}\\]/g, '');

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(getDocTitle())}</title>
  <style>
    body {
      font-family: ${safeFontFamily};
      font-size: ${parseInt(settings.fontSize, 10) || 16}px;
      line-height: ${parseFloat(settings.lineHeight) || 1.65};
      color: #1f2937;
      background: #ffffff;
      padding: 40px 20px;
      margin: 0;
    }
    .container {
      max-width: ${settings.contentWidth}px;
      margin: 0 auto;
    }
    pre { background: #f3f4f6; padding: 16px; border-radius: 8px; overflow-x: auto; }
    code { font-family: monospace; background: #f3f4f6; padding: 2px 4px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin: 1.5em 0; }
    th, td { border: 1px solid #d1d5db; padding: 8px 12px; }
    th { background: #f9fafb; font-weight: bold; }
    blockquote { border-left: 4px solid #3b82f6; padding-left: 16px; color: #4b5563; margin: 1em 0; }
    img { max-width: 100%; height: auto; }
    .md-callout { padding: 12px 16px; border-radius: 6px; margin: 16px 0; border-left: 4px solid #3b82f6; background: #f0fdf4; }
    ${safeCustomCss}
  </style>
</head>
<body>
  <div class="container">
    ${sanitizedBody}
  </div>
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = getDocTitle().replace(/\.(md|markdown)$/i, '') + '.html';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported standalone HTML');
  }

  // 19. Search Engine inside Markdown Article
  function setupSearch() {
    const searchBar = document.getElementById('md-search-bar');
    const searchInput = document.getElementById('md-search-input');
    const searchCount = document.getElementById('md-search-count');
    const btnSearch = document.getElementById('md-btn-search');
    const btnClose = document.getElementById('md-search-close');
    const btnPrev = document.getElementById('md-search-prev');
    const btnNext = document.getElementById('md-search-next');

    let matches = [];
    let currentMatchIndex = -1;
    let searchDebounceTimer = null;

    openSearch = () => {
      searchBar?.classList.add('visible');
      searchInput?.focus();
      searchInput?.select();
    };

    btnSearch?.addEventListener('click', openSearch);
    btnClose?.addEventListener('click', () => {
      searchBar?.classList.remove('visible');
      clearSearch();
    });

    searchInput?.addEventListener('input', () => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        performSearch(searchInput.value.trim());
      }, 150);
    });

    btnNext?.addEventListener('click', () => jumpMatch(1));
    btnPrev?.addEventListener('click', () => jumpMatch(-1));

    function clearSearch() {
      matches = [];
      currentMatchIndex = -1;
      if (searchCount) searchCount.textContent = '0/0';
      document.querySelectorAll('.md-search-highlight').forEach(el => {
        const parent = el.parentNode;
        if (parent) {
          parent.replaceChild(document.createTextNode(el.textContent), el);
          parent.normalize();
        }
      });
    }

    function performSearch(term) {
      clearSearch();
      if (!term || term.length < 2) return;

      const article = document.getElementById('md-reader-article');
      if (!article) return;

      const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escapedTerm, 'gi');
      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, null, false);
      const textNodes = [];

      let node;
      while ((node = walker.nextNode())) {
        if (node.parentElement && !['SCRIPT', 'STYLE', 'CODE', 'PRE'].includes(node.parentElement.tagName)) {
          regex.lastIndex = 0;
          if (regex.test(node.nodeValue)) {
            textNodes.push(node);
          }
        }
      }

      textNodes.forEach(tNode => {
        const text = tNode.nodeValue;
        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        let match;
        const re = new RegExp(escapedTerm, 'gi');

        while ((match = re.exec(text)) !== null) {
          if (match.index > lastIdx) {
            frag.appendChild(document.createTextNode(text.substring(lastIdx, match.index)));
          }
          const mark = document.createElement('mark');
          mark.className = 'md-search-highlight';
          mark.style.cssText = 'background:#fef08a; color:#854d0e; padding:1px 3px; border-radius:3px;';
          mark.textContent = match[0];
          frag.appendChild(mark);
          lastIdx = match.index + match[0].length;
        }
        if (lastIdx < text.length) {
          frag.appendChild(document.createTextNode(text.substring(lastIdx)));
        }
        if (tNode.parentNode) {
          tNode.parentNode.replaceChild(frag, tNode);
        }
      });

      matches = Array.from(document.querySelectorAll('.md-search-highlight'));
      if (searchCount) searchCount.textContent = matches.length > 0 ? `1/${matches.length}` : '0/0';

      if (matches.length > 0) {
        currentMatchIndex = 0;
        highlightCurrentMatch();
      }
    }

    function jumpMatch(dir) {
      if (matches.length === 0) return;
      currentMatchIndex = (currentMatchIndex + dir + matches.length) % matches.length;
      if (searchCount) searchCount.textContent = `${currentMatchIndex + 1}/${matches.length}`;
      highlightCurrentMatch();
    }

    function highlightCurrentMatch() {
      matches.forEach((m, i) => {
        if (i === currentMatchIndex) {
          m.style.background = '#f97316';
          m.style.color = '#ffffff';
          m.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } else {
          m.style.background = '#fef08a';
          m.style.color = '#854d0e';
        }
      });
    }
  }

  // 20. Run Application Initialization
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMDReader);
  } else {
    initMDReader();
  }
})();
