# 🚀 MD Reader Pro

<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="MD Reader Pro Logo" />
</p>

<p align="center">
  <b>A modern, ultra-rich local & web Markdown viewer extension for Google Chrome.</b><br>
  Built with privacy, offline-first performance, and modern aesthetics in mind.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Manifest-V3-blue?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/Chrome-Extension-brightgreen?style=flat-square" alt="Chrome Extension" />
  <img src="https://img.shields.io/badge/License-MIT-purple?style=flat-square" alt="License MIT" />
  <img src="https://img.shields.io/badge/Dependencies-Offline_Bundled-orange?style=flat-square" alt="Offline Ready" />
  <img src="https://img.shields.io/badge/PRs-Welcome-cyan?style=flat-square" alt="PRs Welcome" />
</p>

---

## ✨ Features

### 📑 Full Markdown Support
- **GitHub Flavored Markdown** — GFM tables, interactive task lists, strikethrough
- **Syntax Highlighting** — Prism.js with copy-to-clipboard buttons for code blocks
- **Math & LaTeX** — KaTeX rendering for inline `$...$` and display `$$...$$` formulas
- **Mermaid Diagrams** — Client-side SVG flowcharts and sequence diagrams
- **Emoji Shortcuts** — `:rocket:`, `:white_check_mark:`, and more
- **Callouts** — Obsidian/GitHub-style `[!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!CAUTION]`, `[!INFO]`, `[!TODO]`

### 🎨 6 Beautiful Themes
| Theme | Style |
|-------|-------|
| GitHub Dark | Classic dark developer theme |
| GitHub Light | Clean light reading mode |
| Dracula | Popular dark color scheme |
| Sepia | Warm, paper-like reading |
| Cyberpunk Neon | Bold neon accents on dark |
| Nord | Arctic, blue-toned palette |

### 🧭 Smart Navigation
- **Auto-generated Outline** — Dynamic Table of Contents sidebar with heading slugs and scrollspy tracking
- **Anchor Links** — Click any heading's link icon to copy its URL
- **In-document Search** — `Ctrl+F` with 150ms debounced highlighting
- **Hash Navigation** — Open `file.md#section-name` to jump directly to a heading

### 🛠️ Markdown Studio
Standalone split-pane workspace with:
- Synchronized scrolling between editor and preview
- Line numbers gutter
- Live preview as you type
- Native Open/Save file operations

### ⚙️ Customization
- **Content Width** — Slider from 550px to 1600px with live readout
- **Font Controls** — System Sans, Inter, Serif, Mono, and Dyslexic-friendly fonts with size/height sliders
- **Custom CSS** — Built-in editor for instant live styling
- **Center/Left Alignment** — Toggle reading layout
- **Plugin Toggles** — Enable/disable highlighting, math, diagrams, emojis, callouts individually

### 🚀 More
- **View Modes**: Rendered HTML, Raw Markdown Source, Side-by-Side Split View
- **Document Stats**: Word count, character count, estimated reading time
- **Export**: Print to PDF, Standalone HTML Export, Clipboard tools
- **Auto-refresh**: Live sync with smart pause when tab is hidden (Page Visibility API)
- **File Browser**: Open local `.md` files, drag-and-drop support, recent documents list
- **Lightbox**: Click any image to view full-size with zoom

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + F` | Open in-document search |
| `Alt + O` | Toggle outline sidebar |
| `Escape` | Close search / lightbox |

---

## 🔐 Privacy & Security

- **100% Local & Offline** — All Markdown processing happens in your browser. Nothing is ever uploaded to any server.
- **DOMPurify Sanitization** — All parsed HTML is sanitized via DOMPurify 3.1 before DOM insertion, neutralizing XSS, malicious scripts, and event handlers.
- **Least-Privilege Manifest** — Only injects on local Markdown files and targeted Markdown hosts, leaving your everyday browsing untouched.
- **No Tracking** — Zero analytics, telemetry, or data collection.

---

## 📂 Project Structure

```
md-reader-pro/
├── manifest.json         # Chrome Extension Manifest V3
├── package.json          # Dependency metadata
├── sample.md             # Feature showcase demo file
├── content/
│   ├── content.js        # Core rendering engine (~1700 lines)
│   └── content.css       # 6 themes, layout, typography (~1360 lines)
├── popup/
│   ├── popup.html        # Extension popup UI
│   ├── popup.css
│   └── popup.js
├── viewer/
│   ├── viewer.html       # Markdown Studio workspace
│   ├── viewer.css
│   └── viewer.js         # Studio editor & live preview
├── lib/
│   ├── marked.min.js     # GFM Markdown parser
│   ├── purify.min.js     # DOMPurify 3.1 sanitizer
│   ├── prism.min.js      # Syntax highlighter
│   ├── prism-*.min.js    # Language packs (Python, Bash, JSON)
│   ├── katex.min.js      # LaTeX math rendering
│   └── katex.min.css     # KaTeX styles
├── icons/                # Extension icons (16–128px)
├── test/fixtures/        # Test markdown files
├── LICENSE               # MIT License
└── README.md
```

---

## 🛠️ Installation

### Option 1: From Source (Recommended)

```bash
git clone https://github.com/narendrachampaneri/md-reader-pro.git
```

1. Open Chrome → `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** → select the `md-reader-pro` folder
4. Click **Details** on the extension → enable **"Allow access to file URLs"**

> **No build step required.** All libraries are pre-bundled in `lib/`.

### Option 2: Update an Existing Install

```bash
cd md-reader-pro
git pull
```

Then click the refresh icon on `chrome://extensions/` or restart Chrome.

---

## 🧪 Testing

1. Drag any `.md` file into Chrome, or open:
   ```
   file:///path/to/your/document.md
   ```
2. Try the included [`sample.md`](sample.md) for a full feature showcase
3. Open **Markdown Studio** from the extension popup for the split-pane editor

Test fixtures are in [`test/fixtures/`](test/fixtures/) for security and feature coverage testing.

---

## 📋 Changelog

### v1.0.0
- Initial release with full Markdown rendering engine
- 6 themes, KaTeX math, Mermaid diagrams, Prism.js highlighting
- Markdown Studio split-pane editor
- DOMPurify sanitization, auto-refresh, export suite
- **Bug fixes**: Callout regex, inline math multiline, search regex state, auto-refresh HTML guard, custom CSS XSS, export font injection, file URL handling, viewer export sanitization, global scope leak, scroll NaN
- **Fix**: Outline sidebar navigation now correctly scrolls to headings

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the project
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/narendrachampaneri">Narendra Champaneri</a>
</p>
