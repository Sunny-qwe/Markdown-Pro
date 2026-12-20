import { MarkdownTheme } from '../types';

const now = Date.now();

function makeThemeCss(opts: {
  bg: string;
  text: string;
  heading: string;
  accent: string;
  border: string;
  quoteBg: string;
  codeBg: string;
  codeText: string;
  tableHeaderBg: string;
  font?: string;
}): string {
  return `
.mp-md-render {
  background: ${opts.bg};
  color: ${opts.text};
  font-family: ${opts.font || 'inherit'};
}
.mp-md-render h1,
.mp-md-render h2,
.mp-md-render h3,
.mp-md-render h4 {
  color: ${opts.heading};
}
.mp-md-render h2 {
  border-bottom: 1px solid ${opts.border};
  padding-bottom: 0.25em;
}
.mp-md-render a,
.mp-md-render .mp-wikilink {
  color: ${opts.accent};
}
.mp-md-render blockquote {
  border-left: 4px solid ${opts.accent};
  background: ${opts.quoteBg};
  color: ${opts.text};
}
.mp-md-render pre {
  background: ${opts.codeBg};
  color: ${opts.codeText};
  border: 1px solid ${opts.border};
}
.mp-md-render :not(pre) > code {
  background: ${opts.quoteBg};
  color: ${opts.accent};
}
.mp-md-render th {
  background: ${opts.tableHeaderBg};
}
.mp-md-render th,
.mp-md-render td,
.mp-md-render .mp-table-wrap {
  border-color: ${opts.border};
}
.mp-md-render hr {
  border: none;
  border-top: 1px solid ${opts.border};
}
`.trim();
}

export const BUILTIN_THEMES: MarkdownTheme[] = [
  {
    id: 'theme-default',
    name: 'default',
    displayName: 'Default',
    description: '简洁明亮的默认主题，兼顾日常写作与舒适阅读',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: true,
    css: makeThemeCss({
      bg: '#ffffff',
      text: '#24293d',
      heading: '#14182b',
      accent: '#4e6ef2',
      border: '#e5e8f2',
      quoteBg: '#f3f5fc',
      codeBg: '#1e2235',
      codeText: '#e6ecff',
      tableHeaderBg: '#f4f6fc',
    }),
    previewColors: {
      bg: '#ffffff',
      cardBg: '#f5f7fd',
      text: '#24293d',
      muted: '#848ba3',
      heading: '#14182b',
      accent: '#4e6ef2',
      border: '#e4e8f3',
      codeBg: '#edf1fb',
    },
    createdAt: now - 86400000 * 30,
    updatedAt: now - 86400000 * 2,
  },
  {
    id: 'theme-one-dark',
    name: 'one-dark',
    displayName: 'One Dark',
    description: '经典柔和深灰暗色风格，长时间夜间写作护眼舒适',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: true,
    css: makeThemeCss({
      bg: '#282c34',
      text: '#abb2bf',
      heading: '#e6ebf5',
      accent: '#61afef',
      border: '#3e4451',
      quoteBg: '#2f343f',
      codeBg: '#21252b',
      codeText: '#d7dae0',
      tableHeaderBg: '#323844',
    }),
    previewColors: {
      bg: '#282c34',
      cardBg: '#313641',
      text: '#abb2bf',
      muted: '#6c7587',
      heading: '#e6ebf5',
      accent: '#61afef',
      border: '#3e4451',
      codeBg: '#21252b',
    },
    createdAt: now - 86400000 * 29,
    updatedAt: now - 86400000 * 5,
  },
  {
    id: 'theme-github',
    name: 'github',
    displayName: 'GitHub',
    description: '清爽技术文档风格，表格与代码块清晰利落',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#ffffff',
      text: '#24292f',
      heading: '#1f2328',
      accent: '#0969da',
      border: '#d0d7de',
      quoteBg: '#f6f8fa',
      codeBg: '#f6f8fa',
      codeText: '#24292f',
      tableHeaderBg: '#f6f8fa',
    }),
    previewColors: {
      bg: '#ffffff',
      cardBg: '#f6f8fa',
      text: '#24292f',
      muted: '#6e7781',
      heading: '#1f2328',
      accent: '#0969da',
      border: '#d0d7de',
      codeBg: '#f6f8fa',
    },
    createdAt: now - 86400000 * 28,
    updatedAt: now - 86400000 * 6,
  },
  {
    id: 'theme-dracula',
    name: 'dracula',
    displayName: 'Dracula',
    description: '高对比紫夜霓虹暗色主题，深受开发者喜爱',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: true,
    css: makeThemeCss({
      bg: '#282a36',
      text: '#f8f8f2',
      heading: '#bd93f9',
      accent: '#ff79c6',
      border: '#44475a',
      quoteBg: '#323544',
      codeBg: '#1e1f29',
      codeText: '#f8f8f2',
      tableHeaderBg: '#383b4e',
    }),
    previewColors: {
      bg: '#282a36',
      cardBg: '#343746',
      text: '#f8f8f2',
      muted: '#8c92b0',
      heading: '#bd93f9',
      accent: '#ff79c6',
      border: '#44475a',
      codeBg: '#1e1f29',
    },
    createdAt: now - 86400000 * 27,
    updatedAt: now - 86400000 * 7,
  },
  {
    id: 'theme-github-dark',
    name: 'github-dark',
    displayName: 'GitHub Dark',
    description: '沉稳深蓝黑技术文档主题',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#0d1117',
      text: '#c9d1d9',
      heading: '#f0f6fc',
      accent: '#58a6ff',
      border: '#30363d',
      quoteBg: '#161b22',
      codeBg: '#161b22',
      codeText: '#c9d1d9',
      tableHeaderBg: '#161b22',
    }),
    previewColors: {
      bg: '#0d1117',
      cardBg: '#161b22',
      text: '#c9d1d9',
      muted: '#7d8590',
      heading: '#f0f6fc',
      accent: '#58a6ff',
      border: '#30363d',
      codeBg: '#161b22',
    },
    createdAt: now - 86400000 * 26,
    updatedAt: now - 86400000 * 8,
  },
  {
    id: 'theme-nord',
    name: 'nord',
    displayName: 'Nord',
    description: '北欧极光冰蓝色调，克制宁静',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#2e3440',
      text: '#d8dee9',
      heading: '#eceff4',
      accent: '#88c0d0',
      border: '#434c5e',
      quoteBg: '#3b4252',
      codeBg: '#242933',
      codeText: '#e5e9f0',
      tableHeaderBg: '#3b4252',
    }),
    previewColors: {
      bg: '#2e3440',
      cardBg: '#3b4252',
      text: '#d8dee9',
      muted: '#81a1c1',
      heading: '#eceff4',
      accent: '#88c0d0',
      border: '#434c5e',
      codeBg: '#242933',
    },
    createdAt: now - 86400000 * 25,
    updatedAt: now - 86400000 * 9,
  },
  {
    id: 'theme-solarized-light',
    name: 'solarized-light',
    displayName: 'Solarized Light',
    description: '经典暖米黄科学配色，低眩光护眼',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#fdf6e3',
      text: '#586e75',
      heading: '#073642',
      accent: '#268bd2',
      border: '#e5dcc2',
      quoteBg: '#f5edd4',
      codeBg: '#eee8d5',
      codeText: '#586e75',
      tableHeaderBg: '#eee8d5',
    }),
    previewColors: {
      bg: '#fdf6e3',
      cardBg: '#eee8d5',
      text: '#586e75',
      muted: '#93a1a1',
      heading: '#073642',
      accent: '#268bd2',
      border: '#e5dcc2',
      codeBg: '#eee8d5',
    },
    createdAt: now - 86400000 * 24,
    updatedAt: now - 86400000 * 10,
  },
  {
    id: 'theme-solarized-dark',
    name: 'solarized-dark',
    displayName: 'Solarized Dark',
    description: '深青墨色护眼暗色风格',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#002b36',
      text: '#93a1a1',
      heading: '#eee8d5',
      accent: '#2aa198',
      border: '#0c4352',
      quoteBg: '#073642',
      codeBg: '#073642',
      codeText: '#eee8d5',
      tableHeaderBg: '#073642',
    }),
    previewColors: {
      bg: '#002b36',
      cardBg: '#073642',
      text: '#93a1a1',
      muted: '#586e75',
      heading: '#eee8d5',
      accent: '#2aa198',
      border: '#0c4352',
      codeBg: '#073642',
    },
    createdAt: now - 86400000 * 23,
    updatedAt: now - 86400000 * 11,
  },
  {
    id: 'theme-monokai',
    name: 'monokai',
    displayName: 'Monokai',
    description: '温暖复古暗色代码配色',
    source: 'builtin',
    appearance: 'dark',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#272822',
      text: '#f8f8f2',
      heading: '#a6e22e',
      accent: '#f92672',
      border: '#3e3d32',
      quoteBg: '#32332c',
      codeBg: '#1e1f1c',
      codeText: '#f8f8f2',
      tableHeaderBg: '#35362e',
    }),
    previewColors: {
      bg: '#272822',
      cardBg: '#32332c',
      text: '#f8f8f2',
      muted: '#8c8a7a',
      heading: '#a6e22e',
      accent: '#f92672',
      border: '#3e3d32',
      codeBg: '#1e1f1c',
    },
    createdAt: now - 86400000 * 22,
    updatedAt: now - 86400000 * 12,
  },
  {
    id: 'theme-academic',
    name: 'academic',
    displayName: 'Academic',
    description: '衬线学术论文排版风格，适合报告与长文阅读',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#fcfcfa',
      text: '#222222',
      heading: '#111111',
      accent: '#8b2635',
      border: '#dedad0',
      quoteBg: '#f6f3eb',
      codeBg: '#f3f1ec',
      codeText: '#2c2c2c',
      tableHeaderBg: '#efece3',
      font: 'Georgia, "Songti SC", "STSong", serif',
    }),
    previewColors: {
      bg: '#fcfcfa',
      cardBg: '#f6f3eb',
      text: '#222222',
      muted: '#77746a',
      heading: '#111111',
      accent: '#8b2635',
      border: '#dedad0',
      codeBg: '#f3f1ec',
    },
    createdAt: now - 86400000 * 21,
    updatedAt: now - 86400000 * 13,
  },
  {
    id: 'theme-newsprint',
    name: 'newsprint',
    displayName: 'Newsprint',
    description: '温润纸感杂志风，专注沉浸式写作体验',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#f4f0e8',
      text: '#2d2a26',
      heading: '#1a1815',
      accent: '#b45309',
      border: '#ddd5c7',
      quoteBg: '#ebe4d6',
      codeBg: '#e7e0d2',
      codeText: '#2d2a26',
      tableHeaderBg: '#e9e2d4',
      font: 'Georgia, "PingFang SC", serif',
    }),
    previewColors: {
      bg: '#f4f0e8',
      cardBg: '#ebe4d6',
      text: '#2d2a26',
      muted: '#7c7366',
      heading: '#1a1815',
      accent: '#b45309',
      border: '#ddd5c7',
      codeBg: '#e7e0d2',
    },
    createdAt: now - 86400000 * 20,
    updatedAt: now - 86400000 * 14,
  },
  {
    id: 'theme-minimal',
    name: 'minimal',
    displayName: 'Minimal',
    description: '极致留白极简风，去掉一切视觉干扰',
    source: 'builtin',
    appearance: 'light',
    version: '2.0.0',
    author: 'Markdown Pro',
    favorite: false,
    css: makeThemeCss({
      bg: '#fafafa',
      text: '#2e2e2e',
      heading: '#111111',
      accent: '#111111',
      border: '#e5e5e5',
      quoteBg: '#f2f2f2',
      codeBg: '#f0f0f0',
      codeText: '#1a1a1a',
      tableHeaderBg: '#f2f2f2',
    }),
    previewColors: {
      bg: '#fafafa',
      cardBg: '#f2f2f2',
      text: '#2e2e2e',
      muted: '#888888',
      heading: '#111111',
      accent: '#111111',
      border: '#e5e5e5',
      codeBg: '#f0f0f0',
    },
    createdAt: now - 86400000 * 19,
    updatedAt: now - 86400000 * 15,
  },
];

export const SAMPLE_TYPORA_CSS = `/* Typora Theme Example: Aurora Paper */
:root {
  --bg-color: #f7f9ff;
  --text-color: #24304c;
  --primary-color: #6c5ce7;
  --side-bar-bg-color: #eef2ff;
  --link-color: #5b7cfa;
}

#write {
  max-width: 860px;
  font-family: "PingFang SC", -apple-system, sans-serif;
  color: var(--text-color);
  background: var(--bg-color);
  line-height: 1.75;
}

#write h1 {
  color: #312e81;
  border-bottom: 2px solid #c7d2fe;
  padding-bottom: 0.3em;
}

#write h2 {
  color: #4338ca;
  padding-left: 10px;
  border-left: 4px solid #6c5ce7;
}

#write blockquote {
  background: #eef2ff;
  border-left: 4px solid #818cf8;
  color: #3730a3;
  border-radius: 0 10px 10px 0;
}

.md-fences {
  background: #1e1b4b;
  color: #e0e7ff;
  border-radius: 12px;
}

#write table th {
  background: #e0e7ff;
  color: #312e81;
}

#write a {
  color: var(--link-color);
}
`;
