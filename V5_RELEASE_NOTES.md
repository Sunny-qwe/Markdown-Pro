# Markdown Pro V5.0 个人知识库版 — 审计与发布说明

> 基座：Capacitor 7 + React 18 + TypeScript + Vite 6（完整保留 V2/V3/V4.1 所有能力与数据）  
> 分发：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`

## 一、V5.0 功能完成状态表

| 模块 | 状态 | 关键实现位置 |
| :--- | :--- | :--- |
| 知识库与空间管理（新建/归档/恢复归档/不静默删除文档） | ✅ 已完成并通过构建验证 | `VaultsScreen.tsx`, `AppContext.tsx` |
| 双向链接 4 种语法（`[[文档]]`、`[[文档|别名]]`、`[[文档#标题]]`、`[[文档#标题|文字]]`） | ✅ 已完成并通过单元测试 | `src/engine/pkmEngine.ts` |
| 编辑器实时 `[[` 自动补全（支持标题 + 别名搜索） | ✅ 已完成 | `EditorScreen.tsx` |
| 点击不存在双链一键创建 / 同名文档消歧提示 | ✅ 已完成 | `EditorScreen.tsx` |
| 重命名自动同步更新全库 `[[引用]]` | ✅ 已完成并通过单元测试 | `pkmEngine.ts`, `AppContext.tsx` |
| 真实反向引用（Backlinks）面板（来源/数量/上下文摘要/跳转） | ✅ 已完成 | `pkmEngine.ts`, `EditorScreen.tsx` |
| 相关文档推荐（100% 本地可解释，标注「系统建议」，可关闭） | ✅ 已完成 | `pkmEngine.ts`, `EditorScreen.tsx`, `SettingsScreen.tsx` |
| 知识图谱升级（全局 / 当前空间 / 局部关系 / 隐藏孤立 / 标签节点 / 入出链分色 / 搜索定位 / 图例） | ✅ 已完成（基于真实文档与真实双链） | `KnowledgeGraphScreen.tsx` |
| 标签高级管理（重命名 / 合并去重 / 移除 / 相似标签建议需确认） | ✅ 已完成 | `VaultsScreen.tsx`, `AppContext.tsx` |
| 文档别名（Front Matter + 属性面板 + 搜索检索 + 双链解析） | ✅ 已完成 | `EditorScreen.tsx`, `SearchScreen.tsx` |
| 每日笔记（本地时区 `YYYY-MM-DD` / 防重复 / 自定义模板 / 日历标点 / 时间线） | ✅ 已完成并通过单元测试 | `DailyNotesScreen.tsx`, `pkmEngine.ts` |
| 知识库健康检查 & 失效链接 & 孤立文档 & 重复标题 | ✅ 已保留并可用 | `AdvancedScreens.tsx` |
| 回收站增强（清空前显示数量并二次确认，恢复保留 ID 与标签） | ✅ 已完成 | `FilesScreen.tsx`, `AppContext.tsx` |
| 真实离线 Word (`.docx`) / PDF / HTML / MD / ZIP 导出 | ✅ 完整保留 V4.1 | `docxEngine.ts`, `ToolsScreens.tsx` |

## 二、离线与隐私保障

- 所有双链解析、反向引用、图谱计算、标签合并与关系推荐均 **100% 本地离线执行**，绝不上传任何用户笔记内容。
- 既有 `localStorage` 数据会自动平滑迁移，无需手动导出或重置。
- 所有新增能力零受限 Apple Entitlements，自签 `.ipa` 即可完整使用。
