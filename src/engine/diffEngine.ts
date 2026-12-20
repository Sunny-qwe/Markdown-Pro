import { DocumentItem } from '../types';

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
  oldLine?: number;
  newLine?: number;
}

/**
 * Compute a clean line-by-line diff (LCS with safe length cap for huge docs).
 */
export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split('\n');
  const b = newText.split('\n');

  if (a.length * b.length > 160000) {
    // Fallback linear diff for very large documents
    const out: DiffLine[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      if (a[i] === b[i]) {
        out.push({ type: 'same', text: a[i] ?? '', oldLine: i + 1, newLine: i + 1 });
      } else {
        if (i < a.length) out.push({ type: 'removed', text: a[i], oldLine: i + 1 });
        if (i < b.length) out.push({ type: 'added', text: b[i], newLine: i + 1 });
      }
    }
    return out;
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i], oldLine: i + 1 });
      i++;
    } else {
      result.push({ type: 'added', text: b[j], newLine: j + 1 });
      j++;
    }
  }
  while (i < m) result.push({ type: 'removed', text: a[i], oldLine: ++i });
  while (j < n) result.push({ type: 'added', text: b[j], newLine: ++j });
  return result;
}

/**
 * YAML Front Matter parser/serializer that preserves ALL unknown custom fields!
 */
export interface ParsedFrontMatter {
  hasFrontMatter: boolean;
  known: {
    title?: string;
    status?: string;
    created?: string;
    tags?: string[];
  };
  extraLines: string[]; // Preserved verbatim so no metadata is ever lost
  body: string;
}

export function parseFrontMatter(content: string): ParsedFrontMatter {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { hasFrontMatter: false, known: {}, extraLines: [], body: content };
  }
  const rawYaml = match[1];
  const body = content.slice(match[0].length);
  const lines = rawYaml.split(/\r?\n/);

  const known: ParsedFrontMatter['known'] = {};
  const extraLines: string[] = [];
  let inTagsList = false;

  for (const line of lines) {
    if (inTagsList) {
      const li = line.match(/^\s*-\s*(.+)$/);
      if (li) {
        known.tags = [...(known.tags || []), li[1].trim()];
        continue;
      }
      inTagsList = false;
    }

    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) {
      if (line.trim()) extraLines.push(line);
      continue;
    }
    const key = kv[1];
    const val = kv[2].trim();

    if (key === 'title') known.title = val.replace(/^["']|["']$/g, '');
    else if (key === 'status') known.status = val.replace(/^["']|["']$/g, '');
    else if (key === 'created') known.created = val.replace(/^["']|["']$/g, '');
    else if (key === 'tags') {
      if (!val) {
        known.tags = [];
        inTagsList = true;
      } else if (val.startsWith('[') && val.endsWith(']')) {
        known.tags = val
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
      } else {
        known.tags = val.split(',').map((s) => s.trim()).filter(Boolean);
      }
    } else {
      extraLines.push(line);
    }
  }

  return { hasFrontMatter: true, known, extraLines, body };
}

export function serializeFrontMatter(parsed: ParsedFrontMatter): string {
  const lines: string[] = [];
  if (parsed.known.title) lines.push(`title: ${parsed.known.title}`);
  if (parsed.known.tags && parsed.known.tags.length > 0) {
    lines.push('tags:');
    parsed.known.tags.forEach((t) => lines.push(`  - ${t}`));
  }
  if (parsed.known.status) lines.push(`status: ${parsed.known.status}`);
  if (parsed.known.created) lines.push(`created: ${parsed.known.created}`);
  parsed.extraLines.forEach((l) => lines.push(l));

  if (lines.length === 0) return parsed.body;
  return `---\n${lines.join('\n')}\n---\n\n${parsed.body.replace(/^\n+/, '')}`;
}

/**
 * Format & align Markdown tables cleanly.
 */
export function formatMarkdownTables(markdown: string): string {
  const lines = markdown.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^[\s|:-]+$/.test(lines[i + 1])) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      const rows = tableLines.map((tl) =>
        tl
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      );
      const colCount = Math.max(...rows.map((r) => r.length));
      const widths = new Array(colCount).fill(3);
      rows.forEach((r, rIdx) => {
        if (rIdx === 1) return;
        for (let c = 0; c < colCount; c++) {
          widths[c] = Math.max(widths[c], (r[c] || '').length);
        }
      });
      rows.forEach((r, rIdx) => {
        const padded = Array.from({ length: colCount }, (_, c) => {
          const val = r[c] || '';
          if (rIdx === 1) return '-'.repeat(widths[c]);
          return val.padEnd(widths[c], ' ');
        });
        out.push(`| ${padded.join(' | ')} |`);
      });
    } else {
      out.push(line);
      i++;
    }
  }
  return out.join('\n');
}

/**
 * Extract all tasks across every active document (supports optional @YYYY-MM-DD and !!!/!!/! priority).
 */
export interface ExtractedTask {
  docId: string;
  docTitle: string;
  vaultId: string;
  taskIndex: number;
  done: boolean;
  text: string;
  dueDate?: string;
  priority?: 'high' | 'medium' | 'low';
}

export function extractAllTasks(docs: DocumentItem[]): ExtractedTask[] {
  const out: ExtractedTask[] = [];
  for (const doc of docs) {
    if (doc.deletedAt) continue;
    let taskIndex = 0;
    const matches = doc.content.matchAll(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/gm);
    for (const m of matches) {
      const rawText = m[2].trim();
      const dueMatch = rawText.match(/@(\d{4}-\d{2}-\d{2})/);
      const priority: ExtractedTask['priority'] = rawText.includes('!!!')
        ? 'high'
        : rawText.includes('!!')
          ? 'medium'
          : rawText.includes(' !')
            ? 'low'
            : undefined;
      out.push({
        docId: doc.id,
        docTitle: doc.title,
        vaultId: doc.vaultId,
        taskIndex: taskIndex++,
        done: m[1].toLowerCase() === 'x',
        text: rawText.replace(/@\d{4}-\d{2}-\d{2}/, '').replace(/!{1,3}/g, '').trim(),
        dueDate: dueMatch?.[1],
        priority,
      });
    }
  }
  return out;
}
