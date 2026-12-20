import { AutomationRule, AutomationTask, DocumentItem } from '../types';
import { uid } from '../utils/format';

export const URL_SCHEME = 'markdownpro';
export const MAX_PARAM_LENGTH = 4000;

export type DeepLinkIntent =
  | { type: 'new'; title?: string }
  | { type: 'search'; query: string }
  | { type: 'open'; docId: string }
  | { type: 'capture'; text: string; url?: string; title?: string }
  | { type: 'today' }
  | { type: 'inbox' }
  | { type: 'ai' }
  | { type: 'invalid'; reason: string };

/**
 * Strict, safe parser for markdownpro:// deep links.
 * Rejects dangerous operations (delete/overwrite/batch) and bounds parameter length.
 */
export function parseDeepLink(rawUrl: string): DeepLinkIntent {
  const input = (rawUrl || '').trim();
  if (!input) return { type: 'invalid', reason: '链接为空' };
  if (input.length > 8192) return { type: 'invalid', reason: '链接长度超出安全上限' };

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return { type: 'invalid', reason: 'URL 格式无效' };
  }

  if (parsed.protocol.replace(/:$/, '').toLowerCase() !== URL_SCHEME) {
    return { type: 'invalid', reason: `不支持的协议：${parsed.protocol}` };
  }

  const action = (parsed.hostname || parsed.pathname.replace(/^\/+/, '')).toLowerCase();
  const safeParam = (key: string, maxLen = MAX_PARAM_LENGTH): string =>
    (parsed.searchParams.get(key) || '').slice(0, maxLen).trim();

  // Block any accidental API key injection via URL
  if (parsed.searchParams.has('apiKey') || parsed.searchParams.has('key') || parsed.searchParams.has('token')) {
    return { type: 'invalid', reason: '出于安全原因，禁止通过 URL 传递密钥参数' };
  }

  switch (action) {
    case 'new':
      return { type: 'new', title: safeParam('title', 120) || undefined };
    case 'search':
      return { type: 'search', query: safeParam('query', 200) };
    case 'open': {
      const id = safeParam('id', 120);
      if (!id) return { type: 'invalid', reason: '缺少文档 ID 参数 (?id=...)' };
      return { type: 'open', docId: id };
    }
    case 'capture': {
      const text = safeParam('text', MAX_PARAM_LENGTH);
      const url = safeParam('url', 1000);
      const title = safeParam('title', 120);
      if (url && !/^https?:\/\//i.test(url)) {
        return { type: 'invalid', reason: '捕获链接仅支持 http/https 协议' };
      }
      if (!text && !url) return { type: 'invalid', reason: '缺少捕获内容 (?text= 或 ?url=)' };
      return {
        type: 'capture',
        text,
        url: url || undefined,
        title: title || undefined,
      };
    }
    case 'today':
      return { type: 'today' };
    case 'inbox':
      return { type: 'inbox' };
    case 'ai':
      return { type: 'ai' };
    default:
      return { type: 'invalid', reason: `未知动作：${action || '(空)'}` };
  }
}

export function formatCapturedMarkdown(opts: {
  text?: string;
  url?: string;
  title?: string;
  source?: string;
}): { title: string; content: string } {
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const title =
    (opts.title || '').trim() ||
    (opts.url ? `网页收集 ${stamp}` : `快速捕获 ${stamp}`);

  const lines: string[] = [
    '---',
    `title: ${title}`,
    'tags:',
    '  - 收集箱',
    `captured: ${stamp}`,
  ];
  if (opts.url) lines.push(`source_url: ${opts.url}`);
  if (opts.source) lines.push(`source: ${opts.source}`);
  lines.push('status: inbox', '---', '', `# ${title}`, '');
  if (opts.url) lines.push(`> 来源链接：[${opts.url}](${opts.url})`, '');
  if (opts.text) lines.push(opts.text.trim(), '');
  lines.push(`*收集时间：${stamp}*`);

  return { title, content: lines.join('\n') };
}

/**
 * Built-in Automation Rules — ALL OFF by default per privacy & safety policy.
 */
export const DEFAULT_AUTOMATION_RULES: AutomationRule[] = [
  {
    id: 'rule-capture-tag',
    name: '快速捕获自动标记「收集箱」',
    trigger: 'capture',
    action: 'add-tag',
    targetTag: '收集箱',
    enabled: false,
    requireConfirm: false,
    createdAt: Date.now(),
  },
  {
    id: 'rule-import-source',
    name: '导入文档后追加来源说明',
    trigger: 'import',
    action: 'append-source',
    enabled: false,
    requireConfirm: true,
    createdAt: Date.now(),
  },
  {
    id: 'rule-new-keywords',
    name: '新建笔记时本地提取关键词标签建议',
    trigger: 'new-doc',
    action: 'suggest-keywords',
    enabled: false,
    requireConfirm: true,
    createdAt: Date.now(),
  },
];

export function extractLocalKeywords(doc: DocumentItem): string[] {
  const words = `${doc.title} ${doc.content}`
    .replace(/```[\s\S]*?```/g, ' ')
    .match(/[\u4e00-\u9fa5]{2,4}|[A-Za-z]{4,14}/g) || [];
  const freq = new Map<string, number>();
  const stop = new Set(['我们', '你们', '可以', '进行', '使用', '文档', '笔记', '内容', '开始', '结束', 'this', 'that', 'with', 'from', 'have']);
  words.forEach((w) => {
    const k = w.toLowerCase();
    if (stop.has(k)) return;
    freq.set(k, (freq.get(k) || 0) + 1);
  });
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k]) => k);
}

export function buildTaskRecord(
  name: string,
  source: string,
  status: AutomationTask['status'],
  detail = '',
  ruleId?: string
): AutomationTask {
  return {
    id: uid('task'),
    ruleId,
    name,
    source,
    status,
    detail,
    createdAt: Date.now(),
  };
}
