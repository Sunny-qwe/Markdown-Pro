import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { marked, Token, Tokens } from 'marked';
import { AppSettings } from '../types';

const FONT_BODY = { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: 'PingFang SC', cs: 'PingFang SC' };
const FONT_MONO = { ascii: 'Menlo', hAnsi: 'Menlo', eastAsia: 'PingFang SC', cs: 'PingFang SC' };

const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

/**
 * Strip XML 1.0 illegal control characters so Microsoft Word / WPS / Pages
 * never report a corrupted document.
 */
function sanitizeXmlText(str: string): string {
  // eslint-disable-next-line no-control-regex
  return (str || '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '');
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url.trim());
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

interface ImagePayload {
  data: Uint8Array;
  type: 'png' | 'jpg' | 'gif';
  width: number;
  height: number;
}

function detectImageType(mimeOrExt: string): 'png' | 'jpg' | 'gif' | null {
  const s = mimeOrExt.toLowerCase();
  if (s.includes('png')) return 'png';
  if (s.includes('jpeg') || s.includes('jpg')) return 'jpg';
  if (s.includes('gif')) return 'gif';
  return null;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function measureImageDimensions(src: string): Promise<{ width: number; height: number }> {
  if (typeof Image === 'undefined') {
    return Promise.resolve({ width: 520, height: 320 });
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const naturalW = img.naturalWidth || 520;
      const naturalH = img.naturalHeight || 320;
      const maxW = 520;
      const scale = naturalW > maxW ? maxW / naturalW : 1;
      resolve({
        width: Math.max(40, Math.round(naturalW * scale)),
        height: Math.max(30, Math.round(naturalH * scale)),
      });
    };
    img.onerror = () => resolve({ width: 500, height: 300 });
    img.src = src;
  });
}

async function resolveImageForDocx(rawUrl: string): Promise<ImagePayload | null> {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  try {
    // 1. Inline data URL
    if (url.startsWith('data:image/')) {
      const m = url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!m) return null;
      const type = detectImageType(m[1]);
      if (!type) return null;
      const data = base64ToUint8Array(m[2]);
      if (data.byteLength === 0 || data.byteLength > 8 * 1024 * 1024) return null;
      const dims = await measureImageDimensions(url);
      return { data, type, width: dims.width, height: dims.height };
    }

    // 2. Local bundled relative image (e.g. ./images/alpine-lake.jpg)
    if (typeof fetch !== 'undefined' && (url.startsWith('./') || url.startsWith('/'))) {
      const res = await fetch(url);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      const type = detectImageType(contentType) || detectImageType(url);
      if (!type) return null;
      const blob = await res.blob();
      if (blob.size === 0 || blob.size > 8 * 1024 * 1024) return null;
      const buffer = await blob.arrayBuffer();
      const objUrl = URL.createObjectURL(blob);
      try {
        const dims = await measureImageDimensions(objUrl);
        return { data: new Uint8Array(buffer), type, width: dims.width, height: dims.height };
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }

    // Skip remote http(s) URLs in offline mode to avoid CORS failures / slow hangs
    return null;
  } catch {
    return null;
  }
}

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  color?: string;
}

type ParagraphChild = TextRun | ExternalHyperlink | ImageRun;

function buildWikiSegments(text: string, style: InlineStyle): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  const clean = sanitizeXmlText(decodeHtmlEntities(text));
  if (!clean) return out;

  // Split [[wikilinks]] and inline $math$ cleanly
  const re = /(\[\[[^\]]+\]\]|\$[^$\n]+\$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean)) !== null) {
    if (m.index > last) {
      out.push(
        new TextRun({
          text: clean.slice(last, m.index),
          font: FONT_BODY,
          bold: style.bold,
          italics: style.italics,
          strike: style.strike,
          color: style.color || '24293D',
        })
      );
    }
    const token = m[0];
    if (token.startsWith('[[')) {
      const label = token.slice(2, -2).split('|').pop()?.trim() || token;
      out.push(
        new TextRun({
          text: label,
          font: FONT_BODY,
          bold: true,
          color: '6C5CE7',
        })
      );
    } else {
      // Inline math fallback displayed cleanly in teal monospace
      out.push(
        new TextRun({
          text: token.slice(1, -1).trim(),
          font: FONT_MONO,
          italics: true,
          color: '0F766E',
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'ECFEFF' },
        })
      );
    }
    last = m.index + token.length;
  }
  if (last < clean.length) {
    out.push(
      new TextRun({
        text: clean.slice(last),
        font: FONT_BODY,
        bold: style.bold,
        italics: style.italics,
        strike: style.strike,
        color: style.color || '24293D',
      })
    );
  }
  return out;
}

async function renderInlineTokens(tokens: Token[] | undefined, style: InlineStyle = {}): Promise<ParagraphChild[]> {
  if (!tokens || tokens.length === 0) return [];
  const children: ParagraphChild[] = [];

  for (const tok of tokens) {
    switch (tok.type) {
      case 'text': {
        const t = tok as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          children.push(...(await renderInlineTokens(t.tokens, style)));
        } else {
          children.push(...buildWikiSegments(t.text, style));
        }
        break;
      }
      case 'escape': {
        const t = tok as Tokens.Escape;
        children.push(...buildWikiSegments(t.text, style));
        break;
      }
      case 'strong': {
        const t = tok as Tokens.Strong;
        children.push(...(await renderInlineTokens(t.tokens, { ...style, bold: true })));
        break;
      }
      case 'em': {
        const t = tok as Tokens.Em;
        children.push(...(await renderInlineTokens(t.tokens, { ...style, italics: true })));
        break;
      }
      case 'del': {
        const t = tok as Tokens.Del;
        children.push(...(await renderInlineTokens(t.tokens, { ...style, strike: true })));
        break;
      }
      case 'codespan': {
        const t = tok as Tokens.Codespan;
        children.push(
          new TextRun({
            text: sanitizeXmlText(decodeHtmlEntities(t.text)),
            font: FONT_MONO,
            color: '3F5EF5',
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EEF2FF' },
          })
        );
        break;
      }
      case 'br': {
        children.push(new TextRun({ break: 1 }));
        break;
      }
      case 'link': {
        const t = tok as Tokens.Link;
        const inner = await renderInlineTokens(t.tokens, { ...style, color: '2563EB' });
        if (isSafeHttpUrl(t.href)) {
          children.push(
            new ExternalHyperlink({
              link: t.href.trim(),
              children: [
                new TextRun({
                  text: sanitizeXmlText(decodeHtmlEntities(t.text || t.href)),
                  font: FONT_BODY,
                  bold: style.bold,
                  italics: style.italics,
                  color: '2563EB',
                  underline: {},
                }),
              ],
            })
          );
        } else {
          children.push(...inner);
        }
        break;
      }
      case 'image': {
        const t = tok as Tokens.Image;
        const img = await resolveImageForDocx(t.href);
        if (img) {
          children.push(
            new ImageRun({
              type: img.type,
              data: img.data,
              transformation: { width: img.width, height: img.height },
            })
          );
        } else {
          children.push(
            new TextRun({
              text: `[图片: ${sanitizeXmlText(t.text || t.href)}]`,
              font: FONT_BODY,
              italics: true,
              color: '64748B',
            })
          );
        }
        break;
      }
      default: {
        const raw = 'text' in tok && typeof tok.text === 'string' ? tok.text : '';
        if (raw) {
          children.push(...buildWikiSegments(raw, style));
        }
      }
    }
  }
  return children;
}

function makeCodeBlockParagraphs(code: string, lang: string): Paragraph[] {
  const safeCode = sanitizeXmlText(code).replace(/\r\n/g, '\n');
  const lines = safeCode.split('\n');
  const isSpecial = lang === 'mermaid' || lang === 'latex' || lang === 'math';
  const label = lang ? (isSpecial ? `${lang.toUpperCase()}（源码）` : lang) : 'text';
  const paras: Paragraph[] = [
    new Paragraph({
      spacing: { before: 120, after: 40 },
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'E2E8F0' },
      border: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      },
      children: [
        new TextRun({
          text: `  ${sanitizeXmlText(label)}`,
          font: FONT_MONO,
          size: 16,
          bold: true,
          color: '475569',
        }),
      ],
    }),
  ];

  lines.forEach((line, idx) => {
    const isLast = idx === lines.length - 1;
    paras.push(
      new Paragraph({
        spacing: { before: 0, after: isLast ? 140 : 0, line: 270 },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC' },
        border: {
          left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          bottom: isLast ? { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } : undefined,
        },
        children: [
          new TextRun({
            text: `  ${line || ' '}`,
            font: FONT_MONO,
            size: 18,
            color: '1E293B',
          }),
        ],
      })
    );
  });

  return paras;
}

async function renderBlockTokens(tokens: Token[], listDepth = 0): Promise<Array<Paragraph | Table>> {
  const out: Array<Paragraph | Table> = [];

  for (const tok of tokens) {
    switch (tok.type) {
      case 'space':
        break;

      case 'heading': {
        const h = tok as Tokens.Heading;
        const level = Math.min(6, Math.max(1, h.depth));
        const runs = await renderInlineTokens(h.tokens, { bold: true, color: '14182B' });
        out.push(
          new Paragraph({
            heading: HEADING_MAP[level],
            spacing: { before: level === 1 ? 240 : 180, after: 90 },
            children: runs.length > 0 ? runs : [new TextRun({ text: sanitizeXmlText(h.text), font: FONT_BODY, bold: true })],
          })
        );
        break;
      }

      case 'paragraph': {
        const p = tok as Tokens.Paragraph;
        const runs = await renderInlineTokens(p.tokens);
        out.push(
          new Paragraph({
            spacing: { before: 40, after: 100, line: 340 },
            children: runs.length > 0 ? runs : [new TextRun({ text: '' })],
          })
        );
        break;
      }

      case 'blockquote': {
        const bq = tok as Tokens.Blockquote;
        const subParas = bq.tokens.filter((t) => t.type !== 'space');
        if (subParas.length === 0) break;
        for (const sub of subParas) {
          if (sub.type === 'paragraph') {
            const p = sub as Tokens.Paragraph;
            const runs = await renderInlineTokens(p.tokens, { italics: true, color: '334155' });
            out.push(
              new Paragraph({
                indent: { left: 320 },
                spacing: { before: 50, after: 60, line: 320 },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5FD' },
                border: { left: { style: BorderStyle.SINGLE, size: 18, color: '5B7CFA', space: 10 } },
                children: runs.length > 0 ? runs : [new TextRun({ text: '' })],
              })
            );
          } else {
            out.push(...(await renderBlockTokens([sub], listDepth)));
          }
        }
        break;
      }

      case 'code': {
        const c = tok as Tokens.Code;
        out.push(...makeCodeBlockParagraphs(c.text, (c.lang || '').trim().toLowerCase()));
        break;
      }

      case 'hr': {
        out.push(
          new Paragraph({
            spacing: { before: 120, after: 120 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 } },
            children: [new TextRun({ text: '' })],
          })
        );
        break;
      }

      case 'list': {
        const list = tok as Tokens.List;
        let idx = typeof list.start === 'number' ? list.start : 1;
        for (const item of list.items) {
          const marker = item.task
            ? item.checked
              ? '☑ '
              : '☐ '
            : list.ordered
              ? `${idx++}. `
              : '• ';
          // Extract inline tokens safely (marked v15 may include a leading checkbox token on task items)
          const nonSpace = item.tokens.filter((t) => t.type !== 'space' && t.type !== 'checkbox');
          const firstTok = nonSpace[0];
          const inlineRuns =
            firstTok && (firstTok.type === 'text' || firstTok.type === 'paragraph') && 'tokens' in firstTok && Array.isArray(firstTok.tokens)
              ? await renderInlineTokens(firstTok.tokens)
              : firstTok && 'text' in firstTok && typeof firstTok.text === 'string'
                ? buildWikiSegments(firstTok.text.split('\n')[0] || '', {})
                : [new TextRun({ text: sanitizeXmlText((item.text || '').split('\n')[0]), font: FONT_BODY })];

          out.push(
            new Paragraph({
              indent: { left: 320 + listDepth * 260, hanging: 180 },
              spacing: { before: 20, after: 50, line: 320 },
              children: [
                new TextRun({
                  text: marker,
                  font: FONT_BODY,
                  bold: true,
                  color: item.task && item.checked ? '22C55E' : '5B7CFA',
                }),
                ...inlineRuns,
              ],
            })
          );

          // Recurse into nested sub-lists or extra blocks
          const rest = nonSpace.slice(1);
          if (rest.length > 0) {
            out.push(...(await renderBlockTokens(rest, listDepth + 1)));
          }
        }
        break;
      }

      case 'table': {
        const tbl = tok as Tokens.Table;
        const colCount = Math.max(1, tbl.header.length);
        const colPct = Math.floor(100 / colCount);

        const headerCells = await Promise.all(
          tbl.header.map(async (cell) => {
            const runs = await renderInlineTokens(cell.tokens, { bold: true, color: '1E293B' });
            return new TableCell({
              width: { size: colPct, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EEF2FF' },
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: runs.length > 0 ? runs : [new TextRun({ text: '' })],
                }),
              ],
            });
          })
        );

        const dataRows: TableRow[] = [];
        for (const row of tbl.rows) {
          const cells = await Promise.all(
            Array.from({ length: colCount }, async (_, cIdx) => {
              const cell = row[cIdx];
              const runs = cell ? await renderInlineTokens(cell.tokens) : [];
              return new TableCell({
                width: { size: colPct, type: WidthType.PERCENTAGE },
                margins: { top: 70, bottom: 70, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: runs.length > 0 ? runs : [new TextRun({ text: '' })],
                  }),
                ],
              });
            })
          );
          dataRows.push(new TableRow({ children: cells }));
        }

        out.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
              insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
            },
            rows: [new TableRow({ tableHeader: true, children: headerCells }), ...dataRows],
          })
        );
        out.push(new Paragraph({ spacing: { before: 40, after: 80 }, children: [new TextRun({ text: '' })] }));
        break;
      }

      case 'html': {
        // Safely strip raw HTML tags rather than emitting broken XML
        const stripped = sanitizeXmlText((tok as Tokens.HTML).text.replace(/<[^>]+>/g, '').trim());
        if (stripped) {
          out.push(
            new Paragraph({
              spacing: { before: 40, after: 80 },
              children: [new TextRun({ text: stripped, font: FONT_BODY, color: '475569' })],
            })
          );
        }
        break;
      }

      default:
        break;
    }
  }

  return out;
}

/**
 * Convert a Markdown document into a real, standards-compliant OOXML (.docx) Blob
 * that opens cleanly in Microsoft Word, WPS Office, Apple Pages, and Google Docs.
 */
export async function buildDocxBlob(
  docTitle: string,
  markdown: string,
  pdfSettings?: AppSettings['pdfSettings']
): Promise<{ blob: Blob; hasSpecialFallback: boolean }> {
  const safeTitle = sanitizeXmlText(docTitle || '未命名文档');
  // Strip YAML Front Matter
  const bodyMd = (markdown || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  const hasSpecialFallback = /```mermaid/i.test(bodyMd) || /\$\$[\s\S]+?\$\$/.test(bodyMd);

  // Convert display math blocks $$...$$ into clean fenced code blocks so they never look mangled
  const normalized = bodyMd.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => {
    return `\n\n\`\`\`latex\n${expr.trim()}\n\`\`\`\n\n`;
  });

  const tokens = marked.lexer(normalized, { gfm: true, breaks: true });
  const bodyChildren: Array<Paragraph | Table> = [];

  if (pdfSettings?.showTitle !== false) {
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        spacing: { before: 0, after: 180 },
        children: [
          new TextRun({
            text: safeTitle,
            font: FONT_BODY,
            bold: true,
            size: 44,
            color: '14182B',
          }),
        ],
      })
    );
  }

  const parsedBlocks = await renderBlockTokens(tokens);
  bodyChildren.push(...parsedBlocks);

  if (bodyChildren.length === 0) {
    bodyChildren.push(new Paragraph({ children: [new TextRun({ text: '' })] }));
  }

  // Page size in twips (1 inch = 1440 twips)
  const paper = pdfSettings?.paperSize || 'A4';
  const landscape = pdfSettings?.orientation === 'landscape';
  const dims =
    paper === 'Letter'
      ? { width: 12240, height: 15840 }
      : paper === 'A5'
        ? { width: 8391, height: 11906 }
        : { width: 11906, height: 16838 }; // A4

  const marginTwip = pdfSettings?.margin === 'narrow' ? 720 : pdfSettings?.margin === 'wide' ? 1440 : 1080;

  const doc = new Document({
    creator: 'Markdown Pro',
    title: safeTitle,
    description: 'Exported from Markdown Pro (OOXML compliant)',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: dims.width,
              height: dims.height,
              orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
              right: marginTwip,
            },
          },
        },
        headers: pdfSettings?.showHeader
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: `${safeTitle} · Markdown Pro`,
                        font: FONT_BODY,
                        size: 16,
                        color: '94A3B8',
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        footers: pdfSettings?.showFooter
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({ text: '第 ', font: FONT_BODY, size: 16, color: '94A3B8' }),
                      new TextRun({ children: [PageNumber.CURRENT], font: FONT_BODY, size: 16, color: '94A3B8' }),
                      new TextRun({ text: ' / ', font: FONT_BODY, size: 16, color: '94A3B8' }),
                      new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_BODY, size: 16, color: '94A3B8' }),
                      new TextRun({ text: ' 页', font: FONT_BODY, size: 16, color: '94A3B8' }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children: bodyChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return { blob, hasSpecialFallback };
}
