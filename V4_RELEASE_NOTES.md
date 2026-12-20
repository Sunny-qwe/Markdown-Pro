# Markdown Pro V4.0 专业创作版 — 完成清单与说明

> 基座：Capacitor 7 + React 18 + TypeScript + Vite 6（沿用 V3.0 数据结构并无缝迁移）  
> 分发：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`

## 一、V4.0 功能状态总表

| 模块 | 状态 | 关键实现位置 |
| :--- | :--- | :--- |
| 多标签页管理（新增/切换/关闭单个/关闭其他/关闭全部/拖动排序/未保存标识/恢复会话） | ✅ 已完成并构建通过（待真机手感验证） | `AppContext.tsx`, `EditorScreen.tsx` |
| 分屏编辑（仅编辑 / 仅预览 / 上下分屏 / 左右分屏 / **可拖动分屏比例** / 滚动同步） | ✅ 已完成并构建通过（待真机手感验证） | `EditorScreen.tsx`, `app.css` |
| 中文输入法保护 (`compositionstart/end`) | ✅ 已完成 | `EditorScreen.tsx` |
| 专业编辑器（行号 / 当前行高亮 / 括号自动补全 / 自动换行 / Tab 宽度 2 或 4） | ✅ 已完成 | `EditorScreen.tsx`, `SettingsScreen.tsx` |
| 可自定义快捷工具栏（18 个按钮显示/隐藏 + 恢复默认） | ✅ 已完成 | `EditorScreen.tsx`, `SettingsScreen.tsx` |
| 基础 Vim 编辑模式（默认关闭；`NORMAL/INSERT/VISUAL` 状态pill，`Esc/i/a/v/h/j/k/l/w/b/dd/yy/p/u`） | ✅ 已完成（仅限基础命令，高级 `:ex` 命令未伪装） | `EditorScreen.tsx` |
| 数学公式渲染（KaTeX 行内/块级 + 语法错误友好提示） | ✅ 已完成 | `markdownEngine.ts` |
| Mermaid 图表增强（放大模态框 / 导出 SVG / 导出 PNG / 错误提示） | ✅ 已完成 | `markdownEngine.ts`, `MarkdownPreview.tsx` |
| 代码块增强（语言与行数头 / 行号 / **复制不含行号** / 折叠展开 / 自动换行 / 全屏模态） | ✅ 已完成 | `markdownEngine.ts`, `MarkdownPreview.tsx` |
| 文档大纲与导航（H1-H6 搜标题 / 当前行高亮 / 精确跳转 / 返回顶部） | ✅ 已完成 | `EditorScreen.tsx` |
| 专业查找替换（大小写 `Aa` / 全字 `ab` / 正则 `.*` 错误提示 / 匹配计数 / 上下一个 / 单个与全部替换） | ✅ 已完成 | `EditorScreen.tsx` |
| 专业 PDF 导出与预览（A4/A5/Letter、纵横方向、页边距、标题、TOC、页眉页脚、字号、长代码自动换行、`<iframe>` 导出前预览） | ✅ 已完成（调起 iOS 系统打印另存 PDF） | `ToolsScreens.tsx`, `markdownEngine.ts` |
| 编辑器设置中心 | ✅ 已完成 | `SettingsScreen.tsx` |
| Word (`.docx`) 原生离线导出 | ✅ 已完成并通过 OOXML/XML 校验（支持标题/粗斜删除线/任务列表/引用/代码块/表格/超链接/本地图片/页眉页脚页码；公式与 Mermaid 以源码块安全降级） | `src/engine/docxEngine.ts`, `ToolsScreens.tsx` |

## 二、数据兼容与迁移

- `loadAppState()` 对 V2/V3 既有 `localStorage` 数据自动补齐 `openTabs`、`dirtyDocIds`、`splitRatio`、`pdfSettings`、`vimMode`、`hiddenToolbarItems` 等默认值，**不破坏已有文档、附件、历史版本与自定义主题**。
- 所有新增能力均为 **100% 离线可用**，无任何受限 Apple Entitlements。
