/**
 * Shared HTML sanitization, entity decoding, readable text extraction,
 * and Markdown-to-HTML webpage formatting utilities (browser + server safe).
 */

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  times: '×',
  divide: '÷',
  plusmn: '±',
  deg: '°',
  copy: '©',
  reg: '®',
  trade: '™',
  bull: '•',
  middot: '·',
  rarr: '→',
  larr: '←',
  uarr: '↑',
  darr: '↓',
  le: '≤',
  ge: '≥',
  ne: '≠',
  approx: '≈',
  infin: '∞',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  sigma: 'σ',
  omega: 'ω',
  Delta: 'Δ',
  Omega: 'Ω',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z0-9#]+);/g, (full, name) => {
      return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, name)
        ? NAMED_HTML_ENTITIES[name]
        : full;
    });
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveRelativeUrl(rawUrl: string, baseUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return trimmed;
  if (
    trimmed.startsWith('#') ||
    /^(?:mailto|tel|sms|data|blob|javascript|vbscript):/i.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const base = new URL(baseUrl);
    if (trimmed.startsWith('//')) {
      return `${base.protocol}${trimmed}`;
    }
    return new URL(trimmed, base).toString();
  } catch {
    return trimmed;
  }
}

export function extractPageMetadata(rawHtml: string, fallbackHost: string = ''): {
  title: string;
  description?: string;
  siteName?: string;
} {
  const ogTitleMatch =
    rawHtml.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i) ||
    rawHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["'][^>]*>/i);
  const titleTagMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = rawHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);

  const rawTitle =
    (titleTagMatch && titleTagMatch[1]) ||
    (ogTitleMatch && ogTitleMatch[1]) ||
    (h1Match && h1Match[1].replace(/<[^>]+>/g, '')) ||
    fallbackHost ||
    'Webpage';

  const descMatch =
    rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i) ||
    rawHtml.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["'][^>]*>/i);
  const siteMatch =
    rawHtml.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["'][^>]*>/i);

  return {
    title: decodeHtmlEntities(rawTitle).replace(/\s+/g, ' ').trim() || fallbackHost,
    description: descMatch ? decodeHtmlEntities(descMatch[1]).replace(/\s+/g, ' ').trim() : undefined,
    siteName: siteMatch ? decodeHtmlEntities(siteMatch[1]).replace(/\s+/g, ' ').trim() : undefined,
  };
}

const HTML_TAG_NAMES_PATTERN =
  'a|abbr|address|article|aside|audio|b|bdi|bdo|blockquote|body|br|button|canvas|caption|center|cite|code|col|colgroup|data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|font|footer|form|h[1-6]|head|header|hgroup|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|menu|meta|meter|nav|noscript|object|ol|optgroup|option|output|p|param|picture|pre|progress|q|rp|rt|ruby|s|samp|script|section|select|small|source|span|strike|strong|style|sub|summary|sup|svg|path|g|rect|circle|line|polygon|polyline|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|tt|u|ul|var|video|wbr';

const BOILERPLATE_LINE_RE =
  /^(?:skip to (?:main )?content|skip navigation|main menu|toggle navigation|open menu|close menu|search|sign in|log in|sign up|create account|register|subscribe(?: now)?|newsletter|follow us|share this(?: page| article)?|cookie (?:policy|settings|preferences)|accept (?:all )?cookies|reject (?:all )?cookies|manage cookies|privacy policy|terms of (?:use|service)|back to top|jump to navigation|jump to search|table of contents|contents|advertisement|sponsored content|read more|show more|load more|view source|view history|edit source|citation needed|all rights reserved\.?)$/i;

/**
 * Cleans already-extracted text by stripping any residual/escaped HTML tags,
 * HTML comments, inline script/JSON dumps, Wikipedia bracket citations,
 * and isolated UI-chrome lines while preserving math expressions like `x < y`.
 */
export function cleanVisiblePageText(rawText: string): string {
  if (!rawText) return '';

  let cleaned = decodeHtmlEntities(String(rawText))
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(new RegExp(`<\\/?(?:${HTML_TAG_NAMES_PATTERN})(?:\\s+[^>]*)?>`, 'gi'), ' ')
    .replace(/<\s*!\s*doctype\b[^>]*>/gi, ' ')
    // Convert Wikipedia == Section == headings into clean plain text headings
    .replace(/^={2,6}\s*(.+?)\s*={2,6}$/gm, '\n$1')
    // Remove Wikipedia citation / edit markers
    .replace(/\[(?:edit|citation needed|clarification needed|verify|update|note\s+\d+|\d+)\]/gi, '')
    .replace(/\r\n/g, '\n');

  const lines = cleaned.split('\n');
  const filteredLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/[ \t\f\v]+/g, ' ').trim();
    if (!line) {
      if (filteredLines.length > 0 && filteredLines[filteredLines.length - 1] !== '') {
        filteredLines.push('');
      }
      continue;
    }
    if (BOILERPLATE_LINE_RE.test(line)) continue;
    // Skip Next.js / framework serialized hydration chunks if any leaked into text
    if (/^(?:self\.__next_f\.push|__NEXT_DATA__|window\.__NUXT__|window\.__INITIAL_STATE__)\b/.test(line)) continue;
    // Skip bare separator / pipe / symbol-only lines
    if (/^[-_=*~|•·]{2,}$/.test(line)) continue;
    filteredLines.push(line);
  }

  return filteredLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Converts Markdown (from Jina Reader or structured summaries) into clean,
 * readable plain visible text with zero Markdown or HTML formatting syntax.
 */
export function stripMarkdownToPlainText(rawMarkdown: string): string {
  if (!rawMarkdown) return '';

  let text = String(rawMarkdown)
    .replace(/^Title:.*\n/im, '')
    .replace(/^URL Source:.*\n/im, '')
    .replace(/^Published Time:.*\n/im, '')
    .replace(/^Markdown Content:\s*/im, '')
    .replace(/\r\n/g, '\n')
    // Remove fenced code block markers cleanly (keep inner code/text)
    .replace(/^```[a-zA-Z0-9_-]*\s*$/gm, '')
    // Convert Markdown images ![alt](url) -> keep descriptive alt, skip generic chrome labels
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_m, alt: string) => {
      const a = (alt || '').trim();
      if (!a || /^(?:image|img|icon|logo|avatar|banner|spacer|bullet)\b/i.test(a)) return '';
      return a;
    })
    // Convert Markdown links [label](url) -> label (drop bare link noise if label is a raw URL)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string) => {
      const cleanLabel = (label || '').trim();
      if (/^https?:\/\//i.test(cleanLabel)) return '';
      return cleanLabel;
    })
    // Remove Markdown table divider rows like | --- | :---: |
    .replace(/^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/gm, '')
    // Format table rows as clean readable columns
    .replace(/^\|(.+)\|$/gm, (_m, inner: string) =>
      inner
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean)
        .join(' — ')
    )
    // Remove heading markers (#, ##, ...)
    .replace(/^#{1,6}\s+(.+)$/gm, '\n$1')
    // Remove blockquote markers
    .replace(/^>\s?/gm, '')
    // Convert bullet dashes/asterisks cleanly
    .replace(/^[-*+]\s+/gm, '• ')
    // Strip inline bold/italic/strikethrough/code markers carefully
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/~~([^~\n]+)~~/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1$2');

  return cleanVisiblePageText(text);
}

function stripNonVisibleHtmlBlocks(htmlSlice: string): string {
  let s = htmlSlice
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');

  const removeTags = [
    'script',
    'style',
    'noscript',
    'svg',
    'canvas',
    'template',
    'iframe',
    'object',
    'embed',
    'video',
    'audio',
    'header',
    'footer',
    'nav',
    'aside',
    'form',
    'dialog',
    'button',
    'select',
    'optgroup',
    'option',
    'datalist',
    'textarea',
  ];

  // Run two passes for nested non-visible elements
  for (let pass = 0; pass < 2; pass++) {
    for (const tag of removeTags) {
      s = s.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi'), ' ');
    }
  }

  return s
    // Strip hidden semantic leaf elements & Wikipedia non-article boxes
    .replace(/<(span|p|a|li|label|small)\b[^>]*(?:\bhidden\b|aria-hidden\s*=\s*["']true["']|display\s*:\s*none|visibility\s*:\s*hidden)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<table\b[^>]*class=["'][^"']*(?:metadata|navbox|vertical-navbox|sistersitebox|ambox|tmbox|ombox|mbox-small)[^"']*["'][^>]*>[\s\S]*?<\/table>/gi, ' ')
    .replace(/<ol\b[^>]*class=["'][^"']*references[^"']*["'][^>]*>[\s\S]*?<\/ol>/gi, ' ')
    .replace(/<span\b[^>]*class=["'][^"']*(?:mw-editsection|mw-jump-link|magnify)[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<sup\b[^>]*class=["'][^"']*reference[^"']*["'][^>]*>[\s\S]*?<\/sup>/gi, '');
}

function htmlSliceToPlainText(htmlSlice: string): string {
  const withoutChrome = stripNonVisibleHtmlBlocks(htmlSlice)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr\b[^>]*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|section|article|main|h1|h2|h3|h4|h5|h6|li|tr|blockquote|pre|figcaption|dt|dd|ul|ol)>/gi, '\n')
    .replace(/<(td|th)\b[^>]*>/gi, ' — ')
    .replace(/<[^>]*>?/gm, ' ');

  return cleanVisiblePageText(withoutChrome);
}

export function extractReadableTextFromHtml(
  rawHtml: string,
  fallbackHost: string = ''
): { title: string; text: string; description?: string; siteName?: string } {
  const html = String(rawHtml || '');
  const meta = extractPageMetadata(html, fallbackHost);

  // Prefer the primary <main> or longest <article> content region when substantial
  let scopedHtml = html;
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch && mainMatch[1]) {
    const mainCandidate = htmlSliceToPlainText(mainMatch[1]);
    if (mainCandidate.length >= 220) {
      return {
        title: meta.title,
        text: mainCandidate.slice(0, 48000),
        description: meta.description,
        siteName: meta.siteName,
      };
    }
  }

  const articleMatches = Array.from(html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi));
  if (articleMatches.length > 0) {
    // Combine substantial articles or pick the primary longest article
    const longestArticle = articleMatches.reduce((best, cur) =>
      cur[1].length > best[1].length ? cur : best
    );
    if (longestArticle?.[1]) {
      const articleText = htmlSliceToPlainText(longestArticle[1]);
      if (articleText.length >= 260) {
        return {
          title: meta.title,
          text: articleText.slice(0, 48000),
          description: meta.description,
          siteName: meta.siteName,
        };
      }
    }
  }

  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch && bodyMatch[1]) {
    scopedHtml = bodyMatch[1];
  }

  const cleanText = htmlSliceToPlainText(scopedHtml);

  return {
    title: meta.title,
    text: cleanText.slice(0, 48000),
    description: meta.description,
    siteName: meta.siteName,
  };
}

const WIKIPEDIA_BASE_CSS = `
:root { color-scheme: light; }
html, body {
  margin: 0;
  padding: 0;
  background: #ffffff;
  color: #1e293b;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 15px;
  line-height: 1.65;
}
body {
  max-width: 980px;
  margin: 0 auto;
  padding: 24px 28px 48px;
}
h1, h2, h3, h4 {
  color: #0f172a;
  font-weight: 700;
  line-height: 1.3;
  margin-top: 1.4em;
  margin-bottom: 0.5em;
}
h1 { font-size: 1.85rem; margin-top: 0; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.45rem; }
h2 { font-size: 1.35rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3rem; }
h3 { font-size: 1.1rem; }
a { color: #047857; text-decoration: none; }
a:hover { text-decoration: underline; }
img { max-width: 100%; height: auto; border-radius: 4px; }
figure, .thumb {
  margin: 12px 0;
  padding: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 6px;
  max-width: 100%;
}
figcaption, .thumbcaption {
  font-size: 12.5px;
  color: #475569;
  margin-top: 6px;
  line-height: 1.45;
}
table {
  border-collapse: collapse;
  max-width: 100%;
  margin: 14px 0;
  font-size: 13.5px;
  display: block;
  overflow-x: auto;
}
th, td {
  border: 1px solid #cbd5e1;
  padding: 6px 10px;
  text-align: left;
  vertical-align: top;
}
th { background: #f1f5f9; font-weight: 600; color: #0f172a; }
table.infobox {
  float: right;
  margin: 0 0 16px 20px;
  max-width: 320px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  font-size: 12.5px;
}
@media (max-width: 680px) {
  body { padding: 16px 14px 36px; }
  table.infobox { float: none; margin: 12px 0; max-width: 100%; }
}
blockquote {
  margin: 12px 0;
  padding: 10px 16px;
  border-left: 3px solid #10b981;
  background: #f8fafc;
  color: #334155;
}
pre, code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  background: #f1f5f9;
  border-radius: 4px;
  font-size: 0.9em;
}
pre { padding: 12px; overflow-x: auto; }
code { padding: 2px 5px; }
.mw-editsection, .noprint, .navbox, .sistersitebox { display: none !important; }
`;

const GENERAL_PAGE_BASE_CSS = `
:where(html, body) {
  background-color: #ffffff;
  color: #0f172a;
}
:where(img, video, svg) {
  max-width: 100%;
  height: auto;
}
:where(pre) {
  overflow-x: auto;
}
`;

/**
 * Sanitizes a scraped full HTML page/fragment into a self-contained HTML5 document
 * safe to render inside a sandboxed `<iframe srcDoc={...} />`, with resolved relative URLs,
 * upgraded lazy images, and stripped scripts/event handlers.
 */
export function sanitizeFullWebpageHtml(
  rawHtml: string,
  baseUrl: string,
  options?: { title?: string; isWikipedia?: boolean; maxChars?: number }
): string {
  const maxChars = options?.maxChars ?? 460000;
  let html = String(rawHtml || '');

  // Strip dangerous/frame-breaking tags
  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(?:refresh|content-security-policy|x-frame-options)["']?[^>]*>/gi, '');

  // Unwrap noscript blocks that hold real images/markup; discard JS-warning noscripts
  html = html.replace(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi, (_m, inner: string) => {
    if (/<img\b|<picture\b|<figure\b/i.test(inner)) {
      return inner;
    }
    return '';
  });

  // Remove inline on* handlers
  html = html.replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Neutralize javascript:/vbscript: URIs
  html = html.replace(
    /\b(href|src|action|formaction|poster)\s*=\s*(["'])\s*(?:javascript|vbscript):[\s\S]*?\2/gi,
    '$1="#"'
  );

  // Promote lazy image attributes (data-src / data-lazy-src / data-original) when src is missing or a tiny spacer
  html = html.replace(/<img\b([^>]*)>/gi, (full, attrs: string) => {
    const lazyMatch = attrs.match(
      /\b(?:data-src|data-lazy-src|data-original|data-actualsrc|data-hi-res-src)\s*=\s*(["'])([^"']+)\1/i
    );
    if (!lazyMatch) return full;
    const lazyVal = lazyMatch[2].trim();
    if (!lazyVal || lazyVal.startsWith('javascript:')) return full;

    const srcMatch = attrs.match(/\bsrc\s*=\s*(["'])([^"']*)\1/i);
    if (!srcMatch) {
      return `<img src="${escapeHtml(lazyVal)}"${attrs}>`;
    }
    const curSrc = srcMatch[2].trim();
    if (!curSrc || curSrc.startsWith('data:image/gif') || curSrc.includes('spacer') || curSrc.includes('blank.')) {
      return `<img${attrs.replace(/\bsrc\s*=\s*(["'])[^"']*\1/i, `src="${escapeHtml(lazyVal)}"`)}>`;
    }
    return full;
  });

  // Resolve relative src / href / poster attributes against baseUrl
  html = html.replace(
    /\b(src|href|poster)\s*=\s*(["'])([^"']*)\2/gi,
    (_full, attr: string, quote: string, val: string) => {
      const resolved = resolveRelativeUrl(val, baseUrl);
      return `${attr}=${quote}${resolved}${quote}`;
    }
  );

  // Resolve srcset attributes
  html = html.replace(
    /\bsrcset\s*=\s*(["'])([^"']+)\1/gi,
    (_full, quote: string, list: string) => {
      const rewritten = list
        .split(',')
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (!parts[0]) return entry;
          parts[0] = resolveRelativeUrl(parts[0], baseUrl);
          return parts.join(' ');
        })
        .join(', ');
      return `srcset=${quote}${rewritten}${quote}`;
    }
  );

  const safeBase = escapeHtml(baseUrl);
  const safeTitle = escapeHtml(options?.title || 'Scraped Webpage');
  const injectedHeadBits = `
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<base href="${safeBase}" target="_blank" />
<style>${options?.isWikipedia ? WIKIPEDIA_BASE_CSS : GENERAL_PAGE_BASE_CSS}</style>
`;

  if (options?.isWikipedia) {
    // Strip existing Wikipedia Parsoid <link>/<head> wrapper so our clean article CSS applies predictably
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const bodyContent = bodyMatch ? bodyMatch[1] : html;
    const headerHtml = options?.title ? `<h1>${escapeHtml(options.title)}</h1>` : '';
    const wrapped = `<!doctype html>
<html lang="en">
<head>
<title>${safeTitle}</title>
${injectedHeadBits}
</head>
<body>
${headerHtml}
${bodyContent}
</body>
</html>`;
    return wrapped.slice(0, maxChars);
  }

  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b([^>]*)>/i, `<head$1>${injectedHeadBits}`);
  } else if (/<html\b[^>]*>/i.test(html)) {
    html = html.replace(/<html\b([^>]*)>/i, `<html$1><head><title>${safeTitle}</title>${injectedHeadBits}</head>`);
  } else {
    html = `<!doctype html><html><head><title>${safeTitle}</title>${injectedHeadBits}</head><body>${html}</body></html>`;
  }

  return html.slice(0, maxChars);
}

/**
 * Converts rich Markdown (from Jina Reader or structured study extract) into a clean,
 * complete HTML webpage for the visual webpage viewer.
 */
export function markdownToStyledHtml(
  rawMarkdown: string,
  meta: { title: string; url: string; subtitle?: string }
): string {
  const cleanedMd = String(rawMarkdown || '')
    .replace(/^Title:.*\n/im, '')
    .replace(/^URL Source:.*\n/im, '')
    .replace(/^Published Time:.*\n/im, '')
    .replace(/^Markdown Content:\s*/im, '')
    .trim();

  const lines = cleanedMd.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let tableRows: string[][] = [];

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    out.push('<table>');
    tableRows.forEach((cells, idx) => {
      const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c.trim()));
      if (isSeparator) return;
      const tag = idx === 0 ? 'th' : 'td';
      out.push('<tr>');
      cells.forEach((c) => {
        out.push(`<${tag}>${renderInline(c.trim())}</${tag}>`);
      });
      out.push('</tr>');
    });
    out.push('</table>');
    tableRows = [];
  };

  const renderInline = (text: string): string => {
    let s = escapeHtml(text);
    // Images ![alt](url)
    s = s.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_m, alt, src) => {
      return `<figure><img src="${src}" alt="${alt}" loading="lazy" />${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>`;
    });
    // Links [label](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, href) => {
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
    // Inline code
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
    return s;
  };

  for (const rawLine of lines) {
    const line = rawLine;

    if (/^```/.test(line.trim())) {
      closeList();
      flushTable();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (/^\|.*\|$/.test(line.trim())) {
      closeList();
      const cells = line.trim().slice(1, -1).split('|');
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    if (/^([-*_]){3,}$/.test(trimmed)) {
      closeList();
      out.push('<hr />');
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      out.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      closeList();
      out.push(`<blockquote>${renderInline(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        out.push('<ul>');
      }
      out.push(`<li>${renderInline(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        out.push('<ol>');
      }
      out.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInline(trimmed)}</p>`);
  }

  if (inCode && codeLines.length > 0) {
    out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  closeList();
  flushTable();

  const safeTitle = escapeHtml(meta.title || 'Scraped Webpage');
  const safeUrl = escapeHtml(meta.url || '');
  const safeSub = meta.subtitle ? `<p class="source-subtitle">${escapeHtml(meta.subtitle)}</p>` : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<style>
${WIKIPEDIA_BASE_CSS}
.source-banner {
  border-bottom: 2px solid #10b981;
  padding-bottom: 14px;
  margin-bottom: 20px;
}
.source-url {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #047857;
  word-break: break-all;
}
.source-subtitle {
  font-size: 13px;
  color: #64748b;
  margin: 4px 0 0;
}
hr { border: none; border-top: 1px solid #e2e8f0; margin: 20px 0; }
</style>
</head>
<body>
<div class="source-banner">
  <div class="source-url">${safeUrl}</div>
  <h1 style="border-bottom:none;padding-bottom:0;margin-top:6px;">${safeTitle}</h1>
  ${safeSub}
</div>
${out.join('\n')}
</body>
</html>`;
}
