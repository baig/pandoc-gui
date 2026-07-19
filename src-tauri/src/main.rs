#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Stdio;
use tokio::process::Command;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct ConversionResult {
    pub success: bool,
    pub message: String,
    pub output_path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PandocOptions {
    pub input_format: String,
    pub output_format: String,
    pub extra_args: Vec<String>,
    pub standalone: bool,
    pub table_of_contents: bool,
    pub number_sections: bool,
    pub citeproc: bool,
    pub bibliography: Option<String>,
    pub csl: Option<String>,
    pub template: Option<String>,
    pub css: Option<String>,
    pub reference_doc: Option<String>,
    pub metadata: Vec<(String, String)>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FormatInfo {
    pub name: String,
    pub description: String,
    pub extensions: Vec<String>,
    pub category: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PandocVersion {
    pub installed: bool,
    pub version: String,
    pub message: String,
}

#[tauri::command]
async fn check_pandoc() -> Result<PandocVersion, String> {
    let output = Command::new("pandoc")
        .arg("--version")
        .output()
        .await;

    match output {
        Ok(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let version_line = stdout.lines().next().unwrap_or("Unknown");
            Ok(PandocVersion {
                installed: true,
                version: version_line.to_string(),
                message: "Pandoc is installed and ready".to_string(),
            })
        }
        Err(_) => Ok(PandocVersion {
            installed: false,
            version: "Not installed".to_string(),
            message: "Pandoc not found. Please install Pandoc first.".to_string(),
        }),
    }
}

#[tauri::command]
async fn convert_document(
    input_path: String,
    output_path: String,
    options: PandocOptions,
) -> Result<ConversionResult, String> {
    let mut args = vec![];

    args.push(input_path.clone());

    if !options.input_format.is_empty() && options.input_format != "auto" {
        args.push("-f".to_string());
        args.push(options.input_format.clone());
    }

    if !options.output_format.is_empty() {
        args.push("-t".to_string());
        args.push(options.output_format.clone());
    }

    args.push("-o".to_string());
    args.push(output_path.clone());

    if options.standalone {
        args.push("--standalone".to_string());
    }

    if options.table_of_contents {
        args.push("--toc".to_string());
    }

    if options.number_sections {
        args.push("--number-sections".to_string());
    }

    if options.citeproc {
        args.push("--citeproc".to_string());
    }

    if let Some(bib) = options.bibliography {
        if !bib.is_empty() {
            args.push("--bibliography".to_string());
            args.push(bib);
        }
    }

    if let Some(csl) = options.csl {
        if !csl.is_empty() {
            args.push("--csl".to_string());
            args.push(csl);
        }
    }

    if let Some(template) = options.template {
        if !template.is_empty() {
            args.push("--template".to_string());
            args.push(template);
        }
    }

    if let Some(css) = options.css {
        if !css.is_empty() {
            args.push("--css".to_string());
            args.push(css);
        }
    }

    if let Some(ref_doc) = options.reference_doc {
        if !ref_doc.is_empty() {
            args.push("--reference-doc".to_string());
            args.push(ref_doc);
        }
    }

    for (key, value) in options.metadata {
        if !key.is_empty() && !value.is_empty() {
            args.push("-M".to_string());
            args.push(format!("{}={}", key, value));
        }
    }

    for arg in options.extra_args {
        if !arg.is_empty() {
            for part in arg.split_whitespace() {
                args.push(part.to_string());
            }
        }
    }

    let mut cmd = Command::new("pandoc");
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let output = cmd.output().await.map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(ConversionResult {
            success: true,
            message: "Conversion completed successfully".to_string(),
            output_path: Some(output_path),
        })
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Ok(ConversionResult {
            success: false,
            message: format!("Conversion failed: {}", stderr),
            output_path: None,
        })
    }
}

#[tauri::command]
async fn get_pandoc_formats() -> Result<Vec<FormatInfo>, String> {
    let output = Command::new("pandoc")
        .args(["--list-input-formats"])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let formats: Vec<FormatInfo> = stdout
        .lines()
        .map(|line| {
            let name = line.trim().to_string();
            let category = categorize_format(&name);
            FormatInfo {
                name: name.clone(),
                description: get_format_description(&name),
                extensions: get_format_extensions(&name),
                category,
            }
        })
        .collect();

    Ok(formats)
}

fn categorize_format(name: &str) -> String {
    match name {
        "markdown" | "commonmark" | "commonmark_x" | "gfm" | "markdown_mmd" | "markdown_phpextra" | "markdown_strict" => "Markup",
        "html" | "html4" | "html5" | "xhtml" => "Web",
        "docx" | "odt" | "rtf" | "epub" | "epub2" | "epub3" | "fb2" | "txt" | "textile" => "Document",
        "pdf" => "PDF",
        "latex" | "context" | "texinfo" | "man" | "ms" | "plain" => "Typesetting",
        "json" | "ipynb" => "Data",
        "docbook" | "jats" | "tei" | "opml" => "XML",
        "asciidoc" | "asciidoctor" => "AsciiDoc",
        "rst" => "reStructuredText",
        "org" => "Org Mode",
        "mediawiki" | "dokuwiki" | "tikiwiki" | "twiki" | "vimwiki" => "Wiki",
        "beamer" => "Presentation",
        "revealjs" | "s5" | "slideous" | "slidy" | "dzslides" => "Slides",
        "csv" | "tsv" => "Spreadsheet",
        _ => "Other",
    }
    .to_string()
}

fn get_format_description(name: &str) -> String {
    match name {
        "markdown" => "Pandoc's Markdown",
        "commonmark" => "CommonMark Markdown",
        "gfm" => "GitHub-Flavored Markdown",
        "html" => "HTML",
        "html5" => "HTML5",
        "latex" => "LaTeX",
        "pdf" => "Portable Document Format",
        "docx" => "Microsoft Word",
        "odt" => "OpenDocument Text",
        "epub" => "EPUB e-book",
        "epub3" => "EPUB v3 e-book",
        "rtf" => "Rich Text Format",
        "asciidoc" => "AsciiDoc",
        "rst" => "reStructuredText",
        "org" => "Emacs Org mode",
        "json" => "JSON",
        "beamer" => "LaTeX Beamer slides",
        "revealjs" => "reveal.js HTML slides",
        "context" => "ConTeXt",
        "man" => "Groff man",
        "ms" => "Groff ms",
        "plain" => "Plain text",
        "jats" => "JATS XML",
        "tei" => "TEI Simple",
        "mediawiki" => "MediaWiki markup",
        "textile" => "Textile",
        "csv" => "CSV table",
        "tsv" => "TSV table",
        "ipynb" => "Jupyter notebook",
        _ => name,
    }
    .to_string()
}

fn get_format_extensions(name: &str) -> Vec<String> {
    match name {
        "markdown" => vec![".md", ".markdown"],
        "commonmark" => vec![".md", ".commonmark"],
        "gfm" => vec![".md", ".gfm"],
        "html" | "html5" => vec![".html", ".htm"],
        "latex" => vec![".tex", ".latex"],
        "pdf" => vec![".pdf"],
        "docx" => vec![".docx"],
        "odt" => vec![".odt"],
        "epub" | "epub3" => vec![".epub"],
        "rtf" => vec![".rtf"],
        "asciidoc" => vec![".adoc", ".asciidoc"],
        "rst" => vec![".rst"],
        "org" => vec![".org"],
        "json" => vec![".json"],
        "beamer" => vec![".tex", ".beamer"],
        "revealjs" => vec![".html"],
        "context" => vec![".tex"],
        "man" => vec![".1", ".2", ".3", ".man"],
        "ms" => vec![".ms", ".roff"],
        "plain" => vec![".txt"],
        "jats" => vec![".xml"],
        "tei" => vec![".xml"],
        "mediawiki" => vec![".wiki", ".mediawiki"],
        "textile" => vec![".textile"],
        "csv" => vec![".csv"],
        "tsv" => vec![".tsv"],
        "ipynb" => vec![".ipynb"],
        _ => vec![],
    }
    .into_iter()
    .map(|s| s.to_string())
    .collect()
}

#[tauri::command]
async fn preview_document(input_path: String, format: String) -> Result<String, String> {
    let mut args = vec![input_path];

    if format != "auto" && !format.is_empty() {
        args.push("-f".to_string());
        args.push(format);
    }

    args.push("-t".to_string());
    args.push("html".to_string());
    args.push("--standalone".to_string());
    args.push("--mathjax".to_string());

    let output = Command::new("pandoc")
        .args(&args)
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        let html = String::from_utf8_lossy(&output.stdout);
        Ok(html.to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("Preview failed: {}", stderr))
    }
}

#[tauri::command]
fn get_supported_languages() -> Vec<(String, String)> {
    vec![
        ("en".to_string(), "English".to_string()),
        ("zh".to_string(), "中文".to_string()),
        ("es".to_string(), "Español".to_string()),
        ("fr".to_string(), "Français".to_string()),
        ("de".to_string(), "Deutsch".to_string()),
        ("ja".to_string(), "日本語".to_string()),
        ("ko".to_string(), "한국어".to_string()),
        ("ru".to_string(), "Русский".to_string()),
    ]
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            check_pandoc,
            convert_document,
            get_pandoc_formats,
            preview_document,
            get_supported_languages,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
