import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { AppSettings } from '../types';
import { escapeHtml } from '../utils/format';

export interface RenderOptions {
  enableLatex?: boolean;
  enableMermaid?: boolean;
  sanitizeHtml?: boolean;
  codeLineNumbers?: boolean;
  codeWordWrap?: boolean;
}

function safeKatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: true,
      strict: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '公式语法错误';
    return `<span class="mp-math-error" title="${escapeHtml(msg)}">公式错误: ${escapeHtml(expr.trim().slice(0, 60))}</span>`;
  }
}

const SAFE_USER_HTML_TAGS = new Set([
  'a', 'b', 'i', 'u', 's', 'em', 'strong', 'small', 'mark', 'del', 'ins', 'sub', 'sup', 'kbd', 'q', 'cite',
  'abbr', 'br', 'hr', 'p', 'div', 'span', 'center', 'blockquote', 'pre', 'code', 'details', 'summary',
  'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
]);

/**
 * Escape non-whitelisted raw HTML/XML/form tags written in Markdown prose
 * (e.g. `<select>`, `<textarea>`, `<where>`, `<mapper>`, `<if>`, `<String>`),
 * so they render as readable literal text instead of becoming DOM widgets or
 * swallowing the rest of the document in preview!
 */
function renderSafeUserHtml(rawHtml: string): string {
  if (!rawHtml.includes('<')) return rawHtml;
  return rawHtml.replace(/<\/?\s*([a-zA-Z][a-zA-Z0-9:-]*)(\s[^<>]*)?\/?>/g, (full, tagName: string) => {
    if (SAFE_USER_HTML_TAGS.has(tagName.toLowerCase())) {
      return full;
    }
    return escapeHtml(full);
  });
}

export function renderMarkdownToHtml(raw: string, opts: RenderOptions = {}): string {
  const {
    enableLatex = true,
    enableMermaid = true,
    sanitizeHtml = true,
    codeLineNumbers = true,
    codeWordWrap = false,
  } = opts;

  // Strip YAML front matter for display
  let source = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');

  // Protect fenced code blocks and inline code spans before math / wiki-link transforms
  // so SQL/MyBatis expressions like `${tableName}` or `[[arr]]` inside code are never mangled.
  const protectedCode: string[] = [];
  const protect = (match: string): string => {
    const idx = protectedCode.length;
    protectedCode.push(match);
    return `MPCODEPROTECT_${idx}_END`;
  };
  source = source.replace(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g, protect);
  source = source.replace(/(`[^`\n]+`)/g, protect);

  // Pre-extract block math $$...$$ and inline math $...$
  const mathBlocks: string[] = [];
  if (enableLatex) {
    source = source.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => {
      const idx = mathBlocks.length;
      mathBlocks.push(safeKatex(expr, true));
      return `\n\nMPMATHBLOCK_${idx}_END\n\n`;
    });

    source = source.replace(/\$([^$\n]+?)\$/g, (_, expr: string) => {
      const idx = mathBlocks.length;
      mathBlocks.push(safeKatex(expr, false));
      return `MPMATHINLINE_${idx}_END`;
    });
  }

  // Transform wiki links [[Target]] or [[Target|Label]]
  source = source.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, label?: string) => {
    const cleanTarget = target.trim();
    const display = (label || target).trim();
    return `<a href="#" class="mp-wikilink" data-wikilink="${escapeHtml(cleanTarget)}">${escapeHtml(display)}</a>`;
  });

  // Restore protected code blocks and inline code spans before marked parses the full document
  source = source.replace(/MPCODEPROTECT_(\d+)_END/g, (_, i) => protectedCode[Number(i)] || '');

  let taskIndex = 0;

  const markedInstance = new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      html({ text }) {
        return renderSafeUserHtml(text);
      },
      code({ text, lang }) {
        const language = (lang || '').trim().toLowerCase();
        if (language === 'mermaid' && enableMermaid) {
          const encoded = encodeURIComponent(text);
          return `<div class="mp-mermaid-card"><div class="mp-mermaid-bar"><span>Mermaid 图表</span><div class="mp-mermaid-actions"><button type="button" class="mp-mini-action" data-mermaid-zoom="${encoded}">放大</button><button type="button" class="mp-mini-action" data-mermaid-svg="${encoded}">SVG</button><button type="button" class="mp-mini-action" data-mermaid-png="${encoded}">PNG</button></div></div><div class="mp-mermaid-box" data-mermaid="${encoded}"><pre style="margin:0;background:transparent;color:#334155;font-size:11px;text-align:left;">${escapeHtml(text)}</pre></div></div>`;
        }
        let highlighted = escapeHtml(text);
        try {
          if (language && hljs.getLanguage(language)) {
            highlighted = hljs.highlight(text, { language }).value;
          } else {
            highlighted = hljs.highlightAuto(text).value;
          }
        } catch {
          highlighted = escapeHtml(text);
        }
        const safeCode = encodeURIComponent(text);
        const lineCount = text.split('\n').length;
        const gutter = codeLineNumbers
          ? `<div class="mp-code-gutter" aria-hidden="true">${Array.from({ length: lineCount }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>`
          : '';
        const wrapClass = codeWordWrap ? 'mp-code-wrap' : '';
        return `<div class="mp-code-card" data-code-lang="${escapeHtml(language || 'text')}"><div class="mp-code-header"><span class="mp-code-lang">${escapeHtml(language || 'text')} · ${lineCount} 行</span><div class="mp-code-tools"><button type="button" class="mp-mini-action" data-code-toggle="1">折叠</button><button type="button" class="mp-mini-action" data-code-full="${safeCode}" data-code-full-lang="${escapeHtml(language || 'text')}">全屏</button><button type="button" class="mp-mini-action mp-code-copy-btn" data-copy-code="${safeCode}">复制</button></div></div><div class="mp-code-body ${wrapClass}">${gutter}<pre class="mp-code-pre"><code class="hljs language-${escapeHtml(language || 'text')}">${highlighted}</code></pre></div></div>`;
      },
      table(token) {
        const header = token.header
          .map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`)
          .join('');
        const rows = token.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`
          )
          .join('');
        return `<div class="mp-table-wrap"><table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>`;
      },
      listitem(token) {
        if (token.task) {
          const checked = token.checked ? 'checked' : '';
          const idx = taskIndex++;
          const body = this.parser.parseInline(token.tokens);
          return `<li class="task-list-item"><input type="checkbox" ${checked} data-task-index="${idx}" /><span>${body}</span></li>`;
        }
        const body = this.parser.parse(token.tokens);
        return `<li>${body}</li>`;
      },
      blockquote(token) {
        const inner = this.parser.parse(token.tokens);
        const calloutMatch = inner.match(/^<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>)?/i);
        if (calloutMatch) {
          const type = calloutMatch[1].toUpperCase();
          const colors: Record<string, { border: string; bg: string; label: string }> = {
            NOTE: { border: '#3b82f6', bg: 'rgba(59,130,246,0.09)', label: '说明' },
            TIP: { border: '#10b981', bg: 'rgba(16,185,129,0.09)', label: '提示' },
            IMPORTANT: { border: '#7c5df7', bg: 'rgba(124,93,247,0.1)', label: '重要' },
            WARNING: { border: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: '注意' },
            CAUTION: { border: '#ef4444', bg: 'rgba(239,68,68,0.1)', label: '警告' },
          };
          const c = colors[type] || colors.NOTE;
          const cleaned = inner.replace(calloutMatch[0], '<p>');
          return `<div class="mp-callout" style="border-left-color:${c.border};background:${c.bg};"><strong style="display:block;font-size:12px;margin-bottom:3px;color:${c.border};">${c.label}</strong>${cleaned}</div>`;
        }
        return `<blockquote>${inner}</blockquote>`;
      },
    },
  });

  let html = markedInstance.parse(source) as string;

  if (enableLatex) {
    html = html.replace(/<p>MPMATHBLOCK_(\d+)_END<\/p>/g, (_, i) => mathBlocks[Number(i)] || '');
    html = html.replace(/MPMATHBLOCK_(\d+)_END/g, (_, i) => mathBlocks[Number(i)] || '');
    html = html.replace(/MPMATHINLINE_(\d+)_END/g, (_, i) => mathBlocks[Number(i)] || '');
  }

  if (sanitizeHtml) {
    html = DOMPurify.sanitize(html, {
      ADD_ATTR: [
        'data-wikilink',
        'data-task-index',
        'data-copy-code',
        'data-code-toggle',
        'data-code-full',
        'data-code-full-lang',
        'data-code-lang',
        'data-mermaid',
        'data-mermaid-zoom',
        'data-mermaid-svg',
        'data-mermaid-png',
        'checked',
        'type',
        'target',
        'title',
      ],
      ADD_TAGS: ['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'sqrt', 'annotation'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });
  }

  return html;
}

export function highlightEditorMarkdown(text: string): string {
  const lines = text.split('\n');
  return lines
    .map((line) => {
      const escaped = escapeHtml(line);
      if (/^#{1,6}\s/.test(escaped)) {
        return escaped.replace(/^(#{1,6})(\s.*)/, '<span class="md-tok-hash">$1</span><span class="md-tok-h">$2</span>');
      }
      if (/^&gt;\s?/.test(escaped)) {
        return `<span class="md-tok-quote">${escaped}</span>`;
      }
      if (/^\s*[-*+]\s(\[[ xX]\]\s)?/.test(escaped)) {
        return escaped.replace(
          /^(\s*[-*+]\s(?:\[[ xX]\]\s)?)(.*)/,
          '<span class="md-tok-bullet">$1</span>$2'
        );
      }
      if (/^\s*\d+\.\s/.test(escaped)) {
        return escaped.replace(/^(\s*\d+\.\s)(.*)/, '<span class="md-tok-bullet">$1</span>$2');
      }
      return escaped
        .replace(/(\*\*[^*]+\*\*)/g, '<span class="md-tok-bold">$1</span>')
        .replace(/(`[^`]+`)/g, '<span class="md-tok-code">$1</span>')
        .replace(/(\$\$?[^$]+\$\$?)/g, '<span class="md-tok-math">$1</span>')
        .replace(/(\[\[[^\]]+\]\])/g, '<span class="md-tok-link">$1</span>');
    })
    .join('\n');
}

export function toggleTaskCheckboxInMarkdown(content: string, targetIndex: number): string {
  let idx = 0;
  return content.replace(/^(\s*[-*+]\s+\[)([ xX])(\]\s.*)$/gm, (full, pre, state, post) => {
    if (idx++ === targetIndex) {
      return `${pre}${state === ' ' ? 'x' : ' '}${post}`;
    }
    return full;
  });
}

export function extractOutline(content: string): Array<{ level: number; text: string; line: number }> {
  const out: Array<{ level: number; text: string; line: number }> = [];
  const lines = content.split('\n');
  let inCode = false;
  lines.forEach((l, i) => {
    if (l.trim().startsWith('```')) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    const m = l.match(/^(#{1,6})\s+(.+)/);
    if (m) {
      out.push({ level: m[1].length, text: m[2].trim(), line: i + 1 });
    }
  });
  return out;
}

export function buildExportHtml(
  docTitle: string,
  bodyHtml: string,
  themeCss: string,
  pdf?: AppSettings['pdfSettings'],
  rawMarkdown?: string
): string {
  const paper = pdf?.paperSize || 'A4';
  const orient = pdf?.orientation || 'portrait';
  const marginMap = { narrow: '12mm', normal: '18mm', wide: '26mm' };
  const margin = marginMap[pdf?.margin || 'normal'];
  const fontSize = pdf?.fontSize || 14;
  const outline = pdf?.showToc && rawMarkdown ? extractOutline(rawMarkdown) : [];

  const tocHtml =
    outline.length > 0
      ? `<nav class="mp-export-toc"><strong>目录</strong><ul>${outline
          .map((h) => `<li style="margin-left:${(h.level - 1) * 14}px;">${escapeHtml(h.text)}</li>`)
          .join('')}</ul></nav>`
      : '';

  const titleHtml = pdf?.showTitle !== false ? `<h1 class="mp-export-title">${escapeHtml(docTitle)}</h1>` : '';
  const headerHtml = pdf?.showHeader ? `<div class="mp-export-header">${escapeHtml(docTitle)} · Markdown Pro</div>` : '';
  const footerHtml = pdf?.showFooter
    ? `<div class="mp-export-footer">导出自 Markdown Pro${pdf?.showPageNumber ? ' · 支持系统分页页码' : ''}</div>`
    : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(docTitle)}</title>
<style>
  @page { size: ${paper} ${orient}; margin: ${margin}; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; background: #f8fafc; font-size: ${fontSize}px; }
  .mp-export-page { max-width: ${orient === 'landscape' ? '960px' : '760px'}; margin: 0 auto; padding: 28px 32px; border-radius: 14px; background: #fff; box-shadow: 0 8px 30px rgba(15,23,42,.08); }
  .mp-export-header { font-size: 11px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 18px; }
  .mp-export-footer { font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 26px; text-align: center; }
  .mp-export-title { margin: 0 0 14px; font-size: 1.9em; color: #0f172a; }
  .mp-export-toc { padding: 12px 16px; border-radius: 10px; background: #f1f5f9; margin-bottom: 20px; font-size: 0.9em; }
  .mp-export-toc ul { margin: 6px 0 0; padding-left: 16px; }
  .mp-md-render { line-height: 1.75; word-wrap: break-word; overflow-wrap: break-word; }
  .mp-md-render img { max-width: 100%; height: auto; border-radius: 10px; page-break-inside: avoid; }
  .mp-md-render table { width: 100%; border-collapse: collapse; margin: 16px 0; table-layout: fixed; word-break: break-word; }
  .mp-md-render th, .mp-md-render td { padding: 8px 10px; border: 1px solid rgba(100,116,139,.25); }
  .mp-code-header, .mp-mermaid-actions, .mp-code-gutter { display: none !important; }
  .mp-code-pre, .mp-md-render pre { padding: 12px 14px; border-radius: 10px; white-space: pre-wrap; word-break: break-word; overflow-x: hidden; page-break-inside: avoid; }
  @media print {
    body { background: #fff; padding: 0; }
    .mp-export-page { box-shadow: none; padding: 0; max-width: none; border-radius: 0; }
  }
  ${themeCss}
</style>
</head>
<body>
  <div class="mp-export-page">
    ${headerHtml}
    ${titleHtml}
    ${tocHtml}
    <article class="mp-md-render">${bodyHtml}</article>
    ${footerHtml}
  </div>
</body>
</html>`;
}
