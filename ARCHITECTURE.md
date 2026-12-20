# Markdown Pro — 完整系统架构设计文档

> 版本：V2.0（1:1 交互式 Web / PWA 复刻版）  
> 技术栈：React 18 + TypeScript + Vite + CSS Design Tokens  
> 对标方案：`Markdown_Pro_iOS_完整原型与开发提示词.md`（Section 24 要求）

---

## 1. 完整项目目录结构

```text
e:\MarkDown\
├── index.html                        # PWA 入口与视口配置
├── package.json                      # 依赖与构建脚本
├── tsconfig.json                     # TypeScript 严格模式配置
├── vite.config.ts                    # Vite 构建与本地服务配置
├── ARCHITECTURE.md                   # 本文档（架构设计）
├── README.md                         # 使用说明与运行指南
├── public/
│   ├── favicon.svg                   # Markdown Pro 品牌图标
│   ├── manifest.webmanifest          # PWA 安装清单
│   └── images/                       # 本地离线配图资源
│       ├── alpine-lake.jpg           # 实时预览与搜索缩略图
│       ├── dark-workspace.jpg        # Typora 主题导入缩略图
│       └── misty-dawn.jpg            # 自定义主题教程缩略图
└── src/
    ├── main.tsx                      # 应用入口与样式加载
    ├── App.tsx                       # 三视图外壳（iPhone框 / 全屏自适应 / 原型总览）与路由分发
    ├── types/
    │   └── index.ts                  # 全量数据模型与路由类型定义
    ├── styles/
    │   ├── tokens.css                # 品牌色彩、圆角、阴影与浅/深色 Design Tokens
    │   ├── ios.css                   # iPhone 外壳、状态栏、灵动岛、12 宫格总览样式
    │   └── app.css                   # iOS 原生感组件、编辑器、Markdown 预览、弹窗样式
    ├── utils/
    │   └── format.ts                 # 相对时间、字节、字数/阅读时长、WikiLink/Tag 提取
    ├── data/
    │   ├── themes.ts                 # 12 款原创内置主题 CSS + Typora 示例 CSS
    │   └── seedData.ts               # 1:1 复原原型图的演示文档、文件夹、知识库、15 套模板等
    ├── store/
    │   ├── storage.ts                # LocalStorage 离线持久化与全量 JSON 备份导入/导出
    │   └── AppContext.tsx            # 全局 MVVM/Context 状态管理与 CRUD Actions
    ├── engine/
    │   ├── markdownEngine.ts         # marked + highlight.js + KaTeX + DOMPurify 渲染与大纲引擎
    │   └── typoraEngine.ts           # Typora CSS / ZIP / theme.toml 导入、映射与安全审查引擎
    ├── components/
    │   ├── BrandLogo.tsx             # 紫蓝渐变 M/ 品牌图标
    │   ├── StatusBar.tsx             # iOS 9:41 状态栏与灵动岛
    │   ├── BottomTabBar.tsx          # 五入口底部导航（文件/收藏/知识库/搜索/我的）
    │   ├── NewActionSheet.tsx        # 新建文档底部操作面板（Screen 4）
    │   ├── MarkdownPreview.tsx       # CSS 作用域隔离的实时预览器 + Mermaid 异步渲染
    │   └── OverviewBoard.tsx         # 12 屏原型总览板（可点击直达真实交互）
    └── screens/
        ├── FilesScreen.tsx           # 1. 文件首页 / 全部文件 / 文件夹详情 / 回收站
        ├── EditorScreen.tsx          # 2. Markdown 编辑器 / 3. 实时预览 / 双栏 / 阅读模式
        ├── FavoritesScreen.tsx       # 5. 收藏首页（全部 / 文档 / 文件夹）
        ├── VaultsScreen.tsx          # 6. 知识库 / 知识库详情 / 标签管理
        ├── KnowledgeGraphScreen.tsx  # 7. 可拖拽缩放交互式知识图谱
        ├── SearchScreen.tsx          # 8. 全局搜索与高亮筛选
        ├── ThemeCenterScreen.tsx     # 10. 主题中心 / 11. Typora 导入 / 详情 / 自定义主题
        ├── SettingsScreen.tsx        # 9. 我的设置中心 / 12. 编辑器外观 / 各二级设置页
        └── ToolsScreens.tsx          # 模板中心 / 代码片段 / 附件中心 / 写作统计 / 导出中心
```

---

## 2. 页面导航树

```text
根视图（五入口底部导航）
├── Tab 1: 文件 (files)
│   ├── 全部文件 / 最近打开 / 最近编辑 (all-files)
│   ├── 文件夹详情 (folder-detail)
│   ├── 回收站 (trash)
│   ├── 新建文档 Bottom Sheet (modal)
│   │   ├── 新建 Markdown → 编辑器
│   │   ├── 新建文件夹
│   │   ├── 从模板创建 → 模板中心 (templates)
│   │   ├── 导入文件 (.md / .txt)
│   │   └── 新建知识库
│   └── 编辑器 (editor，支持 edit / preview / split / read)
│       ├── 文档信息与重命名 Sheet
│       ├── 自动目录大纲 Drawer
│       ├── 查找与替换 Bar
│       ├── 切换主题 → 主题中心
│       └── 导出分享 → 导出中心 (export)
├── Tab 2: 收藏 (favorites: 全部 / 文档 / 文件夹)
├── Tab 3: 知识库 (vaults)
│   ├── 知识库详情 (vault-detail)
│   ├── 知识图谱 (knowledge-graph)
│   └── 标签管理 (tags)
├── Tab 4: 搜索 (search: 全部 / 文档 / 标签 / 知识库 + 高级筛选)
└── Tab 5: 我的 (settings)
    ├── 账户与同步 (settings-sync)
    ├── 外观与显示 / 编辑器外观 (settings-appearance)
    │   └── 主题中心 (theme-center: 内置 / Typora / 自定义)
    │       ├── 导入 Typora 主题 (theme-import)
    │       ├── 主题详情与统一测试文档预览 (theme-detail)
    │       └── 自定义主题编辑器 (theme-custom)
    ├── 编辑器设置 (settings-editor) → 代码片段中心 (snippets)
    ├── 文件管理 (settings-files) → 附件中心 (attachments) / 回收站
    ├── 导入与导出 (settings-io) → 导出中心 / 模板中心
    ├── 写作设置 (settings-writing) → 写作统计 (stats)
    ├── 高级功能 (settings-advanced: Mermaid / LaTeX / 安全过滤)
    ├── 隐私与安全 (settings-privacy: 应用锁 / 备份恢复 / 重置)
    └── 关于应用 (settings-about)
```

---

## 3. 数据库 / 本地持久化设计

本地优先持久化（Web 版存储于 `localStorage` 键 `markdown_pro_state_v2`，原生 iOS 对应 SwiftData `@Model`）：

| 实体 | 关键字段 | 对应 iOS SwiftData 方案 |
| :--- | :--- | :--- |
| `DocumentItem` | `id, title, content, folderId, vaultId, tags[], starred, format, createdAt, updatedAt, openedAt, deletedAt, wordCount, sizeBytes` | `@Model DocumentEntity` + FileManager `.md` 文件 |
| `FolderItem` | `id, name, color, icon, vaultId, parentId, starred, pinned` | `@Model FolderEntity` |
| `VaultItem` | `id, name, description, icon, color` | `@Model VaultEntity` |
| `MarkdownTheme` | `id, name, displayName, source, appearance, css, rawCss, tomlMeta, previewColors, compatibilityReport` | `@Model ThemeEntity` + 主题资源沙箱目录 |
| `TemplateItem` | `id, name, category, description, icon, content, favorite, isBuiltin` | `@Model TemplateEntity` |
| `CodeSnippetItem` | `id, title, language, category, code, note, favorite` | `@Model SnippetEntity` |
| `AttachmentItem` | `id, name, type, sizeBytes, url, linkedDocIds[]` | `@Model AttachmentEntity` + Attachments/ |
| `SyncLogItem` | `id, timestamp, provider, status, message` | `@Model SyncLogEntity` |
| `WritingLogEntry` | `date, words, minutes` | `@Model WritingStatEntity` |
| `AppSettings` | 外观、主题 ID、字体、字号、行距、代码主题、自动保存、Mermaid/LaTeX/安全开关、同步配置、视图模式 | `UserDefaults` / `@AppStorage` |

---

## 4. 核心模块架构

1. **状态与业务层（`AppContext`）**：统一管理路由栈、文档 CRUD、撤销/重做、回收站恢复、知识库、主题导入与应用、搜索历史、同步日志与备份恢复。
2. **Markdown 渲染引擎（`markdownEngine.ts`）**：基于 `marked` 构建 GFM 解析管线，扩展 `[[WikiLinks]]`、Callout 提示框、KaTeX 公式、代码高亮与 copy 按钮、双向同步任务复选框索引、Mermaid 异步 SVG 渲染，以及 `DOMPurify` XSS 净化。
3. **Typora 主题兼容引擎（`typoraEngine.ts`）**：支持 `.css`、`.zip`、`.typora-theme` 与 `theme.toml` 解析；自动执行选择器映射、CSS 变量提取、浅/深色识别、安全策略拦截与兼容度评分。
4. **作用域隔离渲染层（`MarkdownPreview.tsx`）**：为每个主题生成唯一 `.mp-theme-scope-<id>` 前缀，保证导入的第三方主题样式绝不污染应用导航栏与按钮。

---

## 5. 第三方依赖清单及许可证

| 依赖 | 版本 | 用途 | 许可证 |
| :--- | :--- | :--- | :--- |
| `react` / `react-dom` | ^18.3.1 | UI 组件框架 | MIT |
| `lucide-react` | ^0.475.0 | 矢量线性图标库（对标 SF Symbols） | ISC |
| `marked` | ^15.0.7 | Markdown GFM 解析器 | MIT |
| `dompurify` | ^3.2.4 | HTML 安全净化防 XSS | Apache-2.0 / MPL-2.0 |
| `highlight.js` | ^11.11.1 | 多语言代码语法高亮 | BSD-3-Clause |
| `katex` | ^0.16.21 | LaTeX 数学公式离线排版 | MIT |
| `mermaid` | ^11.4.1 | 流程图/时序图/类图渲染 | MIT |
| `jszip` | ^3.10.1 | `.zip` / `.typora-theme` 解压与全库打包导出 | MIT |

所有 12 款内置主题（Default、One Dark、GitHub、Dracula 等）样式均为本项目原创编写，不含未经授权的第三方专有主题文件。

---

## 6. Typora 主题兼容技术方案

1. **文件识别与解压**：自动识别 `.css`、`.zip`、`.typora-theme` 及包内 `theme.toml` 元数据。
2. **安全审查**：移除 `javascript:`、`expression()`、`behavior:`、`<script>` 与外部 `@import http(s)` 请求，避免隐私泄露或样式注入。
3. **选择器映射**：
   - `#write` → `.mp-md-render`
   - `.md-fences` / `.CodeMirror` → `.mp-md-render pre`
   - `.md-inline-math` → `.mp-md-render .katex`
   - `.md-task-list-item` → `.mp-md-render li.task-list-item`
   - `:root` / `html, body` → `.mp-md-render`
4. **降级与报告**：自动识别桌面端独有选择器（sidebar/megamenu/titlebar）、替换 `position: fixed`、扫描本地 `url()` 缺失资源，并输出可视化兼容度报告。

---

## 7. 分阶段开发计划与完成状态

- [x] **阶段 1**：工程骨架、Design Tokens、离线配图与文件管理（首页/全部/文件夹/回收站）
- [x] **阶段 2**：Markdown 编辑器（语法着色、行号、撤销/重做、快捷工具栏、查找替换、大纲）与实时预览（任务同步、图片灯箱、公式、代码复制、Mermaid）
- [x] **阶段 3**：主题中心（12 款原创内置主题 + Typora CSS/ZIP 导入兼容引擎 + 统一测试文档 + 自定义主题）
- [x] **阶段 4**：知识库、双向链接、标签管理与可拖拽缩放交互式知识图谱
- [x] **阶段 5**：收藏系统、全局搜索（关键词高亮、缩略图卡片、高级筛选、搜索历史）
- [x] **阶段 6**：设置中心 9 大分类与编辑器外观、模板中心（15 套）、代码片段、附件中心、写作统计、导入导出（MD/TXT/HTML/PDF/ZIP）与备份恢复
- [x] **阶段 7**：三视图外壳（iPhone 手机框预览 / 全屏移动端自适应 / 12 屏原型总览板）

---

## 8. 验收标准自查

- [x] 所有 12 张原型图页面均 1:1 复原且真实可交互，无空白占位页
- [x] 编辑内容与复选框状态实时持久化，刷新浏览器不丢失
- [x] 导入 `.css` / `.zip` / `.typora-theme` 后立即解析、生成兼容性报告并在预览与导出中实际生效
- [x] 主题预览与文档预览使用同一 `MarkdownPreview` 隔离渲染引擎，显示完全一致
- [x] 文档删除先进入回收站，支持一键恢复与彻底删除
- [x] 全量 JSON 备份导出与恢复真实可用
