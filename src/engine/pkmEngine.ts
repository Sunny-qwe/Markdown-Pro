import { DocumentItem } from '../types';

export interface ParsedWikiLink {
  raw: string;
  target: string;
  heading?: string;
  alias?: string;
}

/**
 * Parse all 4 Wiki Link forms:
 * [[doc]], [[doc|label]], [[doc#heading]], [[doc#heading|label]]
 */
export function parseWikiLinks(content: string): ParsedWikiLink[] {
  const results: ParsedWikiLink[] = [];
  const re = /\[\[([^\[\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content || '')) !== null) {
    const inner = m[1].trim();
    if (!inner) continue;
    const [left, label] = inner.split('|');
    const [targetRaw, headingRaw] = (left || '').split('#');
    const target = (targetRaw || '').trim();
    if (!target) continue;
    results.push({
      raw: m[0],
      target,
      heading: headingRaw?.trim() || undefined,
      alias: label?.trim() || undefined,
    });
  }
  return results;
}

/**
 * Resolve a Wiki Link target by exact title OR document alias.
 * Returns all matches so callers can detect ambiguity instead of jumping randomly.
 */
export function resolveWikiTarget(docs: DocumentItem[], target: string): DocumentItem[] {
  const clean = (target || '').trim().toLowerCase();
  if (!clean) return [];
  const active = docs.filter((d) => !d.deletedAt);
  const byTitle = active.filter((d) => d.title.trim().toLowerCase() === clean);
  if (byTitle.length > 0) return byTitle;
  return active.filter((d) => (d.aliases || []).some((a) => a.trim().toLowerCase() === clean));
}

/**
 * Rewrite [[oldTitle...]] references cleanly across all docs when renaming a document,
 * preserving #heading and |alias suffixes.
 */
export function rewriteWikiLinksForRename(
  content: string,
  oldTitle: string,
  newTitle: string
): { content: string; replacedCount: number } {
  const oldClean = oldTitle.trim().toLowerCase();
  if (!oldClean || oldClean === newTitle.trim().toLowerCase()) {
    return { content, replacedCount: 0 };
  }
  let replacedCount = 0;
  const updated = content.replace(/\[\[([^\[\]]+)\]\]/g, (full, inner: string) => {
    const pipeIdx = inner.indexOf('|');
    const left = pipeIdx >= 0 ? inner.slice(0, pipeIdx) : inner;
    const aliasPart = pipeIdx >= 0 ? inner.slice(pipeIdx) : '';
    const hashIdx = left.indexOf('#');
    const target = (hashIdx >= 0 ? left.slice(0, hashIdx) : left).trim();
    const headingPart = hashIdx >= 0 ? left.slice(hashIdx) : '';
    if (target.toLowerCase() === oldClean) {
      replacedCount += 1;
      return `[[${newTitle.trim()}${headingPart}${aliasPart}]]`;
    }
    return full;
  });
  return { content: updated, replacedCount };
}

export interface BacklinkEntry {
  sourceDocId: string;
  sourceTitle: string;
  vaultId: string;
  count: number;
  snippet: string;
  updatedAt: number;
}

/**
 * Compute real backlinks for a document (matches title AND aliases).
 */
export function computeBacklinks(targetDoc: DocumentItem, docs: DocumentItem[]): BacklinkEntry[] {
  const matchKeys = new Set(
    [targetDoc.title, ...(targetDoc.aliases || [])]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const out: BacklinkEntry[] = [];

  for (const d of docs) {
    if (d.deletedAt || d.id === targetDoc.id) continue;
    const links = parseWikiLinks(d.content).filter((l) =>
      matchKeys.has(l.target.toLowerCase())
    );
    if (links.length === 0) continue;

    // Extract first matching paragraph/line as context snippet
    const lines = d.content.split('\n');
    const hitLine = lines.find((ln) =>
      links.some((lk) => ln.includes(lk.raw))
    ) || '';
    const snippet = hitLine.trim().slice(0, 120) || '引用了当前文档';

    out.push({
      sourceDocId: d.id,
      sourceTitle: d.title,
      vaultId: d.vaultId,
      count: links.length,
      snippet,
      updatedAt: d.updatedAt,
    });
  }

  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface RelatedDocRecommendation {
  docId: string;
  title: string;
  score: number;
  reason: string;
  alreadyLinked: boolean;
}

/**
 * Explainable, 100% local document relationship recommender (no cloud AI).
 */
export function computeRelatedDocs(
  targetDoc: DocumentItem,
  docs: DocumentItem[]
): RelatedDocRecommendation[] {
  const targetTags = new Set(targetDoc.tags.map((t) => t.toLowerCase()));
  const targetLinkedTargets = new Set(
    parseWikiLinks(targetDoc.content).map((l) => l.target.toLowerCase())
  );
  const targetTokens = new Set(
    (targetDoc.title.toLowerCase().match(/[\u4e00-\u9fa5]{2,}|[a-z0-9]{3,}/g) || [])
  );

  const recs: RelatedDocRecommendation[] = [];

  for (const d of docs) {
    if (d.deletedAt || d.id === targetDoc.id) continue;
    let score = 0;
    const reasons: string[] = [];

    const sharedTags = d.tags.filter((t) => targetTags.has(t.toLowerCase()));
    if (sharedTags.length > 0) {
      score += sharedTags.length * 4;
      reasons.push(`共同标签：${sharedTags.slice(0, 3).join('、')}`);
    }

    const dTokens = (d.title.toLowerCase().match(/[\u4e00-\u9fa5]{2,}|[a-z0-9]{3,}/g) || []);
    const sharedWords = dTokens.filter((w) => targetTokens.has(w));
    if (sharedWords.length > 0) {
      score += sharedWords.length * 2;
      reasons.push(`相近主题：${Array.from(new Set(sharedWords)).slice(0, 2).join('、')}`);
    }

    const alreadyLinked =
      targetLinkedTargets.has(d.title.toLowerCase()) ||
      (d.aliases || []).some((a) => targetLinkedTargets.has(a.toLowerCase()));

    if (score > 0 && !alreadyLinked) {
      recs.push({
        docId: d.id,
        title: d.title,
        score,
        reason: reasons.join(' · '),
        alreadyLinked,
      });
    }
  }

  return recs.sort((a, b) => b.score - a.score).slice(0, 6);
}

/**
 * Local-timezone date key YYYY-MM-DD (avoids UTC cross-day bugs).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatWeekdayZh(date: Date): string {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
}

export function renderDailyNoteTemplate(template: string, date: Date): string {
  const dateStr = getLocalDateKey(date);
  const timeStr = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const weekday = formatWeekdayZh(date);
  return (template || '# {{date}} 每日笔记\n\n## 今日重点\n- [ ] \n\n## 随想记录\n')
    .replace(/\{\{date\}\}/g, dateStr)
    .replace(/\{\{time\}\}/g, timeStr)
    .replace(/\{\{year\}\}/g, String(date.getFullYear()))
    .replace(/\{\{month\}\}/g, String(date.getMonth() + 1).padStart(2, '0'))
    .replace(/\{\{weekday\}\}/g, weekday);
}

/**
 * Detect similar / duplicate tag pairs (suggestions only — never auto-merged).
 */
export function detectSimilarTags(tags: string[]): Array<{ a: string; b: string }> {
  const pairs: Array<{ a: string; b: string }> = [];
  for (let i = 0; i < tags.length; i++) {
    for (let j = i + 1; j < tags.length; j++) {
      const a = tags[i];
      const b = tags[j];
      const na = a.trim().toLowerCase().replace(/[\s_-]+/g, '');
      const nb = b.trim().toLowerCase().replace(/[\s_-]+/g, '');
      if (na === nb && a !== b) {
        pairs.push({ a, b });
      }
    }
  }
  return pairs;
}
