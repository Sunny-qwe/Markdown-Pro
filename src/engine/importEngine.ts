import JSZip from 'jszip';
import { AttachmentItem, DocumentItem, FolderItem, MarkdownTheme } from '../types';
import { analyzeAndConvertTyporaCss } from './typoraEngine';
import { countWords, uid } from '../utils/format';

export const MAX_ZIP_FILES = 500;
export const MAX_ZIP_TOTAL_BYTES = 80 * 1024 * 1024; // 80 MB

export type ImportItemKind = 'markdown' | 'text' | 'html' | 'docx' | 'rtf' | 'pdf' | 'image' | 'theme' | 'unsupported';

export interface StagedImportItem {
  id: string;
  originalPath: string;
  filename: string;
  folderPath: string; // e.g. "学习资料/Markdown"
  ext: string;
  kind: ImportItemKind;
  sizeBytes: number;
  isDuplicate: boolean;
  warning?: string;
  convertedContent?: string;
  imageDataUrl?: string;
  theme?: MarkdownTheme;
  error?: string;
}

export interface StagedImportPlan {
  source: 'files' | 'zip';
  items: StagedImportItem[];
  folders: string[];
  totalCount: number;
  markdownCount: number;
  imageCount: number;
  themeCount: number;
  attachmentCount: number;
  unsupportedCount: number;
  duplicateCount: number;
  estimatedBytes: number;
  securityWarnings: string[];
}

/**
 * Decode text bytes cleanly: strips UTF-8 BOM, prefers strict UTF-8,
 * and falls back to GB18030 for legacy Windows GBK Chinese .md / .txt files.
 */
export function decodeTextSmart(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const sliced =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
      ? bytes.subarray(3)
      : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(sliced);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(sliced);
    } catch {
      return new TextDecoder('utf-8').decode(sliced);
    }
  }
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

/**
 * Prevent Zip Slip / path traversal attacks.
 */
export function isSafeRelativePath(path: string): boolean {
  if (!path) return false;
  if (path.startsWith('/') || path.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(path)) return false;
  if (path.includes('\0')) return false;
  const parts = path.replace(/\\/g, '/').split('/');
  return !parts.some((p) => p === '..');
}

function classifyExt(ext: string): ImportItemKind {
  if (['md', 'markdown', 'mdown', 'mkd'].includes(ext)) return 'markdown';
  if (ext === 'txt') return 'text';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'docx') return 'docx';
  if (ext === 'rtf') return 'rtf';
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return 'image';
  if (['css', 'toml', 'typora-theme'].includes(ext)) return 'theme';
  return 'unsupported';
}

/**
 * Clean HTML string into structured Markdown via DOMParser.
 */
export function htmlToMarkdown(html: string): string {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, noscript, iframe, svg').forEach((el) => el.remove());

    const convert = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.textContent || '').replace(/\s+/g, ' ');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      const inner = () => Array.from(el.childNodes).map(convert).join('');

      switch (tag) {
        case 'h1': return `\n\n# ${inner().trim()}\n\n`;
        case 'h2': return `\n\n## ${inner().trim()}\n\n`;
        case 'h3': return `\n\n### ${inner().trim()}\n\n`;
        case 'h4': return `\n\n#### ${inner().trim()}\n\n`;
        case 'h5': return `\n\n##### ${inner().trim()}\n\n`;
        case 'h6': return `\n\n###### ${inner().trim()}\n\n`;
        case 'p':
        case 'div':
        case 'section':
        case 'article': {
          const t = inner().trim();
          return t ? `\n\n${t}\n\n` : '';
        }
        case 'br': return '\n';
        case 'hr': return '\n\n---\n\n';
        case 'strong':
        case 'b': return `**${inner().trim()}**`;
        case 'em':
        case 'i': return `*${inner().trim()}*`;
        case 'del':
        case 's': return `~~${inner().trim()}~~`;
        case 'code':
          if (el.parentElement?.tagName.toLowerCase() === 'pre') return el.textContent || '';
          return `\`${el.textContent || ''}\``;
        case 'pre': return `\n\n\`\`\`\n${(el.textContent || '').trim()}\n\`\`\`\n\n`;
        case 'blockquote':
          return `\n\n${inner().trim().split('\n').map((l) => `> ${l}`).join('\n')}\n\n`;
        case 'a': {
          const href = el.getAttribute('href') || '';
          const text = inner().trim() || href;
          return href ? `[${text}](${href})` : text;
        }
        case 'img': {
          const src = el.getAttribute('src') || '';
          const alt = el.getAttribute('alt') || '图片';
          return src ? `![${alt}](${src})` : '';
        }
        case 'li': {
          const parentTag = el.parentElement?.tagName.toLowerCase();
          const prefix = parentTag === 'ol' ? '1. ' : '- ';
          return `${prefix}${inner().trim()}\n`;
        }
        case 'ul':
        case 'ol': return `\n${inner()}\n`;
        case 'table': {
          const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
            Array.from(tr.querySelectorAll('th, td')).map((c) => (c.textContent || '').trim().replace(/\|/g, '\\|'))
          );
          if (!rows.length) return '';
          const head = `| ${rows[0].join(' | ')} |`;
          const sep = `| ${rows[0].map(() => '---').join(' | ')} |`;
          const body = rows.slice(1).map((r) => `| ${r.join(' | ')} |`).join('\n');
          return `\n\n${head}\n${sep}${body ? '\n' + body : ''}\n\n`;
        }
        default: return inner();
      }
    };

    return convert(doc.body)
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch {
    return html.replace(/<[^>]+>/g, '').trim();
  }
}

/**
 * Extract structured Markdown from a .docx binary buffer via JSZip + XML parsing.
 */
async function docxBufferToMarkdown(buffer: ArrayBuffer): Promise<{ md: string; warning?: string }> {
  const zip = await JSZip.loadAsync(buffer);
  const xmlFile = zip.file('word/document.xml');
  if (!xmlFile) {
    throw new Error('无效的 DOCX 文件（缺少 word/document.xml）');
  }
  const xmlText = await xmlFile.async('string');
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xml.getElementsByTagName('w:p'));
  const lines: string[] = [];

  for (const p of paragraphs) {
    const pStyle = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
    const isList = p.getElementsByTagName('w:numPr').length > 0;
    const runs = Array.from(p.getElementsByTagName('w:r'));
    let text = '';
    for (const r of runs) {
      const tNodes = Array.from(r.getElementsByTagName('w:t'));
      let rText = tNodes.map((n) => n.textContent || '').join('');
      if (!rText) continue;
      const bold = r.getElementsByTagName('w:b').length > 0;
      const italic = r.getElementsByTagName('w:i').length > 0;
      if (bold) rText = `**${rText}**`;
      if (italic) rText = `*${rText}*`;
      text += rText;
    }
    const clean = text.trim();
    if (!clean) continue;
    const hMatch = pStyle.match(/heading\s*(\d)/i) || pStyle.match(/^(\d)$/);
    if (hMatch) {
      const level = Math.min(6, Math.max(1, Number(hMatch[1])));
      lines.push(`${'#'.repeat(level)} ${clean}`);
    } else if (isList) {
      lines.push(`- ${clean}`);
    } else {
      lines.push(clean);
    }
  }

  if (!lines.length) {
    return {
      md: '# DOCX 导入文档\n\n> 未能提取到有效正文文本，请检查原文档是否为图片或扫描版。',
      warning: '未提取到正文文本',
    };
  }
  return {
    md: lines.join('\n\n'),
    warning: '已提取 DOCX 标题、段落、列表与粗斜体（复杂排版/内嵌图需手动校对）',
  };
}

/**
 * Basic RTF -> plain Markdown text extractor.
 */
function rtfToMarkdown(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n\n')
    .replace(/\\tab/g, '    ')
    .replace(/\\'[0-9a-fA-F]{2}/g, '')
    .replace(/\{\\[^{}]+\}/g, '')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Best-effort local PDF text extractor for uncompressed text streams.
 * Honest warning if PDF uses compressed streams / scanned images.
 */
function pdfBufferToMarkdown(buffer: ArrayBuffer, filename: string): { md: string; warning?: string } {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const chunks: string[] = [];
  const matches = raw.matchAll(/\(([^()\\]{2,200})\)\s*Tj/g);
  for (const m of matches) {
    const cleaned = m[1].replace(/[^\x20-\x7E\u4e00-\u9fa5]/g, '').trim();
    if (cleaned.length >= 2) chunks.push(cleaned);
    if (chunks.length > 400) break;
  }
  if (chunks.length > 0) {
    return {
      md: `# ${stripExt(filename)}\n\n> 以下内容为本地离线提取的 PDF 可见文本：\n\n${chunks.join('\n\n')}`,
      warning: '本地 PDF 提取仅支持未压缩文本流；复杂版面/扫描版请核对',
    };
  }
  return {
    md: `# ${stripExt(filename)}\n\n> 该 PDF 使用了压缩流或为扫描图片，本地离线解析未能提取正文。\n> 建议保留原文件并通过 iOS 分享/预览查看，或复制文字粘贴到此处。`,
    warning: '检测到压缩/扫描 PDF，未能离线提取全部文字',
  };
}

function arrayBufferToDataUrl(buffer: ArrayBuffer, ext: string): string {
  const mimeMap: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
  };
  const mime = mimeMap[ext] || 'image/png';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

async function stageSingleEntry(
  originalPath: string,
  sizeBytes: number,
  getBuffer: () => Promise<ArrayBuffer>,
  existingTitles: Set<string>
): Promise<StagedImportItem> {
  const norm = originalPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = norm.split('/').filter(Boolean);
  const filename = parts[parts.length - 1] || originalPath;
  const folderPath = parts.slice(0, -1).join('/');
  const ext = getExt(filename);
  const kind = classifyExt(ext);
  const titleBase = stripExt(filename);

  const item: StagedImportItem = {
    id: uid('imp'),
    originalPath: norm,
    filename,
    folderPath,
    ext,
    kind,
    sizeBytes,
    isDuplicate:
      (kind === 'markdown' || kind === 'text' || kind === 'html' || kind === 'docx' || kind === 'rtf' || kind === 'pdf') &&
      existingTitles.has(titleBase.toLowerCase()),
  };

  if (kind === 'unsupported') {
    item.warning = `暂不支持直接导入 .${ext || '未知'} 格式`;
    return item;
  }

  try {
    const buffer = await getBuffer();
    if (kind === 'markdown' || kind === 'text') {
      item.convertedContent = decodeTextSmart(buffer);
    } else if (kind === 'html') {
      const html = decodeTextSmart(buffer);
      item.convertedContent = htmlToMarkdown(html);
      item.warning = '已自动清理 HTML 标签并转换为 Markdown';
    } else if (kind === 'docx') {
      const res = await docxBufferToMarkdown(buffer);
      item.convertedContent = res.md;
      item.warning = res.warning;
    } else if (kind === 'rtf') {
      const raw = decodeTextSmart(buffer);
      item.convertedContent = rtfToMarkdown(raw);
      item.warning = '已将 RTF 控制符转换为纯文本 Markdown';
    } else if (kind === 'pdf') {
      const res = pdfBufferToMarkdown(buffer, filename);
      item.convertedContent = res.md;
      item.warning = res.warning;
    } else if (kind === 'image') {
      item.imageDataUrl = arrayBufferToDataUrl(buffer, ext);
    } else if (kind === 'theme') {
      const text = decodeTextSmart(buffer);
      item.theme = analyzeAndConvertTyporaCss(text, filename, 'css', [filename]);
    }
  } catch (err) {
    item.error = err instanceof Error ? err.message : '读取或解析失败';
  }

  return item;
}

/**
 * Stage multiple selected files (including ZIP batch archives) for preview BEFORE committing.
 */
export async function stageFilesForImport(
  fileList: File[],
  existingDocs: DocumentItem[]
): Promise<StagedImportPlan> {
  const existingTitles = new Set(existingDocs.filter((d) => !d.deletedAt).map((d) => d.title.toLowerCase()));
  const items: StagedImportItem[] = [];
  const folderSet = new Set<string>();
  const securityWarnings: string[] = [];
  let source: 'files' | 'zip' = 'files';

  for (const file of fileList) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      source = 'zip';
      let zip: JSZip;
      try {
        zip = await JSZip.loadAsync(await file.arrayBuffer());
      } catch {
        securityWarnings.push(`压缩包「${file.name}」已损坏或无法读取`);
        continue;
      }

      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      if (entries.length > MAX_ZIP_FILES) {
        securityWarnings.push(`压缩包内文件超过上限 ${MAX_ZIP_FILES} 个，仅读取前 ${MAX_ZIP_FILES} 个`);
      }

      let totalBytes = 0;
      for (const entry of entries.slice(0, MAX_ZIP_FILES)) {
        const entryName = entry.name;
        if (entryName.includes('__MACOSX/') || entryName.endsWith('.DS_Store')) continue;
        if (!isSafeRelativePath(entryName)) {
          securityWarnings.push(`已拦截不安全路径（Zip Slip 防护）：${entryName}`);
          continue;
        }
        const buf = await entry.async('arraybuffer');
        totalBytes += buf.byteLength;
        if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
          securityWarnings.push(`解压总大小超出安全上限（80 MB），已停止后续条目`);
          break;
        }
        const staged = await stageSingleEntry(entryName, buf.byteLength, async () => buf, existingTitles);
        if (staged.folderPath) folderSet.add(staged.folderPath);
        items.push(staged);
      }
    } else {
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const staged = await stageSingleEntry(relPath, file.size, () => file.arrayBuffer(), existingTitles);
      if (staged.folderPath) folderSet.add(staged.folderPath);
      items.push(staged);
    }
  }

  return buildPlanSummary(source, items, Array.from(folderSet), securityWarnings);
}

function buildPlanSummary(
  source: 'files' | 'zip',
  items: StagedImportItem[],
  folders: string[],
  securityWarnings: string[]
): StagedImportPlan {
  let markdownCount = 0;
  let imageCount = 0;
  let themeCount = 0;
  let unsupportedCount = 0;
  let duplicateCount = 0;
  let estimatedBytes = 0;

  for (const it of items) {
    estimatedBytes += it.sizeBytes;
    if (it.isDuplicate) duplicateCount += 1;
    if (it.kind === 'image') imageCount += 1;
    else if (it.kind === 'theme') themeCount += 1;
    else if (it.kind === 'unsupported') unsupportedCount += 1;
    else markdownCount += 1;
  }

  return {
    source,
    items,
    folders,
    totalCount: items.length,
    markdownCount,
    imageCount,
    themeCount,
    attachmentCount: imageCount,
    unsupportedCount,
    duplicateCount,
    estimatedBytes,
    securityWarnings,
  };
}

/**
 * Rewrite relative local image links like ![alt](./images/a.png) to matched imported image data URLs.
 * Remote http(s) URLs are strictly untouched.
 */
export function repairRelativeImagePaths(
  markdown: string,
  imageByFilename: Map<string, string>
): { content: string; repaired: number; missing: string[] } {
  let repaired = 0;
  const missing: string[] = [];

  const content = markdown.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (full, alt: string, rawPath: string) => {
    const clean = rawPath.trim();
    if (/^(https?:|data:|blob:)/i.test(clean)) return full;
    const decoded = (() => {
      try {
        return decodeURIComponent(clean);
      } catch {
        return clean;
      }
    })();
    const base = decoded.replace(/\\/g, '/').split('/').pop() || decoded;
    const hit = imageByFilename.get(base.toLowerCase());
    if (hit) {
      repaired += 1;
      return `![${alt}](${hit})`;
    }
    if (!missing.includes(base)) missing.push(base);
    return full;
  });

  return { content, repaired, missing };
}

export function makeUniqueDocTitle(base: string, existingTitles: Set<string>): string {
  if (!existingTitles.has(base.toLowerCase())) return base;
  let i = 2;
  while (existingTitles.has(`${base} (${i})`.toLowerCase())) i += 1;
  return `${base} (${i})`;
}

export function buildImportedAttachment(item: StagedImportItem, linkedDocIds: string[] = []): AttachmentItem {
  return {
    id: uid('att'),
    name: item.filename,
    type: 'image',
    sizeBytes: item.sizeBytes,
    url: item.imageDataUrl || '',
    linkedDocIds,
    relativePath: item.originalPath,
    createdAt: Date.now(),
  };
}

export function buildImportedFolder(folderPath: string, vaultId: string): FolderItem {
  const leaf = folderPath.split('/').pop() || folderPath;
  return {
    id: uid('folder'),
    name: leaf,
    color: '#5b7cfa',
    icon: 'blue',
    vaultId,
    parentId: null,
    starred: false,
    pinned: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function buildImportedDoc(
  title: string,
  content: string,
  format: DocumentItem['format'],
  folderId: string | null,
  vaultId: string
): DocumentItem {
  const now = Date.now();
  return {
    id: uid('doc'),
    title,
    content,
    folderId,
    vaultId,
    tags: ['导入'],
    starred: false,
    format,
    createdAt: now,
    updatedAt: now,
    openedAt: now,
    deletedAt: null,
    wordCount: countWords(content),
    sizeBytes: Math.max(512, new Blob([content]).size),
  };
}
