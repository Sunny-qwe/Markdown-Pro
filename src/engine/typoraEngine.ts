import JSZip from 'jszip';
import { MarkdownTheme, ThemeCompatibilityReport } from '../types';
import { uid } from '../utils/format';

const SELECTOR_MAP: Array<{ pattern: RegExp; from: string; to: string }> = [
  { pattern: /#write\b/g, from: '#write', to: '.mp-md-render' },
  { pattern: /\.md-fences\b/g, from: '.md-fences', to: '.mp-md-render pre' },
  { pattern: /\.md-inline-math\b/g, from: '.md-inline-math', to: '.mp-md-render .katex' },
  { pattern: /\.md-task-list-item\b/g, from: '.md-task-list-item', to: '.mp-md-render li.task-list-item' },
  { pattern: /\.md-toc\b/g, from: '.md-toc', to: '.mp-md-render .mp-toc' },
  { pattern: /\.md-image\b/g, from: '.md-image', to: '.mp-md-render img' },
  { pattern: /\.md-pair-s\b/g, from: '.md-pair-s', to: '.mp-md-render strong' },
  { pattern: /\.CodeMirror\b/g, from: '.CodeMirror', to: '.mp-md-render pre' },
];

function extractCssVar(css: string, names: string[], fallback: string): string {
  for (const name of names) {
    const re = new RegExp(`${name}\\s*:\\s*([^;\\n}]+)`, 'i');
    const m = css.match(re);
    if (m && m[1]) {
      return m[1].trim().replace(/!important/gi, '').trim();
    }
  }
  return fallback;
}

function isDarkColor(color: string): boolean {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return /dark|black|night|dracula|monokai|nord/i.test(color);
  let h = hex[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

function parseSimpleToml(toml: string): Record<string, string> {
  const result: Record<string, string> = {};
  toml.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('[')) return;
    const eq = trimmed.indexOf('=');
    if (eq === -1) return;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key) result[key] = val;
  });
  return result;
}

export function analyzeAndConvertTyporaCss(
  rawCss: string,
  sourceName: string,
  fileType: ThemeCompatibilityReport['fileType'] = 'css',
  extraResources: string[] = [],
  tomlMeta?: Record<string, string>
): MarkdownTheme {
  const warnings: string[] = [];
  const securityFlags: string[] = [];
  const missingResources: string[] = [];
  const mappedSelectors: Array<{ from: string; to: string }> = [];

  // Security sanitization
  let css = rawCss || '';
  if (/javascript\s*:/i.test(css)) {
    securityFlags.push('已拦截危险协议 javascript:');
    css = css.replace(/javascript\s*:[^;)]+/gi, 'none');
  }
  if (/expression\s*\(/i.test(css)) {
    securityFlags.push('已移除不安全属性 expression()');
    css = css.replace(/expression\s*\([^)]*\)/gi, 'none');
  }
  if (/@import\s+(?:url\()?["']?https?:\/\//i.test(css)) {
    securityFlags.push('已屏蔽外部网络 @import 样式请求以保障隐私安全');
    css = css.replace(/@import\s+(?:url\()?["']?https?:\/\/[^;]+;?/gi, '/* external import blocked */');
  }
  if (/behavior\s*:/i.test(css)) {
    securityFlags.push('已过滤 IE 专有 behavior 属性');
    css = css.replace(/behavior\s*:[^;]+;/gi, '');
  }
  if (/<script/i.test(css)) {
    securityFlags.push('已过滤异常 script 标记');
    css = css.replace(/<script[\s\S]*?<\/script>/gi, '');
  }

  // Detect desktop-only selectors / properties
  if (/(content|sidebar|typora-quick-open|footer-item|#top-titlebar|megamenu)/i.test(css)) {
    warnings.push('检测到 Typora 桌面端窗口/侧边栏选择器，已在移动端预览中自动忽略。');
  }
  if (/position\s*:\s*fixed/i.test(css)) {
    warnings.push('部分 position: fixed 规则在 iOS 预览容器中可能影响滚动，已转为相对定位。');
    css = css.replace(/position\s*:\s*fixed/gi, 'position: relative');
  }
  if (/-webkit-app-region/i.test(css)) {
    warnings.push('已移除桌面端窗口拖拽属性 -webkit-app-region。');
    css = css.replace(/-webkit-app-region\s*:[^;]+;/gi, '');
  }

  // Check local url() resources
  const urlMatches = css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi);
  for (const m of urlMatches) {
    const ref = m[1].trim();
    if (/^data:/i.test(ref)) continue;
    if (/^https?:\/\//i.test(ref)) {
      warnings.push(`外部资源引用已受限：${ref.slice(0, 48)}${ref.length > 48 ? '...' : ''}`);
      continue;
    }
    const baseName = ref.split('/').pop() || ref;
    const found = extraResources.some((r) => r.toLowerCase().endsWith(baseName.toLowerCase()));
    if (!found) {
      missingResources.push(ref);
    }
  }

  // Parse CSS variables
  const parsedVariables: Array<{ name: string; value: string }> = [];
  const varMatches = css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;\n}]+)/g);
  for (const m of varMatches) {
    parsedVariables.push({ name: m[1].trim(), value: m[2].trim() });
    if (parsedVariables.length >= 24) break;
  }

  // Map selectors to Markdown Pro standard DOM
  let scopedCss = css;
  for (const rule of SELECTOR_MAP) {
    if (rule.pattern.test(scopedCss)) {
      mappedSelectors.push({ from: rule.from, to: rule.to });
      scopedCss = scopedCss.replace(rule.pattern, rule.to);
    }
  }
  // Scope :root vars to .mp-md-render so they never leak into app chrome
  scopedCss = scopedCss.replace(/:root\b/g, '.mp-md-render');
  scopedCss = scopedCss.replace(/\bhtml\s*,\s*body\b/gi, '.mp-md-render');
  scopedCss = scopedCss.replace(/(^|[\s,}])body(?=[\s,{])/gi, '$1.mp-md-render');

  // Extract visual preview tokens
  const bg = extractCssVar(css, ['--bg-color', '--background-color', '--background', 'background-color', 'background'], '#ffffff');
  const text = extractCssVar(css, ['--text-color', '--fg-color', '--foreground', 'color'], '#24293d');
  const accent = extractCssVar(css, ['--primary-color', '--link-color', '--accent-color', '--control-text-color'], '#6c5ce7');
  const border = extractCssVar(css, ['--border-color', '--table-border-color'], isDarkColor(bg) ? '#3e4451' : '#e2e8f0');
  const heading = extractCssVar(css, ['--heading-color', '--title-color'], isDarkColor(bg) ? '#f1f5f9' : '#181c32');
  const codeBg = extractCssVar(css, ['--code-bg', '--rawblock-edit-panel-bd'], isDarkColor(bg) ? '#1e222a' : '#f1f5f9');

  const safeBg = /^(#|rgb|hsl)/i.test(bg) ? bg : '#f8f9fd';
  const safeText = /^(#|rgb|hsl)/i.test(text) ? text : '#24293d';
  const safeAccent = /^(#|rgb|hsl)/i.test(accent) ? accent : '#6c5ce7';
  const dark = isDarkColor(safeBg);

  const score = Math.max(
    62,
    Math.min(100, 98 - warnings.length * 6 - missingResources.length * 4 - securityFlags.length * 3)
  );

  const baseName =
    tomlMeta?.name ||
    sourceName.replace(/\.(css|zip|typora-theme)$/i, '').replace(/[-_]+/g, ' ').trim() ||
    '自定义 Typora 主题';

  const report: ThemeCompatibilityReport = {
    sourceName,
    fileType,
    parsedVariables,
    mappedSelectors,
    warnings,
    missingResources,
    securityFlags,
    score,
    resources: extraResources,
  };

  return {
    id: uid('theme'),
    name: baseName.toLowerCase().replace(/\s+/g, '-'),
    displayName: baseName,
    description: tomlMeta?.description || `由 ${sourceName} 自动适配生成（兼容度 ${score}%）`,
    source: 'typora',
    appearance: dark ? 'dark' : 'light',
    version: tomlMeta?.version || '1.0.0',
    author: tomlMeta?.author || 'Typora 社区导入',
    favorite: false,
    css: scopedCss,
    rawCss,
    tomlMeta,
    previewColors: {
      bg: safeBg,
      cardBg: dark ? '#2f3545' : '#f1f4fb',
      text: safeText,
      muted: dark ? '#8b95b0' : '#7b8399',
      heading,
      accent: safeAccent,
      border,
      codeBg,
    },
    compatibilityReport: report,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function parseThemeFile(file: File): Promise<MarkdownTheme> {
  const name = file.name;
  const lower = name.toLowerCase();

  if (lower.endsWith('.zip') || lower.endsWith('.typora-theme')) {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.keys(zip.files).filter((k) => !zip.files[k].dir);
    const cssFiles = entries.filter((k) => k.toLowerCase().endsWith('.css'));
    const tomlFile = entries.find((k) => k.toLowerCase().endsWith('theme.toml'));
    const cssParts: string[] = [];
    for (const f of cssFiles.slice(0, 6)) {
      const text = await zip.files[f].async('string');
      cssParts.push(`/* ${f} */\n${text}`);
    }
    const tomlMeta = tomlFile ? parseSimpleToml(await zip.files[tomlFile].async('string')) : undefined;
    const fileType = tomlFile ? 'toml-pack' : lower.endsWith('.typora-theme') ? 'typora-theme' : 'zip';
    const combinedCss = cssParts.join('\n\n') || ':root { --bg-color: #ffffff; --text-color: #1f2937; }';
    return analyzeAndConvertTyporaCss(combinedCss, name, fileType, entries, tomlMeta);
  }

  const text = await file.text();
  return analyzeAndConvertTyporaCss(text, name, 'css', [name]);
}
