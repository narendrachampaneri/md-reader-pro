# MD Reader Pro - Live Feature Showcase 🚀

Welcome to **MD Reader Pro**! This document showcases all the powerful features supported natively by your new Chrome extension.

> [!NOTE]
> This extension runs completely **locally and offline**. Whenever you open any `.md` file in Google Chrome, it is automatically rendered with this gorgeous reader interface!

---

## 📑 Feature Checklist Overview

Here is the exact feature set implemented in this extension:

- [x] **All Built-in Markdown Plugins** (Tables, Task lists, Code blocks, Math, Mermaid, Emojis, Callouts)
- [x] **Auto-generate Outline** (Clickable, searchable sidebar with real-time scrollspy)
- [x] **Auto-refresh Document** (Live synchronization when editing local files on disk)
- [x] **Center Document Content** (One-click toggle between centered and left-aligned reading)
- [x] **Custom Content Width** (Slider from 550px to 1600px with live adjustment)
- [x] **Custom CSS** (Inject and preview custom stylesheet rules live)
- [x] **Adjust Font** (Font families, sizes, line heights, and letter spacing)
- [x] **Folder Directory** (File breadcrumbs, drag-and-drop file opening, and recent documents list)
- [x] **Markdown plugin options** (Granular switches for highlighting, math, mermaid, emojis, etc.)
- [x] **More Features in Development** (6 Themes, PDF export, HTML export, Raw/Split view, In-page Search)

---

## 🎨 Theme & Typography Controls

Use the **Options** button in the top navbar or the theme toggle button:
- 🌙 **GitHub Dark**
- ☀️ **GitHub Light**
- 🧛 **Dracula**
- 📜 **Sepia (Warm Paper)**
- 🌌 **Cyberpunk Neon**
- ❄️ **Nord**

You can also adjust:
- **Font Family**: System Sans, Inter / Modern, Elegant Serif, Developer Mono, Dyslexic Friendly.
- **Font Size**: 13px to 24px.
- **Line Height**: 1.3 to 2.3.

---

## 📊 GFM Tables Support

| Feature | Support | Performance | Offline Ready |
| :--- | :---: | :---: | :---: |
| **Marked Parser** | Full GFM | < 5ms | ✅ Yes |
| **Syntax Highlighting** | Prism.js | Instant | ✅ Yes |
| **LaTeX / Math** | KaTeX | High-speed | ✅ Yes |
| **SVG Diagrams** | Flowcharts & Sequence | Instant SVG | ✅ Yes |
| **Live Sync** | Adaptive Polling | Seamless | ✅ Yes |

---

## 💻 Code Syntax Highlighting with Copy Button

### Python Example
```python
def fibonacci(n: int) -> list[int]:
    """Generate Fibonacci sequence up to n terms."""
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence

print("Fibonacci(10):", fibonacci(10))
```

### JavaScript / Modern ES6
```javascript
async function fetchMarkdownDoc(url) {
  const response = await fetch(url, { cache: 'no-store' });
  const rawMarkdown = await response.text();
  console.log(`Loaded ${rawMarkdown.length} bytes!`);
  return rawMarkdown;
}
```

### Bash Command
```bash
# Clone and view your docs effortlessly
git clone https://github.com/example/awesome-project.git
cd awesome-project
chrome.exe "file:///$PWD/README.md"
```

---

## 📐 Math & LaTeX Equations (KaTeX)

Inline formulas like Einstein's mass-energy equivalence $E = mc^2$ and Euler's formula $e^{i\pi} + 1 = 0$ work effortlessly.

Here is the famous **Gaussian Integral**:

$$\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}$$

And the **Quadratic Formula**:

$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$

---

## 🧜‍♀️ Mermaid Diagrams

### Architecture Flowchart

```mermaid
graph TD
    A[Local .md File on Disk] -->|Opened in Chrome| B(MD Reader Extension)
    B --> C{Auto-Detect Markdown}
    C -->|Yes| D[Render GFM & Plugins]
    D --> E[Auto-Generate Outline]
    D --> F[Live Auto-Refresh Polling]
    D --> G[Prism Syntax & Math]
    F -->|File Changed on Disk| D
```

### Sequence Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Developer
    participant Editor as 📝 Local Editor
    participant File as 📄 README.md
    participant Chrome as 🌐 MD Reader Pro

    User->>Editor: Edit and save file
    Editor->>File: Write updates
    Chrome->>File: Polls for changes (2s)
    File-->>Chrome: New content detected
    Chrome->>Chrome: Re-renders with scroll position preserved!
```

---

## 💡 GitHub & Obsidian Callouts / Admonitions

> [!NOTE]
> Useful information that users should know, even when skimming content.

> [!TIP]
> Helpful advice for doing things better or more easily.

> [!IMPORTANT]
> Key information users need to know to achieve their goal.

> [!WARNING]
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
> Advises about risks or negative outcomes of certain actions.

---

## ⚡ Keyboard Shortcuts

- <kbd>Alt</kbd> + <kbd>O</kbd> : Toggle Outline & Sidebar
- <kbd>Ctrl</kbd> + <kbd>F</kbd> : Open In-Document Search Bar
- <kbd>F11</kbd> : Distraction-free Zen Fullscreen Mode
- <kbd>Esc</kbd> : Close Image Lightbox or Search Bar

---

## 📁 How to Open Local Files

1. Drag and drop any `.md` file directly into this Chrome tab!
2. Or click the **Files & Folder** tab in the sidebar and choose **Click to select file**.
3. Or open `file:///C:/path/to/your/file.md` directly in Chrome's address bar.
