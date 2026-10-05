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
</p>

---

## ✨ Features

- 📑 **All Built-in Markdown Plugins**: Full GitHub Flavored Markdown (GFM tables, interactive task lists, strikethrough), Prism.js syntax highlighting with copy buttons, KaTeX math/LaTeX formulas (`$...$` and `$$...$$`), Mermaid diagrams, markdown emoji shortcuts (`:rocket:`, `:white_check_mark:`), and Obsidian/GitHub callouts (`[!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!CAUTION]`).
- 🧭 **Auto-generate Outline**: Dynamic Table of Contents sidebar with hierarchical indentation, live scrollspy tracking, and real-time search filter.
- 🔄 **Auto-refresh Document**: Live synchronization that watches local files on disk. Save your `.md` file in any code editor, and Chrome instantly re-renders without losing your scroll position.
- 📐 **Center Document Content**: Instant toggle between centered reading mode and left-aligned document flow.
- 📏 **Custom Content Width**: Smooth slider from 550px to 1600px with live pixel readout and presets.
- 🎨 **Custom CSS**: Built-in CSS editor with instant live styling injection.
- 🔤 **Adjust Font**: Choose from System Sans, Inter / Modern, Elegant Serif, Developer Monospace, and Dyslexic Friendly, with real-time sliders for font size and line height.
- 📂 **Folder & File Directory**: View file path breadcrumbs, pick and open any local markdown file with a single click, drag-and-drop any `.md` file into the window, and access recent documents.
- ⚙️ **Markdown Plugin Options**: Granular toggle switches in the Settings drawer for highlighting, math, mermaid, emojis, callouts, and code copy buttons.
- 🚀 **More Features**:
  - 6 Themes: **GitHub Dark**, **GitHub Light**, **Dracula**, **Sepia**, **Cyberpunk Neon**, and **Nord**.
  - View Modes: **Rendered HTML**, **Raw Markdown Source**, and **Side-by-Side Split View**.
  - Document Analytics Bar: Word count, character count, and estimated reading time.
  - Export Suite: **Print to PDF** (`@media print`), **Standalone HTML Export**, and Clipboard tools.
  - In-document search (`Ctrl+F`).

---

## 📂 Project Structure

```
├── manifest.json         # Chrome Extension Manifest V3
├── LICENSE               # MIT Open Source License
├── README.md             # Project documentation
├── sample.md             # Feature showcase demo file
├── icons/                # Extension logos (16, 32, 48, 128px)
├── content/
│   ├── content.js        # Core markdown parsing & UI engine
│   └── content.css       # Themes, layout, and typography
├── popup/
│   ├── popup.html        # Extension action popup
│   ├── popup.css
│   └── popup.js
├── viewer/
│   └── viewer.html       # Standalone Markdown Studio workspace
└── lib/
    ├── marked.min.js     # GFM Markdown parser
    ├── prism.min.js      # Core syntax highlighter
    ├── prism-*.min.js    # Language definitions (Python, Bash, JSON)
    ├── katex.min.js      # LaTeX / Math rendering
    └── katex.min.css     # KaTeX styling
```

---

## 🛠️ Installation Guide

### Step 1: Clone or Download
```bash
git clone https://github.com/<your-username>/md-reader-pro.git
```

### Step 2: Load Unpacked in Google Chrome
1. Open Google Chrome and go to `chrome://extensions/`.
2. Turn **ON** the switch for **Developer mode** in the top-right corner.
3. Click the **Load unpacked** button in the top-left corner.
4. Select the project directory (`md-reader-pro`).

### Step 3: Enable Local File Access (Crucial)
1. On the `chrome://extensions/` page, find **Markdown Reader Pro**.
2. Click **Details**.
3. Toggle **ON** **"Allow access to file URLs"**.
   > *Note: Chrome disables file URL access by default for security. Enabling this allows the extension to automatically format local `.md` files.*

---

## 🧪 Testing

Simply drag any `.md` file (or [`sample.md`](sample.md)) into your Chrome browser, or open:
```
file:///C:/path/to/your/document.md
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for more information.
