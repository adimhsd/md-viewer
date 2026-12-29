const ALLOWED_ELEMENTS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'strong', 'b', 'em', 'i', 'del', 's',
  'code', 'pre', 'blockquote',
  'ul', 'ol', 'li',
  'a', 'img',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'input',
  'details', 'summary',
  'span', 'div',
  'sup', 'sub', 'kbd', 'mark',
  'dl', 'dt', 'dd',
  'figure', 'figcaption'
];

const ALLOWED_ATTRIBUTES = [
  'href', 'src', 'alt', 'title',
  'id', 'class',
  'type', 'checked', 'disabled',
  'tabindex', 'target', 'rel',
  'colspan', 'rowspan', 'align', 'start', 'open'
];

let domPurifyPromise;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

/**
 * Safely sanitize and insert untrusted Markdown-rendered HTML into an element.
 * Uses the native Sanitizer API (`Element.setHTML`) when available and falls back
 * to lazy-loaded DOMPurify with strictly matching allowlist semantics.
 */
export async function safeSetHTML(el, html) {
  if ('setHTML' in Element.prototype) {
    el.setHTML(html, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRIBUTES
      }
    });
    return;
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false
  });
}
