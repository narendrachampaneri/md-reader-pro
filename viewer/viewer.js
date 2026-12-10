/**
 * MD Reader Pro - Markdown Studio Engine
 * Full-featured split-pane editor and real-time live preview workspace
 */

(function () {
  'use strict';

  // Elements
  const textarea = document.getElementById('md-studio-textarea');
  const lineNumbers = document.getElementById('md-studio-line-numbers');
  const previewPane = document.getElementById('md-studio-preview-pane');
  const previewArticle = document.getElementById('md-studio-preview-article');
  const filenameInput = document.getElementById('studio-filename');
  const workspace = document.getElementById('md-studio-workspace');

  // Status Bar Elements
  const statWords = document.getElementById('studio-stat-words');
  const statChars = document.getElementById('studio-stat-chars');
  const statLines = document.getElementById('studio-stat-lines');
  const statCursor = document.getElementById('studio-stat-cursor');
  const statSync = document.getElementById('studio-stat-sync');

  // State
  let currentFileHandle = null;
  let currentTheme = localStorage.getItem('md_studio_theme') || 'dark';
  let viewMode = 'split'; // 'split', 'editor', 'preview'
  let isSyncingScroll = false;
  let renderDebounceTimer = null;

  const DEFAULT_CONTENT = `# Welcome to Markdown Studio ✨

MD Reader Pro Studio gives you an ultra-fast, local-first editor with instant live preview.

> [!TIP]
> Everything is processed offline in your browser. Your draft is automatically preserved!

---

## ⚡ Key Capabilities

- [x] **Split-Pane Editor**: Real-time synchronized live preview
- [x] **Math & LaTeX**: High-speed equations via KaTeX ($E=mc^2$)
- [x] **Syntax Highlighting**: Beautiful Prism.js code blocks
- [x] **Diagrams**: Native SVG flowcharts & sequence diagrams
- [x] **Security Hardened**: Processed through DOMPurify sanitization
- [x] **Native File System**: Open & Save directly to your disk

---

## 📐 Mathematical Formulas

Here is the Gaussian integral:

$$\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}$$

---

## 💻 Code Example

\`\`\`javascript
// Seamlessly read and render Markdown
function greetStudio(user = "Developer") {
  console.log(\`Welcome to MD Reader Pro Studio, \${user}!\`);
}
greetStudio();
\`\`\`

---

## 📊 Native Flowchart Diagram

\`\`\`mermaid
flowchart LR
  Editor[Markdown Editor] --> Parser[Marked Engine]
  Parser --> Sanitizer[DOMPurify 3.1]
  Sanitizer --> Preview[Live Preview]
\`\`\`
`;

  // 1. Initialize
  function initStudio() {
    // Apply Theme
    applyTheme(currentTheme);

    // Check for buffer from popup
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('load') === 'buffer' && typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(['md_studio_buffer', 'md_studio_filename'], (res) => {
        if (res.md_studio_buffer) {
          textarea.value = res.md_studio_buffer;
          if (res.md_studio_filename) filenameInput.value = res.md_studio_filename;
          chrome.storage.local.remove(['md_studio_buffer', 'md_studio_filename']);
        } else {
          loadSavedDraft();
        }
        onContentChange();
      });
    } else {
      loadSavedDraft();
      onContentChange();
    }

    setupEventListeners();
  }

  function loadSavedDraft() {
    const saved = localStorage.getItem('md_studio_draft');
    const savedName = localStorage.getItem('md_studio_filename');
    if (saved) {
      textarea.value = saved;
      if (savedName) filenameInput.value = savedName;
    } else {
      textarea.value = DEFAULT_CONTENT;
      filenameInput.value = 'Untitled.md';
    }
  }

  // 2. Rendering Pipeline
  function renderPreview() {
    const rawMd = textarea.value || '';

    // A. Stash and Protect Code Blocks
    const codeTokens = [];
    let processed = rawMd;

    processed = processed.replace(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g, (match) => {
      const id = codeTokens.length;
      codeTokens.push(match);
      return `\n\n%%MD_CODE_STASH_${id}%%\n\n`;
    });

    processed = processed.replace(/(`[^`\n]+`)/g, (match) => {
      const id = codeTokens.length;
      codeTokens.push(match);
      return `%%MD_CODE_STASH_${id}%%`;
    });

    // B. KaTeX Math Protection
    const mathBlocks = [];
    const mathInlines = [];

    processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
      const id = mathBlocks.length;
      mathBlocks.push(formula);
      return `\n\n%%KATEX_BLOCK_${id}%%\n\n`;
    });

    processed = processed.replace(/(^|[^\\])\$([^\$\n\s][^\$\n]*?)\$/gm, (match, prefix, formula) => {
      const id = mathInlines.length;
      mathInlines.push(formula);
      return `${prefix}%%KATEX_INLINE_${id}%%`;
    });

    // C. Emojis
    const EMOJI_MAP = {
      ':smile:': '😄', ':rocket:': '🚀', ':check:': '✅', ':white_check_mark:': '✅',
      ':warning:': '⚠️', ':sparkles:': '✨', ':fire:': '🔥', ':star:': '⭐', ':bulb:': '💡'
    };
    for (const [code, emoji] of Object.entries(EMOJI_MAP)) {
      processed = processed.split(code).join(emoji);
    }

    // D. Restore Code Blocks
    if (codeTokens.length > 0) {
      processed = processed.replace(/%%MD_CODE_STASH_(\d+)%%/g, (match, id) => {
        return codeTokens[parseInt(id, 10)] ?? match;
      });
    }

    // E. Parse via Marked
    let html = '';
    try {
      if (typeof marked !== 'undefined' && marked.parse) {
        html = marked.parse(processed, { gfm: true, breaks: true });
      } else {
        html = `<pre>${escapeHtml(rawMd)}</pre>`;
      }
    } catch (e) {
      html = `<div style="color:red;">Error: ${e.message}</div>`;
    }

    // F. Restore KaTeX
    if (typeof katex !== 'undefined') {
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

    // G. Callouts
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

    // H. Sanitize with DOMPurify
    if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
      html = DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true, svg: true, mathMl: true },
        ADD_TAGS: ['input', 'mark'],
        ADD_ATTR: ['target', 'rel', 'checked', 'type'],
        ALLOW_DATA_ATTR: true
      });
    }

    previewArticle.innerHTML = html;

    // Post-processors
    processCodeHighlighting(previewArticle);
    processMermaidDiagrams(previewArticle);
    processTaskLists(previewArticle);
  }

  function processCodeHighlighting(container) {
    if (typeof Prism === 'undefined') return;
    container.querySelectorAll('pre code').forEach((code) => {
      try { Prism.highlightElement(code); } catch (e) {}
    });
  }

  function processMermaidDiagrams(container) {
    const codes = container.querySelectorAll('code.language-mermaid');
    codes.forEach(code => {
      const text = code.textContent.trim();
      const pre = code.closest('pre');
      const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));
      const first = lines[0]?.toLowerCase() || '';

      if (first.startsWith('graph') || first.startsWith('flowchart')) {
        const isLR = first.includes('lr');
        const nodes = new Map();
        const edges = [];

        function getNode(id, label) {
          if (!nodes.has(id)) nodes.set(id, { id, label: label || id });
          else if (label) nodes.get(id).label = label;
          return nodes.get(id);
        }

        for (let i = 1; i < lines.length; i++) {
          const match = lines[i].match(/^([A-Za-z0-9_]+)(?:\[(.*?)\]|\((.*?)\))?\s*(-->|-->\|.*?\|)\s*([A-Za-z0-9_]+)(?:\[(.*?)\]|\((.*?)\))?/);
          if (match) {
            const [, id1, b1, r1, arrow, id2, b2, r2] = match;
            getNode(id1, b1 || r1 || id1);
            getNode(id2, b2 || r2 || id2);
            const edgeLabelMatch = arrow.match(/-->\|(.*?)\|/);
            edges.push({ from: id1, to: id2, label: edgeLabelMatch ? edgeLabelMatch[1] : '' });
          }
        }

        const nodeArr = Array.from(nodes.values());
        if (nodeArr.length === 0) return;

        const nodeW = 140, nodeH = 44, gapX = 50, gapY = 50;
        let svgW = 550, svgH = 100;

        nodeArr.forEach((n, idx) => {
          if (isLR) {
            n.x = 20 + idx * (nodeW + gapX);
            n.y = 30;
            svgW = Math.max(svgW, n.x + nodeW + 40);
            svgH = 110;
          } else {
            n.x = 180;
            n.y = 20 + idx * (nodeH + gapY);
            svgH = Math.max(svgH, n.y + nodeH + 40);
            svgW = 500;
          }
        });

        const arrowId = 'studio_arr_' + Math.random().toString(36).substring(2, 9);
        let svg = `<svg width="100%" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:${svgW}px;">
          <defs>
            <marker id="${arrowId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
          </defs>`;

        edges.forEach(e => {
          const from = nodes.get(e.from);
          const to = nodes.get(e.to);
          if (from && to) {
            const x1 = from.x + (isLR ? nodeW : nodeW / 2);
            const y1 = from.y + (isLR ? nodeH / 2 : nodeH);
            const x2 = to.x + (isLR ? 0 : nodeW / 2);
            const y2 = to.y + (isLR ? nodeH / 2 : 0);
            svg += `<path d="M ${x1} ${y1} L ${x2} ${y2}" stroke="#38bdf8" stroke-width="2" fill="none" marker-end="url(#${arrowId})" />`;
          }
        });

        nodeArr.forEach(n => {
          svg += `
            <g transform="translate(${n.x}, ${n.y})">
              <rect width="${nodeW}" height="${nodeH}" rx="6" fill="var(--md-surface, #1e293b)" stroke="#38bdf8" stroke-width="1.8" />
              <text x="${nodeW / 2}" y="${nodeH / 2 + 4}" text-anchor="middle" fill="var(--md-text, #f8fafc)" font-size="12" font-weight="600">${escapeHtml(n.label)}</text>
            </g>`;
        });

        svg += `</svg>`;
        const div = document.createElement('div');
        div.className = 'md-mermaid-container';
        div.innerHTML = svg;
        if (pre && pre.parentNode) pre.parentNode.replaceChild(div, pre);
      }
    });
  }

  function processTaskLists(container) {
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
  }

  // 3. Line Numbers & Stats
  function updateLineNumbers() {
    const lines = (textarea.value || '').split('\n').length;
    let numbersHtml = '';
    for (let i = 1; i <= lines; i++) {
      numbersHtml += `<div>${i}</div>`;
    }
    lineNumbers.innerHTML = numbersHtml;
  }

  function updateStats() {
    const val = textarea.value || '';
    const words = val.trim() ? val.trim().split(/\s+/).filter(w => w.length > 0).length : 0;
    const chars = val.length;
    const lines = val.split('\n').length;

    statWords.textContent = `📝 ${words.toLocaleString()} words`;
    statChars.textContent = `🔤 ${chars.toLocaleString()} chars`;
    statLines.textContent = `📄 ${lines} lines`;

    // Cursor position
    const pos = textarea.selectionStart;
    const textBefore = val.substring(0, pos);
    const lineNum = textBefore.split('\n').length;
    const colNum = pos - textBefore.lastIndexOf('\n');
    statCursor.textContent = `Ln ${lineNum}, Col ${colNum}`;
  }

  function onContentChange() {
    updateLineNumbers();
    updateStats();

    clearTimeout(renderDebounceTimer);
    renderDebounceTimer = setTimeout(() => {
      renderPreview();
      // Auto-save draft
      localStorage.setItem('md_studio_draft', textarea.value);
      localStorage.setItem('md_studio_filename', filenameInput.value || 'Untitled.md');
      statSync.textContent = '✓ Saved locally';
    }, 100);
  }

  // 4. File Actions (Open / Save / Download / Export)
  async function openFile() {
    if ('showOpenFilePicker' in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: 'Markdown Files', accept: { 'text/markdown': ['.md', '.markdown', '.txt'] } }]
        });
        currentFileHandle = handle;
        const file = await handle.getFile();
        const text = await file.text();
        textarea.value = text;
        filenameInput.value = file.name;
        onContentChange();
      } catch (err) {
        if (err.name !== 'AbortError') console.error('Open error:', err);
      }
    } else {
      // Fallback
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.md,.markdown,.txt';
      input.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (evt) => {
            textarea.value = evt.target.result;
            filenameInput.value = file.name;
            onContentChange();
          };
          reader.readAsText(file);
        }
      };
      input.click();
    }
  }

  async function saveFile() {
    if (currentFileHandle && 'createWritable' in currentFileHandle) {
      try {
        const writable = await currentFileHandle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        statSync.textContent = '✓ Saved to disk';
        return;
      } catch (e) {
        console.warn('Direct write failed, offering Save As', e);
      }
    }

    if ('showSaveFilePicker' in window) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filenameInput.value || 'Untitled.md',
          types: [{ description: 'Markdown File', accept: { 'text/markdown': ['.md'] } }]
        });
        currentFileHandle = handle;
        const writable = await handle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        filenameInput.value = handle.name;
        statSync.textContent = '✓ Saved to disk';
      } catch (err) {
        if (err.name !== 'AbortError') console.error('Save error:', err);
      }
    } else {
      downloadMarkdown();
    }
  }

  function downloadMarkdown() {
    const blob = new Blob([textarea.value], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (filenameInput.value || 'Document').replace(/\.md$/i, '') + '.md';
    a.click();
    URL.revokeObjectURL(url);
    statSync.textContent = '✓ Downloaded .md';
  }

  function exportHtml() {
    let content = previewArticle.innerHTML;
    if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
      content = DOMPurify.sanitize(content, {
        USE_PROFILES: { html: true, svg: true, mathMl: true },
        ADD_TAGS: ['input', 'mark'],
        ADD_ATTR: ['target', 'rel', 'checked', 'type'],
        ALLOW_DATA_ATTR: true
      });
    }
    const title = escapeHtml(filenameInput.value.replace(/\.md$/i, ''));
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 16px; line-height: 1.65; color: #1f2937; background: #ffffff; padding: 40px 20px; margin: 0; }
    .container { max-width: 860px; margin: 0 auto; }
    pre { background: #f3f4f6; padding: 16px; border-radius: 8px; overflow-x: auto; }
    code { font-family: monospace; background: #f3f4f6; padding: 2px 4px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin: 1.5em 0; }
    th, td { border: 1px solid #d1d5db; padding: 8px 12px; }
    th { background: #f9fafb; font-weight: bold; }
    blockquote { border-left: 4px solid #3b82f6; padding-left: 16px; color: #4b5563; margin: 1em 0; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <div class="container">
    ${content}
  </div>
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = title + '.html';
    a.click();
    URL.revokeObjectURL(url);
    statSync.textContent = '✓ Exported HTML';
  }

  // 5. Appearance & Themes
  function applyTheme(themeName) {
    currentTheme = themeName;
    document.body.setAttribute('data-theme', themeName);
    localStorage.setItem('md_studio_theme', themeName);
    const themeBtn = document.getElementById('studio-btn-theme');
    if (themeBtn) {
      const icons = { dark: '🌙', light: '☀️', dracula: '🧛', sepia: '📜', cyberpunk: '🌌', nord: '❄️' };
      themeBtn.innerHTML = `<span>${icons[themeName] || '🌙'}</span><span class="btn-label" style="text-transform:capitalize;">${themeName}</span>`;
    }
  }

  function cycleTheme() {
    const themes = ['dark', 'light', 'dracula', 'sepia', 'cyberpunk', 'nord'];
    const idx = themes.indexOf(currentTheme);
    const next = themes[(idx + 1) % themes.length];
    applyTheme(next);
  }

  function setViewMode(mode) {
    viewMode = mode;
    workspace.className = mode === 'split' ? '' : `view-${mode}-only`;
    document.getElementById('studio-view-split')?.classList.toggle('active', mode === 'split');
    document.getElementById('studio-view-editor')?.classList.toggle('active', mode === 'editor');
    document.getElementById('studio-view-preview')?.classList.toggle('active', mode === 'preview');
  }

  // 6. Helpers
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[m]);
  }

  // 7. Event Listeners
  function setupEventListeners() {
    // Textarea input
    textarea.addEventListener('input', onContentChange);
    textarea.addEventListener('keyup', updateStats);
    textarea.addEventListener('click', updateStats);

    // Tab key indentation support & auto-closing brackets
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + 2;
        onContentChange();
      }
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        saveFile();
      }
    });

    // Synchronized scroll
    textarea.addEventListener('scroll', () => {
      lineNumbers.scrollTop = textarea.scrollTop;
      if (isSyncingScroll || viewMode !== 'split') return;
      isSyncingScroll = true;
      const scrollRatio = textarea.scrollTop / (textarea.scrollHeight - textarea.clientHeight || 1);
      previewPane.scrollTop = scrollRatio * (previewPane.scrollHeight - previewPane.clientHeight);
      setTimeout(() => { isSyncingScroll = false; }, 50);
    });

    previewPane.addEventListener('scroll', () => {
      if (isSyncingScroll || viewMode !== 'split') return;
      isSyncingScroll = true;
      const scrollRatio = previewPane.scrollTop / (previewPane.scrollHeight - previewPane.clientHeight || 1);
      textarea.scrollTop = scrollRatio * (textarea.scrollHeight - textarea.clientHeight);
      lineNumbers.scrollTop = textarea.scrollTop;
      setTimeout(() => { isSyncingScroll = false; }, 50);
    });

    // Topbar Actions
    document.getElementById('studio-btn-open')?.addEventListener('click', openFile);
    document.getElementById('studio-btn-save')?.addEventListener('click', saveFile);
    document.getElementById('studio-btn-download')?.addEventListener('click', downloadMarkdown);
    document.getElementById('studio-btn-export')?.addEventListener('click', exportHtml);
    document.getElementById('studio-btn-print')?.addEventListener('click', () => window.print());
    document.getElementById('studio-btn-theme')?.addEventListener('click', cycleTheme);

    // View mode buttons
    document.getElementById('studio-view-editor')?.addEventListener('click', () => setViewMode('editor'));
    document.getElementById('studio-view-split')?.addEventListener('click', () => setViewMode('split'));
    document.getElementById('studio-view-preview')?.addEventListener('click', () => setViewMode('preview'));

    // Filename change
    filenameInput.addEventListener('input', () => {
      document.title = (filenameInput.value || 'Untitled.md') + ' - Markdown Studio';
      localStorage.setItem('md_studio_filename', filenameInput.value);
    });
  }

  // Launch
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudio);
  } else {
    initStudio();
  }
})();
