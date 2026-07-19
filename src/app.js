// ========== State Management ==========
const state = {
    inputPath: '',
    outputPath: '',
    pandocInstalled: false,
    pandocVersion: '',
    history: JSON.parse(localStorage.getItem('pandocHistory') || '[]'),
    formats: [],
    isConverting: false
};

// ========== DOM Elements ==========
const els = {
    pandocStatus: document.getElementById('pandoc-status'),
    statusDot: document.querySelector('.status-dot'),
    statusText: document.querySelector('.status-text'),
    inputPath: document.getElementById('input-path'),
    outputPath: document.getElementById('output-path'),
    inputFormat: document.getElementById('input-format'),
    outputFormat: document.getElementById('output-format'),
    inputInfo: document.getElementById('input-info'),
    fileName: document.querySelector('.file-name'),
    fileSize: document.querySelector('.file-size'),
    btnConvert: document.getElementById('btn-convert'),
    btnPreview: document.getElementById('btn-preview'),
    previewContainer: document.getElementById('preview-container'),
    progressOverlay: document.getElementById('progress-overlay'),
    progressSubtext: document.getElementById('progress-subtext'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message'),
    historyList: document.getElementById('history-list'),
    formatsList: document.getElementById('formats-list'),
    dropZone: document.getElementById('drop-zone'),
    advancedToggle: document.getElementById('btn-advanced-toggle'),
    advancedPanel: document.getElementById('advanced-options'),
    metadataList: document.getElementById('metadata-list')
};

// ========== Initialization ==========
document.addEventListener('DOMContentLoaded', async () => {
    await checkPandoc();
    loadHistory();
    setupEventListeners();
    setupTabs();
    setupDragDrop();
    await loadFormats();
});

// ========== Pandoc Check ==========
async function checkPandoc() {
    try {
        const result = await invoke('check_pandoc');
        state.pandocInstalled = result.installed;
        state.pandocVersion = result.version;

        if (result.installed) {
            els.statusDot.classList.add('ready');
            els.statusText.textContent = result.version;
        } else {
            els.statusDot.classList.add('error');
            els.statusText.textContent = result.message;
            showToast(result.message, 'error');
        }
    } catch (e) {
        els.statusDot.classList.add('error');
        els.statusText.textContent = 'Failed to check Pandoc';
        showToast('Failed to check Pandoc installation', 'error');
    }
}

// ========== Event Listeners ==========
function setupEventListeners() {
    // Browse buttons
    document.getElementById('btn-browse-input').addEventListener('click', () => browseFile('input'));
    document.getElementById('btn-browse-output').addEventListener('click', () => browseFile('output'));
    document.getElementById('btn-browse-bib').addEventListener('click', () => browseFile('bib'));
    document.getElementById('btn-browse-csl').addEventListener('click', () => browseFile('csl'));
    document.getElementById('btn-browse-template').addEventListener('click', () => browseFile('template'));
    document.getElementById('btn-browse-css').addEventListener('click', () => browseFile('css'));
    document.getElementById('btn-browse-refdoc').addEventListener('click', () => browseFile('refdoc'));

    // Convert & Preview
    els.btnConvert.addEventListener('click', convertDocument);
    els.btnPreview.addEventListener('click', previewDocument);

    // Advanced toggle
    els.advancedToggle.addEventListener('click', () => {
        const isOpen = els.advancedPanel.style.display !== 'none';
        els.advancedPanel.style.display = isOpen ? 'none' : 'block';
        els.advancedToggle.classList.toggle('open', !isOpen);
    });

    // Add metadata
    document.getElementById('btn-add-meta').addEventListener('click', addMetadataRow);

    // Auto-suggest output path when input changes
    els.inputPath.addEventListener('change', suggestOutputPath);

    // Format change auto-suggestion
    els.outputFormat.addEventListener('change', suggestOutputPath);
}

// ========== File Browsing ==========
async function browseFile(type) {
    try {
        const { open, save } = window.__TAURI__.dialog;

        if (type === 'input' || type === 'bib' || type === 'csl' || type === 'template' || type === 'css' || type === 'refdoc') {
            const filters = getFileFilters(type);
            const selected = await open({
                multiple: false,
                filters: filters
            });
            if (selected) {
                if (type === 'input') {
                    state.inputPath = selected;
                    els.inputPath.value = selected;
                    updateFileInfo(selected);
                    suggestOutputPath();
                    els.btnConvert.disabled = false;
                    els.btnPreview.disabled = false;
                } else {
                    document.getElementById(`${type}-path`).value = selected;
                }
            }
        } else if (type === 'output') {
            const ext = getExtensionForFormat(els.outputFormat.value);
            const selected = await save({
                filters: [{
                    name: `${els.outputFormat.value.toUpperCase()} files`,
                    extensions: [ext.replace('.', '')]
                }]
            });
            if (selected) {
                state.outputPath = selected;
                els.outputPath.value = selected;
            }
        }
    } catch (e) {
        showToast('File dialog error: ' + e.message, 'error');
    }
}

function getFileFilters(type) {
    switch (type) {
        case 'input':
            return [
                { name: 'All Documents', extensions: ['md', 'markdown', 'html', 'htm', 'tex', 'docx', 'odt', 'rtf', 'epub', 'txt', 'adoc', 'asciidoc', 'rst', 'org', 'json', 'ipynb', 'csv', 'tsv'] },
                { name: 'Markdown', extensions: ['md', 'markdown'] },
                { name: 'HTML', extensions: ['html', 'htm'] },
                { name: 'LaTeX', extensions: ['tex'] },
                { name: 'Word', extensions: ['docx'] },
                { name: 'All Files', extensions: ['*'] }
            ];
        case 'bib':
            return [{ name: 'Bibliography', extensions: ['bib', 'json', 'yaml', 'yml'] }];
        case 'csl':
            return [{ name: 'CSL Style', extensions: ['csl'] }];
        case 'template':
            return [{ name: 'Templates', extensions: ['html', 'tex', 'docx', 'odt'] }];
        case 'css':
            return [{ name: 'CSS', extensions: ['css'] }];
        case 'refdoc':
            return [{ name: 'Reference Doc', extensions: ['docx', 'odt'] }];
        default:
            return [{ name: 'All Files', extensions: ['*'] }];
    }
}

function getExtensionForFormat(format) {
    const map = {
        'docx': '.docx', 'odt': '.odt', 'rtf': '.rtf',
        'epub': '.epub', 'epub3': '.epub', 'txt': '.txt',
        'html': '.html', 'html5': '.html', 'pdf': '.pdf',
        'latex': '.tex', 'context': '.tex', 'texinfo': '.texi',
        'man': '.1', 'ms': '.ms', 'markdown': '.md', 'gfm': '.md',
        'asciidoc': '.adoc', 'rst': '.rst', 'org': '.org',
        'json': '.json', 'jats': '.xml', 'tei': '.xml',
        'mediawiki': '.wiki', 'textile': '.textile',
        'csv': '.csv', 'tsv': '.tsv', 'beamer': '.tex',
        'revealjs': '.html', 's5': '.html', 'slidy': '.html'
    };
    return map[format] || '.out';
}

function updateFileInfo(path) {
    const name = path.split(/[\\/]/).pop();
    els.fileName.textContent = name;
    els.inputInfo.style.display = 'flex';

    // Try to auto-detect format from extension
    const ext = name.split('.').pop().toLowerCase();
    const formatMap = {
        'md': 'markdown', 'markdown': 'markdown',
        'html': 'html', 'htm': 'html',
        'tex': 'latex', 'latex': 'latex',
        'docx': 'docx', 'odt': 'odt',
        'rtf': 'rtf', 'epub': 'epub',
        'txt': 'txt', 'adoc': 'asciidoc',
        'asciidoc': 'asciidoc', 'rst': 'rst',
        'org': 'org', 'json': 'json',
        'ipynb': 'ipynb', 'csv': 'csv', 'tsv': 'tsv'
    };
    if (formatMap[ext] && els.inputFormat.value === 'auto') {
        // Keep auto but show detected
    }
}

function suggestOutputPath() {
    if (!state.inputPath) return;
    const base = state.inputPath.replace(/\.[^.]+$/, '');
    const ext = getExtensionForFormat(els.outputFormat.value);
    const suggested = base + ext;
    state.outputPath = suggested;
    els.outputPath.value = suggested;
}

// ========== Conversion ==========
async function convertDocument() {
    if (!state.pandocInstalled) {
        showToast('Pandoc is not installed', 'error');
        return;
    }
    if (!state.inputPath) {
        showToast('Please select an input file', 'error');
        return;
    }
    if (!state.outputPath) {
        showToast('Please select an output location', 'error');
        return;
    }

    state.isConverting = true;
    showProgress('Converting document...');

    try {
        const metadata = [];
        document.querySelectorAll('.metadata-row').forEach(row => {
            const key = row.querySelector('.meta-key').value.trim();
            const value = row.querySelector('.meta-value').value.trim();
            if (key && value) metadata.push([key, value]);
        });

        const extraArgs = [];
        const extraVal = document.getElementById('extra-args').value.trim();
        if (extraVal) extraArgs.push(extraVal);

        const options = {
            input_format: els.inputFormat.value === 'auto' ? '' : els.inputFormat.value,
            output_format: els.outputFormat.value,
            extra_args: extraArgs,
            standalone: document.getElementById('opt-standalone').checked,
            table_of_contents: document.getElementById('opt-toc').checked,
            number_sections: document.getElementById('opt-number').checked,
            citeproc: document.getElementById('opt-citeproc').checked,
            bibliography: document.getElementById('bib-path').value || null,
            csl: document.getElementById('csl-path').value || null,
            template: document.getElementById('template-path').value || null,
            css: document.getElementById('css-path').value || null,
            reference_doc: document.getElementById('refdoc-path').value || null,
            metadata: metadata
        };

        const result = await invoke('convert_document', {
            inputPath: state.inputPath,
            outputPath: state.outputPath,
            options: options
        });

        hideProgress();
        state.isConverting = false;

        if (result.success) {
            showToast('Conversion successful!', 'success');
            addToHistory(state.inputPath, state.outputPath, true);
        } else {
            showToast(result.message, 'error');
            addToHistory(state.inputPath, state.outputPath, false, result.message);
        }
    } catch (e) {
        hideProgress();
        state.isConverting = false;
        showToast('Conversion failed: ' + e.message, 'error');
        addToHistory(state.inputPath, state.outputPath, false, e.message);
    }
}

// ========== Preview ==========
async function previewDocument() {
    if (!state.inputPath) return;

    els.previewContainer.innerHTML = '<div class="preview-placeholder"><div class="progress-spinner"></div><p>Generating preview...</p></div>';

    try {
        const html = await invoke('preview_document', {
            inputPath: state.inputPath,
            format: els.inputFormat.value === 'auto' ? '' : els.inputFormat.value
        });

        els.previewContainer.innerHTML = `<div class="preview-content">${html}</div>`;
    } catch (e) {
        els.previewContainer.innerHTML = `<div class="preview-placeholder"><p>Preview failed: ${e.message}</p></div>`;
    }
}

// ========== History ==========
function addToHistory(input, output, success, errorMsg = '') {
    const item = {
        input: input.split(/[\\/]/).pop(),
        output: output.split(/[\\/]/).pop(),
        fromFormat: els.inputFormat.value,
        toFormat: els.outputFormat.value,
        success,
        error: errorMsg,
        timestamp: new Date().toISOString()
    };

    state.history.unshift(item);
    if (state.history.length > 50) state.history.pop();
    localStorage.setItem('pandocHistory', JSON.stringify(state.history));
    loadHistory();
}

function loadHistory() {
    if (state.history.length === 0) {
        els.historyList.innerHTML = '<div class="history-empty"><p>No conversions yet</p></div>';
        return;
    }

    els.historyList.innerHTML = state.history.map(item => `
        <div class="history-item">
            <div class="history-item-info">
                <span class="history-item-file">${escapeHtml(item.input)} → ${escapeHtml(item.output)}</span>
                <span class="history-item-meta">${formatDate(item.timestamp)} · ${item.fromFormat} → ${item.toFormat}</span>
            </div>
            <span class="history-item-status ${item.success ? 'success' : 'error'}">${item.success ? 'Success' : 'Failed'}</span>
        </div>
    `).join('');
}

// ========== Formats ==========
async function loadFormats() {
    try {
        const formats = await invoke('get_pandoc_formats');
        state.formats = formats;

        const categories = {};
        formats.forEach(f => {
            if (!categories[f.category]) categories[f.category] = [];
            categories[f.category].push(f);
        });

        els.formatsList.innerHTML = Object.entries(categories).map(([cat, items]) => `
            <div class="format-category">
                <div class="format-category-title">${escapeHtml(cat)}</div>
                ${items.map(f => `
                    <div class="format-item">
                        <div>
                            <div class="format-item-name">${escapeHtml(f.name)}</div>
                            <div class="format-item-desc">${escapeHtml(f.description)}</div>
                        </div>
                        <span class="format-item-ext">${f.extensions.map(e => escapeHtml(e)).join(' ')}</span>
                    </div>
                `).join('')}
            </div>
        `).join('');
    } catch (e) {
        els.formatsList.innerHTML = `<div class="formats-loading">Error loading formats: ${escapeHtml(e.message)}</div>`;
    }
}

// ========== Tabs ==========
function setupTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`tab-${tab}`).classList.add('active');
        });
    });
}

// ========== Drag & Drop ==========
function setupDragDrop() {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        els.dropZone.addEventListener(eventName, preventDefaults, false);
        document.body.addEventListener(eventName, preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        els.dropZone.addEventListener(eventName, () => els.dropZone.classList.add('drag-over'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        els.dropZone.addEventListener(eventName, () => els.dropZone.classList.remove('drag-over'), false);
    });

    els.dropZone.addEventListener('drop', handleDrop, false);
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

async function handleDrop(e) {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        // In Tauri, we'd use the path from the drop event
        // For now, show a message to use browse
        showToast('Please use the Browse button to select files', 'error');
    }
}

// ========== Metadata ==========
function addMetadataRow() {
    const row = document.createElement('div');
    row.className = 'metadata-row';
    row.innerHTML = `
        <input type="text" placeholder="Key" class="meta-key">
        <input type="text" placeholder="Value" class="meta-value">
        <button class="btn-remove-meta">×</button>
    `;
    row.querySelector('.btn-remove-meta').addEventListener('click', () => row.remove());
    els.metadataList.appendChild(row);
}

// ========== Utilities ==========
function showProgress(text) {
    els.progressSubtext.textContent = text;
    els.progressOverlay.style.display = 'flex';
}

function hideProgress() {
    els.progressOverlay.style.display = 'none';
}

function showToast(message, type = '') {
    els.toastMessage.textContent = message;
    els.toast.className = 'toast ' + type;
    els.toast.style.display = 'block';
    setTimeout(() => {
        els.toast.style.display = 'none';
    }, 4000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString();
}

// Tauri invoke wrapper for global API
async function invoke(cmd, args = {}) {
    if (window.__TAURI__) {
        return await window.__TAURI__.core.invoke(cmd, args);
    }
    throw new Error('Tauri API not available');
}
