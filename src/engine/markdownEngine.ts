import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { escapeHtml } from '../utils/format';

export interface RenderOptions {
  enableLatex?: boolean;
  enableMermaid?: boolean;
  sanitizeHtml?: boolean;
}

export function renderMarkdownToHtml(raw: string, opts: RenderOptions = {}): string {
  const { enableLatex = true, enableMermaid = true, sanitizeHtml = true } = opts;

  // Strip YAML front matter for display (optional clean preview)
  let source = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');

  // Pre-extract block math $$...$$
  const mathBlocks: string[] = [];
  if (enableLatex) {
    source = source.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => {
      const idx = mathBlocks.length;
      try {
        mathBlocks.push(katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false }));
      } catch {
        mathBlocks.push(`<pre>${escapeHtml(expr)}</pre>`);
      }
      return `\n\nMPMATHBLOCK_${idx}_END\n\n`;
    });

    source = source.replace(/\$([^$\n]+?)\$/g, (_, expr: string) => {
      const idx = mathBlocks.length;
      try {
        mathBlocks.push(katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false }));
      } catch {
        mathBlocks.push(`<code>${escapeHtml(expr)}</code>`);
      }
      return `MPMATHINLINE_${idx}_END`;
    });
  }

  // Transform wiki links [[Target]] or [[Target|Label]]
  source = source.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, label?: string) => {
    const cleanTarget = target.trim();
    const display = (label || target).trim();
    return `<a href="#" class="mp-wikilink" data-wikilink="${escapeHtml(cleanTarget)}">${escapeHtml(display)}</a>`;
  });

  // Track task checkbox index so clicks map back to actual markdown source lines
  let taskIndex = 0;

  const markedInstance = new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      code({ text, lang }) {
        const language = (lang || '').trim().toLowerCase();
        if (language === 'mermaid' && enableMermaid) {
          const encoded = encodeURIComponent(text);
          return `<div class="mp-mermaid-box" data-mermaid="${encoded}"><div style="font-size:11px;color:#64748b;margin-bottom:4px;">Mermaid 图表</div><pre style="margin:0;background:transparent;color:#334155;font-size:11px;text-align:left;">${escapeHtml(text)}</pre></div>`;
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
        return `<pre><button type="button" class="mp-code-copy-btn" data-copy-code="${safeCode}">复制</button><code class="hljs language-${escapeHtml(language || 'text')}">${highlighted}</code></pre>`;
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

  // Restore math blocks
  if (enableLatex) {
    html = html.replace(/<p>MPMATHBLOCK_(\d+)_END<\/p>/g, (_, i) => mathBlocks[Number(i)] || '');
    html = html.replace(/MPMATHBLOCK_(\d+)_END/g, (_, i) => mathBlocks[Number(i)] || '');
    html = html.replace(/MPMATHINLINE_(\d+)_END/g, (_, i) => mathBlocks[Number(i)] || '');
  }

  if (sanitizeHtml) {
    html = DOMPurify.sanitize(html, {
      ADD_ATTR: ['data-wikilink', 'data-task-index', 'data-copy-code', 'data-mermaid', 'checked', 'type', 'target'],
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

export function buildExportHtml(docTitle: string, bodyHtml: string, themeCss: string): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(docTitle)}</title>
<style>
  body { margin: 0; padding: 32px 20px; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; background: #f8fafc; }
  .mp-md-render { max-width: 780px; margin: 0 auto; padding: 36px 40px; border-radius: 16px; box-shadow: 0 8px 32px rgba(15,23,42,.08); line-height: 1.75; }
  .mp-md-render img { max-width: 100%; border-radius: 12px; }
  .mp-md-render table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  .mp-md-render th, .mp-md-render td { padding: 10px 12px; border: 1px solid rgba(100,116,139,.25); }
  .mp-md-render pre { padding: 14px 16px; border-radius: 10px; overflow-x: auto; }
  .mp-code-copy-btn { display: none; }
  ${themeCss}
</style>
</head>
<body>
  <article class="mp-md-render">${bodyHtml}</article>
</body>
</html>`;
}
