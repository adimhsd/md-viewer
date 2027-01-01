import { Marked } from 'marked';
import hljs from 'highlight.js';
import { safeSetHTML } from './lib/sanitize.js';
import { SAMPLES } from './lib/samples.js';

const STORAGE_KEYS = {
  theme: 'adi_lp_theme',
  content: 'md_viewer_content_v1',
  filename: 'md_viewer_filename_v1',
  syncScroll: 'md_viewer_sync_scroll_v1',
  splitRatio: 'md_viewer_split_ratio_v1',
  lang: 'md_viewer_lang_v1',
  visited: 'md_viewer_visited_v1'
};

const MIN_SPLIT_PCT = 20;
const MAX_SPLIT_PCT = 80;

const MODE_LABELS = {
  split: 'Split',
  editor: 'Editor',
  preview: 'Pratinjau'
};

// Elements
const htmlEl = document.documentElement;
const workspaceEl = document.getElementById('workspace');
const editorPane = document.getElementById('editor-pane');
const previewPane = document.getElementById('preview-pane');
const splitResizer = document.getElementById('split-resizer');
const mdInput = document.getElementById('md-input');
const mdOutput = document.getElementById('md-output');
const previewScroll = document.getElementById('preview-scroll');
const tocNav = document.getElementById('toc-nav');
const tocToggleBtn = document.getElementById('toc-toggle-btn');
const tocCloseBtn = document.getElementById('toc-close-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const langToggleBtn = document.getElementById('lang-toggle');
const fileNameInput = document.getElementById('file-name-input');
const openFileBtn = document.getElementById('open-file-btn');
const fileInput = document.getElementById('file-input');
const sampleSelect = document.getElementById('sample-select');
const exportMdBtn = document.getElementById('export-md-btn');
const exportHtmlBtn = document.getElementById('export-html-btn');
const printBtn = document.getElementById('print-btn');
const copyMdBtn = document.getElementById('copy-md-btn');
const clearBtn = document.getElementById('clear-btn');
const saveIndicator = document.getElementById('save-indicator');
const syncScrollCheckbox = document.getElementById('sync-scroll-checkbox');
const statWords = document.getElementById('stat-words');
const statChars = document.getElementById('stat-chars');
const statLines = document.getElementById('stat-lines');
const statReadtime = document.getElementById('stat-readtime');
const dropOverlay = document.getElementById('drop-overlay');
const toastContainer = document.getElementById('toast-container');
const visitorCounterEl = document.getElementById('visitor-counter');
const visitorCountEl = document.getElementById('visitor-count');
const visitorSepEl = document.getElementById('visitor-sep');
const modeTabs = Array.from(document.querySelectorAll('.mode-tab'));
const toolBtns = Array.from(document.querySelectorAll('.tool-btn'));

// Storage helpers
function readStorage(key, fallback = null) {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

// Toast notifications
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast is-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, 2800);
}

// Theme management
function getCurrentTheme() {
  return htmlEl.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyTheme(theme, persist = false) {
  const next = theme === 'light' ? 'light' : 'dark';
  const isDark = next === 'dark';
  htmlEl.setAttribute('data-theme', next);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#1e1e1e' : '#fafafa');

  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaScheme) metaScheme.setAttribute('content', next);

  if (themeToggleBtn) {
    const label = isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
    themeToggleBtn.setAttribute('aria-label', label);
    themeToggleBtn.setAttribute('title', label);
  }

  if (persist) {
    writeStorage(STORAGE_KEYS.theme, next);
  }
}

themeToggleBtn.addEventListener('click', () => {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
});

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEYS.theme && (event.newValue === 'light' || event.newValue === 'dark')) {
    applyTheme(event.newValue, false);
  }
});

// Mode & dynamic title management
let currentMode = 'split';

function resolveInitialMode() {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash in MODE_LABELS) return hash;
  return window.innerWidth <= 768 ? 'preview' : 'split';
}

function setMode(mode, updateHash = true) {
  if (!(mode in MODE_LABELS)) return;
  currentMode = mode;

  workspaceEl.classList.remove('mode-split', 'mode-editor', 'mode-preview');
  workspaceEl.classList.add(`mode-${mode}`);

  for (const tab of modeTabs) {
    const isActive = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-pressed', String(isActive));
  }

  document.title = `MD Viewer | ${MODE_LABELS[mode]}`;

  if (updateHash && window.location.hash !== `#${mode}`) {
    window.history.replaceState(null, '', `#${mode}`);
  }
}

for (const tab of modeTabs) {
  tab.addEventListener('click', () => {
    setMode(tab.dataset.mode);
  });
}

window.addEventListener('hashchange', () => {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash in MODE_LABELS && hash !== currentMode) {
    setMode(hash, false);
  }
});

// TOC drawer state
function setTocOpen(open) {
  workspaceEl.setAttribute('data-toc-open', open ? 'true' : 'false');
  tocToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

tocToggleBtn.addEventListener('click', () => {
  const isOpen = workspaceEl.getAttribute('data-toc-open') === 'true';
  setTocOpen(!isOpen);
});

tocCloseBtn.addEventListener('click', () => {
  setTocOpen(false);
});

// Markdown instance
const markedInstance = new Marked({
  gfm: true,
  breaks: false
});

function slugify(text) {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'bagian'
  );
}

// Highlight code blocks & wrap with copy header via DOM API (post-sanitization)
function enhanceCodeBlocks(container) {
  const pres = container.querySelectorAll('pre');
  for (const pre of pres) {
    const code = pre.querySelector('code');
    if (!code) continue;

    let detectedLang = '';
    const langClass = Array.from(code.classList).find((c) => c.startsWith('language-'));
    if (langClass) {
      detectedLang = langClass.slice('language-'.length);
    }

    const rawCode = code.textContent ?? '';
    try {
      if (detectedLang && hljs.getLanguage(detectedLang)) {
        const result = hljs.highlight(rawCode, { language: detectedLang, ignoreIllegals: true });
        code.innerHTML = result.value;
      } else {
        const result = hljs.highlightAuto(rawCode);
        code.innerHTML = result.value;
        if (!detectedLang && result.language) {
          detectedLang = result.language;
        }
      }
      code.classList.add('hljs');
    } catch {
      // Keep plain escaped text if highlighting fails
    }

    const wrap = document.createElement('div');
    wrap.className = 'code-block-wrap notranslate';
    wrap.setAttribute('translate', 'no');

    const header = document.createElement('div');
    header.className = 'code-block-header';

    const badge = document.createElement('span');
    badge.className = 'code-lang-badge';
    badge.textContent = detectedLang || 'teks';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'code-copy-btn';
    copyBtn.textContent = 'Salin';
    copyBtn.setAttribute('aria-label', 'Salin blok kode');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(rawCode);
        copyBtn.textContent = 'Tersalin!';
        window.setTimeout(() => {
          copyBtn.textContent = 'Salin';
        }, 1600);
      } catch {
        showToast('Tidak dapat menyalin kode secara otomatis.', 'error');
      }
    });

    header.append(badge, copyBtn);
    pre.replaceWith(wrap);
    wrap.append(header, pre);
  }
}

// Wrap tables for horizontal overflow on small screens
function enhanceTables(container) {
  const tables = container.querySelectorAll('table');
  for (const table of tables) {
    const scrollWrap = document.createElement('div');
    scrollWrap.className = 'table-scroll';
    table.replaceWith(scrollWrap);
    scrollWrap.appendChild(table);
  }
}

// Secure external links post-sanitization
function enhanceLinks(container) {
  const links = container.querySelectorAll('a[href]');
  for (const link of links) {
    const href = link.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  }
}

// Scrollspy cleanup / observer state
const supportsScrollTargetGroup =
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('scroll-target-group: auto');
let tocObserver = null;

function syncNativeAriaCurrent() {
  if (!supportsScrollTargetGroup) return;
  const currentLink = tocNav.querySelector('a:target-current');
  const allLinks = tocNav.querySelectorAll('a');
  for (const link of allLinks) {
    link.setAttribute('aria-current', link === currentLink ? 'true' : 'false');
  }
}

if (supportsScrollTargetGroup) {
  previewScroll.addEventListener('scrollend', syncNativeAriaCurrent);
}

// Assign unique heading IDs & rebuild TOC
function buildTOC(container) {
  if (tocObserver) {
    tocObserver.disconnect();
    tocObserver = null;
  }

  const headings = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  tocNav.replaceChildren();

  if (headings.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'toc-empty';
    empty.textContent = 'Belum ada judul dalam dokumen.';
    tocNav.appendChild(empty);
    return;
  }

  const usedIds = new Map();
  const fragment = document.createDocumentFragment();
  const tocLinks = [];

  for (const heading of headings) {
    const level = Number(heading.tagName.slice(1));
    const text = (heading.textContent || '').trim() || 'Bagian';
    const base = slugify(text);
    const count = usedIds.get(base) || 0;
    usedIds.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count}`;

    heading.id = id;
    heading.setAttribute('tabindex', '-1');

    const link = document.createElement('a');
    link.href = `#${id}`;
    link.className = `toc-link toc-level-${level}`;
    link.textContent = text;
    link.addEventListener('click', (event) => {
      event.preventDefault();
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
      heading.focus({ preventScroll: true });
      if (window.innerWidth <= 980) {
        setTocOpen(false);
      }
      for (const item of tocLinks) {
        const isTarget = item === link;
        item.setAttribute('aria-current', isTarget ? 'true' : 'false');
        if (!supportsScrollTargetGroup) {
          item.classList.toggle('target-current', isTarget);
        }
      }
    });

    tocLinks.push(link);
    fragment.appendChild(link);
  }

  tocNav.appendChild(fragment);

  if (supportsScrollTargetGroup) {
    window.requestAnimationFrame(syncNativeAriaCurrent);
  } else if ('IntersectionObserver' in window) {
    tocObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const activeId = entry.target.id;
            for (const link of tocLinks) {
              const isActive = link.getAttribute('href') === `#${activeId}`;
              link.classList.toggle('target-current', isActive);
              link.setAttribute('aria-current', isActive ? 'true' : 'false');
            }
          }
        }
      },
      {
        root: previewScroll,
        rootMargin: '-12% 0px -70% 0px',
        threshold: 0
      }
    );
    for (const heading of headings) {
      tocObserver.observe(heading);
    }
  }
}

// Document stats
function updateStats(text) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const chars = text.length;
  const lines = text ? text.split('\n').length : 0;
  const minutes = Math.max(1, Math.ceil(words / 200));

  statWords.textContent = `${words.toLocaleString('id-ID')} kata`;
  statChars.textContent = `${chars.toLocaleString('id-ID')} karakter`;
  statLines.textContent = `${lines.toLocaleString('id-ID')} baris`;
  statReadtime.textContent = `~${minutes} mnt baca`;
}

// Render pipeline
let renderVersion = 0;

async function renderMarkdown(source) {
  const version = ++renderVersion;
  const parsed = markedInstance.parse(source || '');
  const html = typeof parsed === 'string' ? parsed : await parsed;

  if (version !== renderVersion) return;

  await safeSetHTML(mdOutput, html);
  if (version !== renderVersion) return;

  enhanceLinks(mdOutput);
  enhanceCodeBlocks(mdOutput);
  enhanceTables(mdOutput);
  buildTOC(mdOutput);
}

// Auto-save debounce
let renderTimer = null;
let saveTimer = null;

function scheduleUpdate() {
  const value = mdInput.value;
  updateStats(value);

  saveIndicator.textContent = 'Menyimpan...';
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    writeStorage(STORAGE_KEYS.content, value);
    saveIndicator.textContent = 'Tersimpan otomatis';
  }, 350);

  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(() => {
    renderMarkdown(value);
  }, 110);
}

mdInput.addEventListener('input', scheduleUpdate);

// Filename persistence
function sanitizeFilename(name, fallback = 'dokumen.md') {
  const cleaned = (name || '').trim().replace(/[\\/:*?"<>|]/g, '-');
  return cleaned || fallback;
}

fileNameInput.addEventListener('input', () => {
  writeStorage(STORAGE_KEYS.filename, sanitizeFilename(fileNameInput.value));
});

// Formatting toolbar actions
function applyEditorAction(action) {
  const start = mdInput.selectionStart;
  const end = mdInput.selectionEnd;
  const text = mdInput.value;
  const selected = text.slice(start, end);

  let replacement = '';
  let selectStart = start;
  let selectEnd = start;

  switch (action) {
    case 'h2':
      replacement = `## ${selected || 'Judul Bagian'}`;
      selectStart = start + 3;
      selectEnd = start + replacement.length;
      break;
    case 'bold':
      replacement = `**${selected || 'teks tebal'}**`;
      selectStart = start + 2;
      selectEnd = start + replacement.length - 2;
      break;
    case 'italic':
      replacement = `*${selected || 'teks miring'}*`;
      selectStart = start + 1;
      selectEnd = start + replacement.length - 1;
      break;
    case 'code':
      replacement = `\`${selected || 'kode'}\``;
      selectStart = start + 1;
      selectEnd = start + replacement.length - 1;
      break;
    case 'codeblock':
      replacement = `\n\`\`\`javascript\n${selected || '// Tulis kode di sini'}\n\`\`\`\n`;
      selectStart = start + 15;
      selectEnd = start + replacement.length - 5;
      break;
    case 'quote':
      replacement = `> ${selected || 'Kutipan penting di sini.'}`;
      selectStart = start + 2;
      selectEnd = start + replacement.length;
      break;
    case 'list':
      replacement = selected
        ? selected.split('\n').map((line) => `- ${line}`).join('\n')
        : '- Poin pertama\n- Poin kedua';
      selectStart = start + 2;
      selectEnd = start + replacement.length;
      break;
    case 'task':
      replacement = selected
        ? selected.split('\n').map((line) => `- [ ] ${line}`).join('\n')
        : '- [ ] Tugas pertama\n- [ ] Tugas kedua';
      selectStart = start + 6;
      selectEnd = start + replacement.length;
      break;
    case 'table':
      replacement = `\n| Kolom A | Kolom B | Kolom C |\n| --- | --- | --- |\n| Nilai 1 | Nilai 2 | Nilai 3 |\n`;
      selectStart = start + replacement.length;
      selectEnd = selectStart;
      break;
    case 'link':
      replacement = `[${selected || 'teks tautan'}](https://contoh.id)`;
      selectStart = start + 1;
      selectEnd = start + 1 + (selected || 'teks tautan').length;
      break;
    default:
      return;
  }

  mdInput.setRangeText(replacement, start, end, 'end');
  mdInput.focus();
  mdInput.setSelectionRange(selectStart, selectEnd);
  scheduleUpdate();
}

for (const btn of toolBtns) {
  btn.addEventListener('click', () => applyEditorAction(btn.dataset.action));
}

// Keyboard shortcuts inside editor
mdInput.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') {
    event.preventDefault();
    const start = mdInput.selectionStart;
    const end = mdInput.selectionEnd;
    mdInput.setRangeText('  ', start, end, 'end');
    scheduleUpdate();
    return;
  }

  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase();
    if (key === 'b') {
      event.preventDefault();
      applyEditorAction('bold');
    } else if (key === 'i') {
      event.preventDefault();
      applyEditorAction('italic');
    } else if (key === 's') {
      event.preventDefault();
      downloadMarkdown();
    }
  }
});

// Copy & clear
copyMdBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(mdInput.value);
    showToast('Teks Markdown berhasil disalin.', 'success');
  } catch {
    showToast('Gagal menyalin teks Markdown.', 'error');
  }
});

clearBtn.addEventListener('click', () => {
  if (!mdInput.value.trim()) return;
  const confirmed = window.confirm('Kosongkan seluruh isi editor Markdown saat ini?');
  if (!confirmed) return;
  mdInput.value = '';
  scheduleUpdate();
  mdInput.focus();
  showToast('Isi editor telah dikosongkan.');
});

// File open & drag-and-drop
function loadFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast('Ukuran berkas melebihi batas 5 MB.', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    mdInput.value = String(reader.result || '');
    const safeName = sanitizeFilename(file.name, 'dokumen.md');
    fileNameInput.value = safeName;
    writeStorage(STORAGE_KEYS.filename, safeName);
    scheduleUpdate();
    showToast(`Berhasil membuka ${safeName}.`, 'success');
  };
  reader.onerror = () => {
    showToast('Gagal membaca berkas yang dipilih.', 'error');
  };
  reader.readAsText(file, 'utf-8');
}

openFileBtn.addEventListener('click', () => {
  fileInput.value = '';
  fileInput.click();
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) loadFile(file);
});

let dragDepth = 0;

window.addEventListener('dragenter', (event) => {
  if (!event.dataTransfer?.types?.includes('Files')) return;
  event.preventDefault();
  dragDepth += 1;
  dropOverlay.hidden = false;
  dropOverlay.setAttribute('aria-hidden', 'false');
});

window.addEventListener('dragover', (event) => {
  if (!event.dataTransfer?.types?.includes('Files')) return;
  event.preventDefault();
});

window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) {
    dropOverlay.hidden = true;
    dropOverlay.setAttribute('aria-hidden', 'true');
  }
});

window.addEventListener('drop', (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropOverlay.hidden = true;
  dropOverlay.setAttribute('aria-hidden', 'true');
  const file = event.dataTransfer?.files?.[0];
  if (file) loadFile(file);
});

// Sample loader
sampleSelect.addEventListener('change', () => {
  const key = sampleSelect.value;
  if (!key || !(key in SAMPLES)) return;
  const sample = SAMPLES[key];
  mdInput.value = sample.content;
  fileNameInput.value = sample.filename;
  writeStorage(STORAGE_KEYS.filename, sample.filename);
  sampleSelect.value = '';
  scheduleUpdate();
  showToast(`Contoh "${sample.filename}" dimuat.`, 'success');
});

// Export helpers
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadMarkdown() {
  const rawName = sanitizeFilename(fileNameInput.value, 'dokumen.md');
  const filename = /\.(md|markdown|txt)$/i.test(rawName) ? rawName : `${rawName}.md`;
  const blob = new Blob([mdInput.value], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, filename);
  showToast(`Berkas ${filename} diunduh.`, 'success');
}

function escapeHtmlAttr(value) {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return ch;
    }
  });
}

function downloadStandaloneHtml() {
  const rawName = sanitizeFilename(fileNameInput.value, 'dokumen.md');
  const baseName = rawName.replace(/\.(md|markdown|txt)$/i, '') || 'dokumen';
  const filename = `${baseName}.html`;
  const theme = getCurrentTheme();
  const bodyHtml = mdOutput.innerHTML;
  const safeTitle = escapeHtmlAttr(`MD Viewer | ${baseName}`);

  const doc = `<!doctype html>
<html lang="id" data-theme="${theme}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<link href="https://fonts.googleapis.com/css2?family=Ubuntu:ital,wght@0,400;0,500;0,700;1,400&family=Ubuntu+Mono:wght@400;700&display=swap" rel="stylesheet" />
<style>
:root{--bg:#fafafa;--surface:#fff;--text:#111;--muted:#3d3d3d;--border:#dcdcdc;--primary:#e95420;--aubergine:#77216f;}
[data-theme="dark"]{--bg:#1e1e1e;--surface:#2c2c2c;--text:#f7f7f7;--muted:#d4d4d4;--border:#3d3d3d;}
body{margin:0;padding:1.25rem;background:var(--bg);color:var(--text);font-family:'Ubuntu',sans-serif;line-height:1.7;}
article{width:100%;max-width:none;box-sizing:border-box;margin:0;background:var(--surface);padding:1.5rem;border-radius:12px;border:1px solid var(--border);}
h1{border-bottom:2px solid var(--primary);padding-bottom:.3em;}
h2{border-bottom:1px solid var(--border);padding-bottom:.2em;}
h3{color:var(--aubergine);}
a{color:var(--primary);}
p,li{color:var(--muted);}
pre{background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:1rem;overflow:auto;font-family:'Ubuntu Mono',monospace;}
code{font-family:'Ubuntu Mono',monospace;}
blockquote{margin:1em 0;padding:.8rem 1rem;border-left:4px solid var(--aubergine);background:rgba(119,33,111,.1);}
table{width:100%;border-collapse:collapse;margin:1em 0;}
th,td{border:1px solid var(--border);padding:.55rem .75rem;text-align:left;}
.code-copy-btn{display:none;}
footer{width:100%;max-width:none;margin:1.25rem 0 0;font-family:'Ubuntu Mono',monospace;font-size:.8rem;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5rem;}
footer a{color:var(--primary);font-weight:700;text-decoration:none;}
</style>
</head>
<body>
<article>${bodyHtml}</article>
<footer><span>MD Viewer — Pembaca &amp; editor Markdown cepat bergaya Ubuntu Yaru.</span><span>dev by: <a href="https://adi-muhamad.my.id" target="_blank" rel="noopener noreferrer">adi-muhamad.my.id</a></span></footer>
</body>
</html>`;

  const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, filename);
  showToast(`Berkas ${filename} diunduh.`, 'success');
}

exportMdBtn.addEventListener('click', downloadMarkdown);
exportHtmlBtn.addEventListener('click', downloadStandaloneHtml);
printBtn.addEventListener('click', () => window.print());

// Synchronized scrolling
let isSyncing = false;

const savedSync = readStorage(STORAGE_KEYS.syncScroll, 'true');
syncScrollCheckbox.checked = savedSync !== 'false';
syncScrollCheckbox.addEventListener('change', () => {
  writeStorage(STORAGE_KEYS.syncScroll, syncScrollCheckbox.checked ? 'true' : 'false');
});

mdInput.addEventListener('scroll', () => {
  if (!syncScrollCheckbox.checked || isSyncing || currentMode !== 'split') return;
  const maxSrc = mdInput.scrollHeight - mdInput.clientHeight;
  if (maxSrc <= 0) return;
  const ratio = mdInput.scrollTop / maxSrc;
  isSyncing = true;
  previewScroll.scrollTop = ratio * (previewScroll.scrollHeight - previewScroll.clientHeight);
  window.requestAnimationFrame(() => {
    isSyncing = false;
  });
});

previewScroll.addEventListener('scroll', () => {
  if (!syncScrollCheckbox.checked || isSyncing || currentMode !== 'split') return;
  const maxSrc = previewScroll.scrollHeight - previewScroll.clientHeight;
  if (maxSrc <= 0) return;
  const ratio = previewScroll.scrollTop / maxSrc;
  isSyncing = true;
  mdInput.scrollTop = ratio * (mdInput.scrollHeight - mdInput.clientHeight);
  window.requestAnimationFrame(() => {
    isSyncing = false;
  });
});

// Split pane resizer
let currentSplitPct = 50;
let dragState = null;

function applySplitRatio(pct, persist = false) {
  const clamped = Math.min(MAX_SPLIT_PCT, Math.max(MIN_SPLIT_PCT, Math.round(pct * 100) / 100));
  currentSplitPct = clamped;
  const rightPct = Math.round((100 - clamped) * 100) / 100;

  workspaceEl.style.setProperty('--editor-fr', `${clamped}fr`);
  workspaceEl.style.setProperty('--preview-fr', `${rightPct}fr`);

  if (splitResizer) {
    splitResizer.setAttribute('aria-valuenow', String(Math.round(clamped)));
  }

  if (persist) {
    writeStorage(STORAGE_KEYS.splitRatio, String(clamped));
  }
}

if (splitResizer && editorPane && previewPane) {
  splitResizer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || window.innerWidth <= 768 || currentMode !== 'split') return;
    event.preventDefault();

    const left = editorPane.getBoundingClientRect().left;
    const right = previewPane.getBoundingClientRect().right;
    const resizerWidth = splitResizer.getBoundingClientRect().width || 8;
    const availableWidth = right - left - resizerWidth;

    dragState = {
      pointerId: event.pointerId,
      left,
      resizerWidth,
      availableWidth
    };

    try {
      splitResizer.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    splitResizer.classList.add('is-dragging');
    document.body.classList.add('is-resizing-split');
  });

  splitResizer.addEventListener('pointermove', (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId || dragState.availableWidth <= 0) return;
    const rawPct = ((event.clientX - dragState.left - dragState.resizerWidth / 2) / dragState.availableWidth) * 100;
    applySplitRatio(rawPct, false);
  });

  const endDrag = (event) => {
    if (!dragState || (event && event.pointerId !== dragState.pointerId)) return;
    const pointerId = dragState.pointerId;
    dragState = null;

    try {
      if (splitResizer.hasPointerCapture(pointerId)) {
        splitResizer.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore release errors
    }
    splitResizer.classList.remove('is-dragging');
    document.body.classList.remove('is-resizing-split');
    applySplitRatio(currentSplitPct, true);
  };

  splitResizer.addEventListener('pointerup', endDrag);
  splitResizer.addEventListener('pointercancel', endDrag);

  splitResizer.addEventListener('dblclick', () => {
    applySplitRatio(50, true);
    showToast('Proporsi panel dikembalikan ke 50:50.');
  });

  splitResizer.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 5 : 2;
    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        applySplitRatio(currentSplitPct - step, true);
        break;
      case 'ArrowRight':
        event.preventDefault();
        applySplitRatio(currentSplitPct + step, true);
        break;
      case 'Home':
        event.preventDefault();
        applySplitRatio(MIN_SPLIT_PCT, true);
        break;
      case 'End':
        event.preventDefault();
        applySplitRatio(MAX_SPLIT_PCT, true);
        break;
      case 'Enter':
      case '0':
        event.preventDefault();
        applySplitRatio(50, true);
        showToast('Proporsi panel dikembalikan ke 50:50.');
        break;
      default:
        break;
    }
  });
}

// Google Translate language toggle (IN / ENG)
let currentLang = 'id';
let gtLoadPromise = null;

function setGoogTransCookie(lang) {
  const host = window.location.hostname;
  const isIpOrLocal = !host || !host.includes('.') || /^(\d{1,3}\.){3}\d{1,3}$/.test(host);

  if (lang === 'en') {
    document.cookie = 'googtrans=/id/en; path=/; SameSite=Lax';
    if (!isIpOrLocal) {
      document.cookie = `googtrans=/id/en; path=/; domain=.${host}; SameSite=Lax`;
    }
    return;
  }

  document.cookie = 'googtrans=/id/id; path=/; SameSite=Lax';
  document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
  if (!isIpOrLocal) {
    document.cookie = `googtrans=/id/id; path=/; domain=.${host}; SameSite=Lax`;
    document.cookie = `googtrans=; path=/; domain=.${host}; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }
}

function readInitialLang() {
  if (/(?:^|;\s*)googtrans=\/id\/en(?:;|$)/.test(document.cookie)) {
    return 'en';
  }
  const saved = readStorage(STORAGE_KEYS.lang, 'id');
  return saved === 'en' ? 'en' : 'id';
}

function updateLangButtonUI(lang) {
  const next = lang === 'en' ? 'en' : 'id';
  currentLang = next;
  htmlEl.setAttribute('lang', next);

  if (langToggleBtn) {
    langToggleBtn.setAttribute('data-lang', next);
    langToggleBtn.setAttribute('aria-pressed', next === 'en' ? 'true' : 'false');
    const ariaLabel =
      next === 'en'
        ? 'English (Klik untuk ganti ke Bahasa Indonesia)'
        : 'Bahasa Indonesia (Klik untuk ganti ke English)';
    const title =
      next === 'en'
        ? 'English (Klik untuk Bahasa Indonesia)'
        : 'Bahasa Indonesia (Klik untuk English)';
    langToggleBtn.setAttribute('aria-label', ariaLabel);
    langToggleBtn.setAttribute('title', title);
  }
}

function waitForTranslateCombo(timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      const combo = document.querySelector('.goog-te-combo');
      if (combo) {
        window.clearInterval(timer);
        resolve(combo);
      } else if (Date.now() - start >= timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Google Translate combo timeout'));
      }
    }, 120);
  });
}

function ensureGoogleTranslateLoaded() {
  const existingCombo = document.querySelector('.goog-te-combo');
  if (existingCombo) return Promise.resolve(existingCombo);

  if (!gtLoadPromise) {
    gtLoadPromise = new Promise((resolve, reject) => {
      window.googleTranslateElementInit = () => {
        try {
          // eslint-disable-next-line no-new
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'id',
              includedLanguages: 'id,en',
              autoDisplay: false
            },
            'google_translate_element'
          );
          waitForTranslateCombo().then(resolve).catch(reject);
        } catch (err) {
          reject(err);
        }
      };

      const script = document.createElement('script');
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.onerror = () => reject(new Error('Google Translate script failed'));
      document.head.appendChild(script);
    }).catch((err) => {
      gtLoadPromise = null;
      throw err;
    });
  }

  return gtLoadPromise;
}

async function switchLanguage(targetLang, { silent = false } = {}) {
  const next = targetLang === 'en' ? 'en' : 'id';

  // Flush editor draft & filename before any translation/reload
  writeStorage(STORAGE_KEYS.content, mdInput.value);
  writeStorage(STORAGE_KEYS.filename, sanitizeFilename(fileNameInput.value));
  writeStorage(STORAGE_KEYS.lang, next);
  setGoogTransCookie(next);

  if (next === 'en') {
    if (langToggleBtn) {
      langToggleBtn.classList.add('is-loading');
      langToggleBtn.disabled = true;
    }
    try {
      const combo = await ensureGoogleTranslateLoaded();
      combo.value = 'en';
      combo.dispatchEvent(new Event('change', { bubbles: true }));
      updateLangButtonUI('en');
      if (!silent) {
        showToast('Bahasa diubah ke English (ENG).', 'success');
      }
    } catch {
      writeStorage(STORAGE_KEYS.lang, 'id');
      setGoogTransCookie('id');
      updateLangButtonUI('id');
      if (!silent) {
        showToast('Gagal memuat Google Translate. Periksa koneksi internet Anda.', 'error');
      }
    } finally {
      if (langToggleBtn) {
        langToggleBtn.classList.remove('is-loading');
        langToggleBtn.disabled = false;
      }
    }
    return;
  }

  updateLangButtonUI('id');
  const combo = document.querySelector('.goog-te-combo');
  if (combo) {
    combo.value = 'id';
    combo.dispatchEvent(new Event('change', { bubbles: true }));
  }

  window.setTimeout(() => {
    if (htmlEl.classList.contains('translated-ltr') || htmlEl.classList.contains('translated-rtl')) {
      window.location.reload();
    } else if (!silent) {
      showToast('Bahasa dikembalikan ke Indonesia (IN).', 'success');
    }
  }, 250);
}

if (langToggleBtn) {
  langToggleBtn.addEventListener('click', () => {
    const next = currentLang === 'en' ? 'id' : 'en';
    switchLanguage(next);
  });
}

// Minimalist footer visitor counter (1 count per browser session)
async function initVisitorCounter() {
  if (!visitorCounterEl || !visitorCountEl) {
    return;
  }

  let alreadyCounted = false;
  try {
    alreadyCounted = window.sessionStorage.getItem(STORAGE_KEYS.visited) === '1';
  } catch {
    alreadyCounted = false;
  }

  const method = alreadyCounted ? 'GET' : 'POST';
  try {
    const res = await fetch('/api/visits', {
      method,
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    const total = Number(data?.total);
    if (!Number.isFinite(total) || total < 0) {
      return;
    }
    if (method === 'POST') {
      try {
        window.sessionStorage.setItem(STORAGE_KEYS.visited, '1');
      } catch {
        // Ignore restricted sessionStorage errors
      }
    }
    const formatted = new Intl.NumberFormat('id-ID').format(Math.trunc(total));
    visitorCountEl.textContent = formatted;
    visitorCounterEl.setAttribute('aria-label', `Total ${formatted} kunjungan`);
    visitorCounterEl.hidden = false;
    if (visitorSepEl) {
      visitorSepEl.hidden = false;
    }
  } catch {
    // Keep footer clean when offline or counter is unavailable
  }
}

// Initialize app
function init() {
  applyTheme(getCurrentTheme(), false);

  const initialLang = readInitialLang();
  updateLangButtonUI(initialLang);

  const savedSplit = Number.parseFloat(readStorage(STORAGE_KEYS.splitRatio, '50'));
  applySplitRatio(Number.isFinite(savedSplit) ? savedSplit : 50, false);

  const initialMode = resolveInitialMode();
  setMode(initialMode, false);

  if (window.innerWidth <= 980) {
    setTocOpen(false);
  }

  const savedContent = readStorage(STORAGE_KEYS.content);
  const savedFilename = readStorage(STORAGE_KEYS.filename);

  if (savedContent !== null) {
    mdInput.value = savedContent;
    fileNameInput.value = savedFilename || 'dokumen.md';
  } else {
    mdInput.value = SAMPLES.panduan.content;
    fileNameInput.value = SAMPLES.panduan.filename;
  }

  updateStats(mdInput.value);
  renderMarkdown(mdInput.value);

  if (initialLang === 'en') {
    ensureGoogleTranslateLoaded()
      .then((combo) => {
        combo.value = 'en';
        combo.dispatchEvent(new Event('change', { bubbles: true }));
      })
      .catch(() => {
        // Leave button state cleanly reversible if offline
      });
  }

  initVisitorCounter();
}

init();
