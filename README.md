# Pandoc GUI

A modern, user-friendly desktop application for [Pandoc](https://pandoc.org/) document conversion, built with **Tauri 2.0** and vanilla JavaScript.

<img width="1491" height="1033" alt="image" src="https://github.com/user-attachments/assets/fe002c94-ada8-4291-8666-9844e9c7175f" />

## Features

- **Intuitive Interface** — Clean, modern UI with drag-and-drop support
- **50+ Formats** — Convert between Markdown, HTML, LaTeX, Word, PDF, EPUB, and many more
- **Live Preview** — Preview your document before converting
- **Advanced Options** — Standalone mode, TOC, section numbering, citeproc, custom templates
- **Metadata Editor** — Add custom metadata key-value pairs
- **Conversion History** — Track recent conversions with status
- **Format Browser** — Browse all supported Pandoc formats with descriptions
- **Cross-Platform** — Works on Windows, macOS, and Linux

## Prerequisites

Before building or running Pandoc GUI, ensure you have:

1. **Rust** (1.77+) — [Install via rustup](https://rustup.rs/)
2. **Node.js** (20+) — [Download here](https://nodejs.org/)
3. **Pandoc** — [Installation guide](https://pandoc.org/installing.html)

### Platform-Specific Dependencies

**Linux (Ubuntu/Debian):**
```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file     libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
```

**macOS:**
Install Xcode Command Line Tools:
```bash
xcode-select --install
```

**Windows:**
- Install [Microsoft Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- WebView2 is usually pre-installed on Windows 11

## Installation

### From Source

```bash
# Clone the repository
git clone https://github.com/yourusername/pandoc-gui.git
cd pandoc-gui

# Install frontend dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build
```

### Pre-built Binaries

Download pre-built binaries from the [Releases](https://github.com/yourusername/pandoc-gui/releases) page.

## Usage

1. **Select Input File** — Click "Browse" or drag and drop a file
2. **Choose Formats** — Select input and output formats (auto-detect available)
3. **Configure Options** — Toggle standalone, TOC, section numbering, citeproc
4. **Advanced Settings** (optional) — Add bibliography, CSL, templates, CSS, metadata
5. **Convert** — Click "Convert Document" and wait for completion
6. **Preview** — Switch to the Preview tab to see a rendered HTML preview

## Supported Formats

### Input Formats
- Markdown (CommonMark, GFM, Pandoc)
- HTML / HTML5
- LaTeX
- Microsoft Word (.docx)
- OpenDocument (.odt)
- EPUB
- reStructuredText
- AsciiDoc
- Org Mode
- Jupyter Notebook (.ipynb)
- And 40+ more...

### Output Formats
- PDF (via LaTeX)
- HTML / HTML5 / reveal.js slides
- Microsoft Word (.docx)
- OpenDocument (.odt)
- EPUB / EPUB3
- LaTeX / Beamer
- Plain Text
- And 40+ more...

## Project Structure

```
pandoc-gui/
├── src/                    # Frontend source
│   ├── index.html         # Main HTML
│   ├── styles.css         # Stylesheet
│   └── app.js             # Frontend logic
├── src-tauri/             # Rust backend
│   ├── src/
│   │   └── main.rs        # Tauri commands
│   ├── Cargo.toml         # Rust dependencies
│   ├── tauri.conf.json    # Tauri configuration
│   └── build.rs           # Build script
├── package.json           # Node dependencies
├── vite.config.js         # Vite configuration
└── README.md
```

## Architecture

```
┌─────────────────────────────┐
│     Frontend (WebView)    │
│  HTML · CSS · JavaScript  │
│                             │
│  ┌───────────────────────┐ │
│  │  File Dialogs         │ │
│  │  Drag & Drop          │ │
│  │  Preview Rendering    │ │
│  └───────────────────────┘ │
└───────────┬─────────────────┘
            │ IPC Bridge
┌───────────▼─────────────────┐
│      Rust Backend           │
│                             │
│  ┌───────────────────────┐ │
│  │  Pandoc Process Mgmt    │ │
│  │  Format Discovery       │ │
│  │  File System Ops        │ │
│  └───────────────────────┘ │
└─────────────────────────────┘
```

## Development

### Frontend Development

The frontend uses vanilla JavaScript with no framework dependencies, making it lightweight and easy to modify.

```bash
# Start dev server with hot reload
npm run dev
```

### Backend Development

Rust commands are defined in `src-tauri/src/main.rs`:

| Command | Description |
|---------|-------------|
| `check_pandoc` | Verify Pandoc installation |
| `convert_document` | Execute conversion with options |
| `get_pandoc_formats` | List all supported formats |
| `preview_document` | Generate HTML preview |
| `get_supported_languages` | UI language options |

### Adding a New Command

1. Define the command in `src-tauri/src/main.rs`:
```rust
#[tauri::command]
async fn my_command(arg: String) -> Result<String, String> {
    Ok(format!("Hello, {}!", arg))
}
```

2. Register it in the invoke handler:
```rust
.invoke_handler(tauri::generate_handler![..., my_command])
```

3. Call from JavaScript:
```javascript
const result = await invoke('my_command', { arg: 'World' });
```

## Building

### Development Build
```bash
npm run tauri dev
```

### Production Build
```bash
npm run tauri build
```

Output binaries will be in `src-tauri/target/release/bundle/`.

### Cross-Compilation

Tauri supports building for multiple platforms. See the [Tauri distribution guide](https://v2.tauri.app/distribute/) for details.

## Troubleshooting

### "Pandoc not found"
- Ensure Pandoc is installed and available in your system PATH
- On Windows, you may need to restart after installing Pandoc

### "Conversion failed"
- Check that the input file is valid
- For PDF output, ensure a LaTeX distribution (TeX Live, MiKTeX) is installed
- Check the error message for specific Pandoc errors

### Build Errors
- Ensure all prerequisites are installed
- Update Rust: `rustup update`
- Clear cache: `cargo clean` and `npm run tauri dev`

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## License

MIT License — see [LICENSE](LICENSE) for details.

## Acknowledgments

- [Pandoc](https://pandoc.org/) by John MacFarlane
- [Tauri](https://tauri.app/) framework
- Icons from [Feather Icons](https://feathericons.com/)
