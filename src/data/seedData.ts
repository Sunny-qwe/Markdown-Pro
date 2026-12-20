import {
  AppStateData,
  AttachmentItem,
  CodeSnippetItem,
  DocumentItem,
  FolderItem,
  TemplateItem,
  VaultItem,
} from '../types';
import { BUILTIN_THEMES } from './themes';
import { BUILTIN_PROMPT_TEMPLATES } from '../engine/aiEngine';
import { DEFAULT_AUTOMATION_RULES } from '../engine/automationEngine';
import { countWords } from '../utils/format';

const now = Date.now();
const min = 60 * 1000;
const hour = 60 * min;
const day = 24 * hour;

function todayAt(h: number, m: number): number {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return Math.min(d.getTime(), now);
}

function daysAgoAt(daysAgo: number, h: number, m: number): number {
  const d = new Date(now - daysAgo * day);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const docGuideContent = `# Markdown Pro

让写作更简单！🚀

![高山湖泊](./images/alpine-lake.jpg)

## 核心功能

- [x] 实时预览
- [x] 多种主题
- [x] 知识库管理
- [ ] 导入我的 Typora 主题

| 功能 | 支持 |
| :--- | :---: |
| Markdown | ✅ |
| Typora 主题导入 | ✅ |
| 双向链接 [[主题使用指南]] | ✅ |
| LaTeX 数学公式 | ✅ |
| Mermaid 流程图 | ✅ |

> [!TIP]
> 在这里点击任意复选框都可以直接同步修改源码。点击上方 \`[[主题使用指南]]\` 还能跳转到关联文档！

## 数学公式与代码

行内公式 $E = mc^2$ 与块级公式：

$$
\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}
$$

\`\`\`swift
struct MarkdownDocument: Identifiable {
    let id = UUID()
    var title: String
    var content: String
}
\`\`\`

## 写作工作流

\`\`\`mermaid
flowchart LR
    A[灵感记录] --> B[Markdown 编辑]
    B --> C[主题实时预览]
    C --> D[知识图谱关联]
\`\`\`

关联笔记：[[Typora 主题导入]] · [[自定义主题教程]] · [[Markdown 进阶指南]]
`;

const docThemeGuideContent = `# 主题使用指南

![主题使用指南](./images/alpine-lake.jpg)

Markdown Pro 内置 **12 款原创适配主题**，并支持导入 Typora 的 \`.css\`、\`.typora-theme\` 及包含 \`theme.toml\` 的压缩包。

## 支持的主题分类

1. **内置主题**：Default、One Dark、GitHub、Dracula、Nord、Solarized 等
2. **Typora 主题**：通过兼容引擎自动将 \`#write\`、\`.md-fences\` 映射至标准 DOM
3. **自定义主题**：支持修改背景色、文字色、强调色与自定义 CSS

## 切换步骤

- 前往 **我的 → 外观与显示 → 主题中心**
- 轻点任意主题卡片即可实时预览
- 点击 **应用主题** 立即在编辑器、预览、阅读模式生效

相关阅读：[[Markdown 使用指南]] · [[Typora 主题导入]] · [[自定义主题教程]]
`;

const docTyporaImportContent = `# Typora 主题导入

![Typora 主题导入](./images/dark-workspace.jpg)

使用 Markdown Pro 的 **Typora 主题兼容引擎**，可以安全地把桌面端 Typora 主题带到移动端。

## 导入流程

- [x] 选择 \`.css\` / \`.zip\` / \`.typora-theme\` 文件
- [x] 解析 CSS 变量与 \`theme.toml\` 元数据
- [x] 自动执行安全审查（屏蔽外部脚本与越界请求）
- [x] 生成兼容性评分与预警报告

> [!NOTE]
> 部分桌面端专有选择器（如侧边栏、窗口标题栏）在 iOS 环境中会自动跳过，不影响正文渲染。

参考：[[主题使用指南]] · [[自定义主题教程]] · [[iOS 开发笔记]]
`;

const docCustomThemeContent = `# 自定义主题教程

![自定义主题教程](./images/misty-dawn.jpg)

除了内置主题与 Typora 导入，你还可以直接创建专属主题：

\`\`\`css
:root {
  --bg-color: #f8faff;
  --text-color: #1f2a44;
  --primary-color: #6c5ce7;
}

#write h1 {
  color: #312e81;
  border-bottom: 2px solid #c7d2fe;
}
\`\`\`

> [!IMPORTANT]
> 自定义主题同样会经过安全沙箱过滤，确保不会破坏应用导航与按钮样式。

查看关联文档：[[Markdown 使用指南]] · [[主题使用指南]]
`;

const docAdvancedContent = `# Markdown 进阶指南

掌握 **双向链接**、**YAML Front Matter**、**脚注** 与 **自定义提示框**，打造你的第二大脑。

## 双向链接与知识图谱

使用 \`[[文档名称]]\` 即可建立关联：

- [[Markdown 使用指南]]
- [[iOS 开发笔记]]
- [[旅行计划]]

## 高级排版示例

| 语法 | 效果 |
| :--- | :--- |
| \`**粗体**\` | **粗体** |
| \`*斜体*\` | *斜体* |
| \`~~删除线~~\` | ~~删除线~~ |
| \`\\$a^2+b^2=c^2\\$\` | $a^2+b^2=c^2$ |
`;

const docIosDevContent = `# iOS 开发笔记

记录 Swift + SwiftUI + MVVM + SwiftData 架构要点。

## 核心技术栈

- **SwiftUI**：负责导航、文件管理、主题中心、设置界面
- **WKWebView**：负责 Markdown 渲染、CSS 主题应用、Mermaid 与 LaTeX
- **SwiftData**：持久化文档元数据与同步记录

\`\`\`swift
@Observable
final class EditorViewModel {
    var content: String = ""
    var isPreview: Bool = false
}
\`\`\`

关联文档：[[Markdown 使用指南]] · [[Markdown 进阶指南]]
`;

const docTravelContent = `# 旅行计划

## 川西环线 5 日行程

- [x] 预订机票与酒店
- [x] 整理摄影装备清单
- [ ] 确认高反药品与证件

| 日期 | 目的地 | 亮点 |
| :--- | :--- | :--- |
| Day 1 | 成都 → 康定 | 折多山日落 |
| Day 2 | 新都桥 → 塔公 | 雪山草原 |
| Day 3 | 稻城亚丁 | 牛奶海徒步 |

关联：[[Markdown 使用指南]]
`;

function makeDoc(
  partial: Omit<DocumentItem, 'wordCount' | 'sizeBytes' | 'deletedAt' | 'format'> & {
    sizeBytes?: number;
    format?: DocumentItem['format'];
  }
): DocumentItem {
  return {
    ...partial,
    format: partial.format || 'md',
    deletedAt: null,
    wordCount: countWords(partial.content),
    sizeBytes: partial.sizeBytes ?? Math.max(1200, new Blob([partial.content]).size * 16),
  };
}

export const INITIAL_VAULTS: VaultItem[] = [
  {
    id: 'vault-tech',
    name: '技术知识库',
    description: 'Markdown、iOS 开发、主题引擎与工程实践',
    icon: 'book',
    color: '#6c5ce7',
    docCountBase: 56,
    createdAt: daysAgoAt(60, 10, 0),
    updatedAt: todayAt(9, 12),
  },
  {
    id: 'vault-life',
    name: '生活笔记',
    description: '旅行规划、日常随笔、读书与个人复盘',
    icon: 'home',
    color: '#14b8a6',
    docCountBase: 28,
    createdAt: daysAgoAt(50, 10, 0),
    updatedAt: daysAgoAt(1, 18, 30),
  },
  {
    id: 'vault-study',
    name: '学习笔记',
    description: '课程总结、论文摘要、语言学习与思维导图',
    icon: 'grad',
    color: '#5b7cfa',
    docCountBase: 38,
    createdAt: daysAgoAt(45, 10, 0),
    updatedAt: todayAt(14, 20),
  },
];

export const INITIAL_FOLDERS: FolderItem[] = [
  {
    id: 'folder-study',
    name: '学习笔记',
    color: '#3b82f6',
    icon: 'blue',
    vaultId: 'vault-study',
    parentId: null,
    starred: false,
    pinned: true,
    createdAt: daysAgoAt(30, 9, 0),
    updatedAt: todayAt(9, 12),
  },
  {
    id: 'folder-work',
    name: '工作文档',
    color: '#f59e0b',
    icon: 'orange',
    vaultId: 'vault-tech',
    parentId: null,
    starred: false,
    pinned: false,
    createdAt: daysAgoAt(25, 10, 0),
    updatedAt: daysAgoAt(1, 16, 0),
  },
  {
    id: 'folder-life',
    name: '生活随笔',
    color: '#10b981',
    icon: 'green',
    vaultId: 'vault-life',
    parentId: null,
    starred: false,
    pinned: false,
    createdAt: daysAgoAt(20, 11, 0),
    updatedAt: daysAgoAt(2, 20, 15),
  },
];

export const INITIAL_DOCS: DocumentItem[] = [
  makeDoc({
    id: 'doc-guide',
    title: 'Markdown 使用指南',
    content: docGuideContent,
    folderId: 'folder-study',
    vaultId: 'vault-tech',
    tags: ['指南', 'Markdown', '入门'],
    starred: false,
    aliases: ['使用手册', 'Quick Start'],
    thumbnail: './images/alpine-lake.jpg',
    createdAt: daysAgoAt(10, 9, 0),
    updatedAt: todayAt(9, 12),
    openedAt: todayAt(9, 12),
    sizeBytes: 2.4 * 1024 * 1024,
    pinned: true,
  }),
  makeDoc({
    id: 'doc-theme-guide',
    title: '主题使用指南',
    content: docThemeGuideContent,
    folderId: 'folder-work',
    vaultId: 'vault-tech',
    tags: ['主题', '教程'],
    starred: false,
    aliases: ['使用手册', 'Quick Start'],
    thumbnail: './images/alpine-lake.jpg',
    createdAt: daysAgoAt(8, 12, 0),
    updatedAt: todayAt(15, 12),
    openedAt: todayAt(15, 12),
    sizeBytes: 2.1 * 1024 * 1024,
  }),
  makeDoc({
    id: 'doc-typora-import',
    title: 'Typora 主题导入',
    content: docTyporaImportContent,
    folderId: 'folder-work',
    vaultId: 'vault-tech',
    tags: ['主题', 'Typora', 'CSS'],
    starred: false,
    thumbnail: './images/dark-workspace.jpg',
    createdAt: daysAgoAt(6, 15, 0),
    updatedAt: daysAgoAt(1, 20, 30),
    openedAt: daysAgoAt(1, 20, 30),
    sizeBytes: 1.3 * 1024 * 1024,
  }),
  makeDoc({
    id: 'doc-custom-theme',
    title: '自定义主题教程',
    content: docCustomThemeContent,
    folderId: 'folder-study',
    vaultId: 'vault-tech',
    tags: ['主题', '自定义', 'CSS'],
    starred: false,
    thumbnail: './images/misty-dawn.jpg',
    createdAt: daysAgoAt(12, 10, 0),
    updatedAt: daysAgoAt(10, 14, 20),
    openedAt: daysAgoAt(9, 11, 0),
    sizeBytes: 1.8 * 1024 * 1024,
  }),
  makeDoc({
    id: 'doc-advanced',
    title: 'Markdown 进阶指南',
    content: docAdvancedContent,
    folderId: 'folder-study',
    vaultId: 'vault-study',
    tags: ['进阶', '知识库', '双向链接'],
    starred: true,
    starNote: '经常查阅的语法速查表',
    createdAt: daysAgoAt(14, 10, 0),
    updatedAt: todayAt(14, 20),
    openedAt: todayAt(14, 20),
    sizeBytes: 1.1 * 1024 * 1024,
  }),
  makeDoc({
    id: 'doc-ios-dev',
    title: 'iOS 开发笔记',
    content: docIosDevContent,
    folderId: 'folder-work',
    vaultId: 'vault-tech',
    tags: ['iOS', 'SwiftUI', '开发'],
    starred: true,
    starNote: 'MVVM + WKWebView 架构笔记',
    createdAt: daysAgoAt(15, 9, 0),
    updatedAt: daysAgoAt(1, 18, 30),
    openedAt: daysAgoAt(1, 18, 30),
    sizeBytes: 980 * 1024,
  }),
  makeDoc({
    id: 'doc-travel',
    title: '旅行计划',
    content: docTravelContent,
    folderId: 'folder-life',
    vaultId: 'vault-life',
    tags: ['旅行', '生活', '清单'],
    starred: true,
    starNote: '川西环线攻略待办',
    createdAt: daysAgoAt(18, 8, 30),
    updatedAt: daysAgoAt(8, 9, 12),
    openedAt: daysAgoAt(5, 20, 0),
    sizeBytes: 640 * 1024,
  }),
];

export const INITIAL_TEMPLATES: TemplateItem[] = [
  { id: 'tpl-diary', name: '日记', category: '日常', description: '每日记录、情绪与三件感恩小事', icon: '📅', color: '#3b82f6', favorite: true, isBuiltin: true, content: '# 日记 · 2026-12-20\n\n## 今日重点\n- [ ] \n\n## 随想记录\n\n## 今日总结\n' },
  { id: 'tpl-weekly', name: '周报', category: '工作', description: '本周成果、问题风险与下周计划', icon: '📊', color: '#6366f1', favorite: true, isBuiltin: true, content: '# 本周工作周报\n\n## 核心产出\n1. \n\n## 风险与阻碍\n- \n\n## 下周计划\n- [ ] \n' },
  { id: 'tpl-monthly', name: '月报', category: '工作', description: '月度 OKR 复盘与关键指标', icon: '🗓️', color: '#8b5cf6', favorite: false, isBuiltin: true, content: '# 月度复盘报告\n\n## 关键成果\n\n## 数据对比\n| 指标 | 目标 | 实际 |\n| :--- | :---: | :---: |\n| | | |\n' },
  { id: 'tpl-annual', name: '年度总结', category: '日常', description: '年度高光时刻、成长与来年展望', icon: '✨', color: '#f59e0b', favorite: false, isBuiltin: true, content: '# 年度总结\n\n## 年度关键词\n\n## 十大高光时刻\n1. \n\n## 新年目标\n- [ ] \n' },
  { id: 'tpl-study', name: '学习笔记', category: '学习', description: '费曼学习法结构化知识卡片', icon: '📘', color: '#0ea5e9', favorite: true, isBuiltin: true, content: '# 学习笔记\n\n## 核心概念\n\n## 关键要点\n- \n\n## 疑问与延伸\n- [ ] \n' },
  { id: 'tpl-book', name: '读书笔记', category: '学习', description: '书摘、书评与行动启发', icon: '📖', color: '#14b8a6', favorite: false, isBuiltin: true, content: '# 《书名》读书笔记\n\n> 作者： \n\n## 金句摘录\n> \n\n## 我的思考\n' },
  { id: 'tpl-meeting', name: '会议纪要', category: '工作', description: '参会人员、决议与行动项追踪', icon: '🤝', color: '#ec4899', favorite: false, isBuiltin: true, content: '# 会议纪要\n\n- **时间**：\n- **参会人**：\n\n## 讨论议题\n\n## 待办行动项\n- [ ] 负责人：\n' },
  { id: 'tpl-project', name: '项目计划', category: '工作', description: '里程碑、排期与资源矩阵', icon: '🎯', color: '#6c5ce7', favorite: false, isBuiltin: true, content: '# 项目计划书\n\n## 背景与目标\n\n## 里程碑\n- [ ] 阶段一\n- [ ] 阶段二\n' },
  { id: 'tpl-tech', name: '技术文档', category: '开发', description: '架构图、接口规范与实现说明', icon: '💻', color: '#2563eb', favorite: false, isBuiltin: true, content: '# 技术设计文档\n\n## 架构概览\n```mermaid\nflowchart LR\n  A[Client] --> B[Service]\n```\n\n## 关键实现\n' },
  { id: 'tpl-api', name: 'API 文档', category: '开发', description: '请求参数、响应体与错误码说明', icon: '🔌', color: '#0284c7', favorite: false, isBuiltin: true, content: '# API 接口文档\n\n## `GET /api/v1/resource`\n\n| 参数 | 类型 | 必填 | 说明 |\n| :--- | :--- | :---: | :--- |\n| id | string | 是 | 资源 ID |\n' },
  { id: 'tpl-lab', name: '实验报告', category: '学习', description: '实验目的、步骤、数据与结论', icon: '🧪', color: '#10b981', favorite: false, isBuiltin: true, content: '# 实验报告\n\n## 实验目的\n\n## 实验步骤\n1. \n\n## 结果分析\n' },
  { id: 'tpl-course', name: '课程笔记', category: '学习', description: '康奈尔笔记法课堂记录模板', icon: '🎓', color: '#4f46e5', favorite: false, isBuiltin: true, content: '# 课程笔记\n\n- **课程**：\n- **讲师**：\n\n## 课堂要点\n\n## 课后总结\n' },
  { id: 'tpl-travel', name: '旅行计划', category: '生活', description: '行程规划、预算与行李清单', icon: '✈️', color: '#f97316', favorite: false, isBuiltin: true, content: '# 旅行计划\n\n## 行前清单\n- [ ] 证件\n- [ ] 充电宝\n\n## 每日行程\n| 日期 | 景点 | 备注 |\n| :--- | :--- | :--- |\n| Day 1 | | |\n' },
  { id: 'tpl-todo', name: '任务清单', category: '日常', description: '四象限优先待办列表', icon: '✅', color: '#22c55e', favorite: false, isBuiltin: true, content: '# 任务清单\n\n## 重要且紧急\n- [ ] \n\n## 重要不紧急\n- [ ] \n' },
  { id: 'tpl-code', name: '代码开发', category: '开发', description: '开发日志、踩坑与解决方案记录', icon: '🛠️', color: '#475569', favorite: false, isBuiltin: true, content: '# 开发日志\n\n## 问题描述\n\n## 解决方案\n```ts\n// code here\n```\n' },
];

export const INITIAL_SNIPPETS: CodeSnippetItem[] = [
  {
    id: 'snp-1',
    title: 'Mermaid 流程图',
    language: 'mermaid',
    category: '图表',
    note: '快速插入横向流程图',
    favorite: true,
    code: '```mermaid\nflowchart LR\n    A[开始] --> B{条件判断}\n    B -->|是| C[执行]\n    B -->|否| D[结束]\n```',
    createdAt: daysAgoAt(5, 10, 0),
  },
  {
    id: 'snp-2',
    title: 'SwiftUI 视图骨架',
    language: 'swift',
    category: 'iOS',
    note: '标准 SwiftUI View 模板',
    favorite: true,
    code: '```swift\nimport SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        Text("Hello, Markdown Pro")\n    }\n}\n```',
    createdAt: daysAgoAt(4, 15, 0),
  },
  {
    id: 'snp-3',
    title: 'LaTeX 高斯积分',
    language: 'latex',
    category: '公式',
    note: '常用块级数学公式示例',
    favorite: false,
    code: '$$\n\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}\n$$',
    createdAt: daysAgoAt(3, 12, 0),
  },
  {
    id: 'snp-4',
    title: 'Typora 主题变量模板',
    language: 'css',
    category: '主题',
    note: '定义背景、正文和强调色变量',
    favorite: false,
    code: '```css\n:root {\n  --bg-color: #ffffff;\n  --text-color: #24293d;\n  --primary-color: #6c5ce7;\n}\n```',
    createdAt: daysAgoAt(2, 18, 0),
  },
];

export const INITIAL_ATTACHMENTS: AttachmentItem[] = [
  {
    id: 'att-1',
    name: 'alpine-lake.jpg',
    type: 'image',
    sizeBytes: 961014,
    url: './images/alpine-lake.jpg',
    linkedDocIds: ['doc-guide', 'doc-theme-guide'],
    createdAt: daysAgoAt(10, 9, 0),
  },
  {
    id: 'att-2',
    name: 'dark-workspace.jpg',
    type: 'image',
    sizeBytes: 561646,
    url: './images/dark-workspace.jpg',
    linkedDocIds: ['doc-typora-import'],
    createdAt: daysAgoAt(6, 15, 0),
  },
  {
    id: 'att-3',
    name: 'misty-dawn.jpg',
    type: 'image',
    sizeBytes: 588088,
    url: './images/misty-dawn.jpg',
    linkedDocIds: ['doc-custom-theme'],
    createdAt: daysAgoAt(12, 10, 0),
  },
];

export const INITIAL_STATE: AppStateData = {
  docs: INITIAL_DOCS,
  folders: INITIAL_FOLDERS,
  vaults: INITIAL_VAULTS,
  themes: BUILTIN_THEMES,
  templates: INITIAL_TEMPLATES,
  snippets: INITIAL_SNIPPETS,
  attachments: INITIAL_ATTACHMENTS,
  searchHistory: ['主题', 'Typora', 'Markdown', 'iOS'],
  syncLogs: [
    {
      id: 'sync-1',
      timestamp: todayAt(9, 12),
      provider: 'local',
      status: 'success',
      message: '本地离线索引已保存，共 7 篇文档',
    },
    {
      id: 'sync-2',
      timestamp: daysAgoAt(1, 21, 0),
      provider: 'icloud',
      status: 'success',
      message: 'iCloud Drive 同步策略已就绪（离线优先模式）',
    },
  ],
  writingLogs: [
    { date: '2026-12-14', words: 420, minutes: 18 },
    { date: '2026-12-15', words: 680, minutes: 26 },
    { date: '2026-12-16', words: 510, minutes: 20 },
    { date: '2026-12-17', words: 920, minutes: 35 },
    { date: '2026-12-18', words: 750, minutes: 28 },
    { date: '2026-12-19', words: 1120, minutes: 42 },
    { date: '2026-12-20', words: 640, minutes: 24 },
  ],
  activeVaultId: 'vault-tech',
  docVersions: [],
  importHistory: [],
  quickPhrases: [
    { id: 'qp-date', trigger: ';date', label: '当前日期', expansion: '{{date}}', enabled: true },
    { id: 'qp-time', trigger: ';time', label: '当前时间', expansion: '{{time}}', enabled: true },
    { id: 'qp-todo', trigger: ';todo', label: '任务清单', expansion: '- [ ] 待办事项 1\n- [ ] 待办事项 2\n', enabled: true },
    { id: 'qp-meeting', trigger: ';meeting', label: '会议纪要', expansion: '## 会议纪要（{{date}}）\n\n- **主题**：\n- **参会人**：\n\n### 决议与待办\n- [ ] ', enabled: true },
  ],
  annotations: [],
  savedSearches: [
    { id: 'ss-recent', label: '最近 7 天修改', query: '', scope: 'doc', daysRange: 7 },
    { id: 'ss-todo', label: '未完成任务', query: '- [ ]', scope: 'doc', onlyUnfinishedTasks: true },
    { id: 'ss-starred', label: '收藏文档', query: '', scope: 'doc', onlyStarred: true },
  ],
  recentCommands: [],
  openTabs: ['doc-guide', 'doc-theme-guide'],
  dirtyDocIds: [],
  aiProviders: [],
  aiPromptTemplates: BUILTIN_PROMPT_TEMPLATES,
  aiMessages: [],
  aiUsageLogs: [],
  automationRules: DEFAULT_AUTOMATION_RULES,
  automationTasks: [],
  syncBaseHashes: {},
  syncConflicts: [],
  settings: {
    appearance: 'light',
    activeThemeId: 'theme-default',
    lightThemeId: 'theme-default',
    darkThemeId: 'theme-one-dark',
    readingThemeId: 'theme-default',
    codeTheme: 'monokai',
    editorFont: 'SF Mono',
    fontSize: 16,
    lineHeight: 1.6,
    paragraphSpacing: 0.85,
    contentWidth: 'standard',
    autoSave: true,
    autoSaveIntervalSec: 3,
    autoIndent: true,
    bracketMatch: true,
    syntaxHighlight: true,
    defaultEditorMode: 'edit',
    defaultFolderId: 'folder-study',
    defaultFormat: 'md',
    sortBy: 'updatedAt',
    sortOrder: 'desc',
    trashRetentionDays: 30,
    maxVersionsPerDoc: 20,
    dailyWordGoal: 1000,
    readingWpm: 350,
    enableMermaid: true,
    enableLatex: true,
    sanitizeHtml: true,
    splitRatio: 0.5,
    scrollSync: true,
    lineNumbers: true,
    highlightActiveLine: true,
    wordWrap: true,
    tabWidth: 2,
    vimMode: false,
    codeLineNumbers: true,
    codeWordWrap: false,
    hiddenToolbarItems: [],
    pdfSettings: {
      paperSize: 'A4',
      orientation: 'portrait',
      margin: 'normal',
      showHeader: true,
      showFooter: true,
      showPageNumber: true,
      showTitle: true,
      showToc: false,
      fontSize: 14,
    },
    appLockEnabled: false,
    dailyNoteTemplate: '---\ntitle: {{date}} 每日笔记\ntags:\n  - 每日笔记\ndate: {{date}}\n---\n\n# {{date}} {{weekday}}\n\n## 今日重点\n- [ ] \n\n## 记录与灵感\n\n## 今日复盘\n',
    enableRecommendations: true,
    allowRemoteAI: false,
    allowSendFullDoc: false,
    allowSendRagChunks: true,
    allowSendSelection: true,
    saveAIConversations: true,
    saveAIUsageLogs: true,
    activeAIProviderId: null,
    automationEnabled: false,
    spotlightPrivacyHideBody: true,
    deviceName: '我的 iPhone',
    syncPaused: false,
    syncIncludeTrash: true,
    syncProvider: 'local',
    webdavUrl: '',
    webdavUser: '',
    lastSyncedAt: todayAt(9, 12),
    autoBackup: true,
    toolbarOrder: ['H1', 'H2', 'H3', 'B', 'I', 'S', 'quote', 'code', 'codeblock', 'link', 'image', 'ul', 'ol', 'task', 'table', 'math', 'mermaid', 'wiki'],
    customColors: {},
    viewMode: 'fullscreen',
    filesViewLayout: 'list',
    showKeyboardHint: false,
  },
};
