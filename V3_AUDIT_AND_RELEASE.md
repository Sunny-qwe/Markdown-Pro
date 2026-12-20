# Markdown Pro V3.0 — 代码审计与升级报告

> 当前架构：React 18 + TypeScript + Vite 6 + **Capacitor 7 (iOS WKWebView)**  
> 分发方式：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`，支持自签安装

## 一、V2.0 审计与 V3.0 升级状态总览

| 模块 | V2.0 状态 | V3.0 状态 | 关键文件位置 |
| :--- | :--- | :--- | :--- |
| Markdown 新建/编辑/保存/自动保存/回收站 | ✅ 已实现且可用 | ✅ 保留并增强（表格对齐、自动续写、智能粘贴） | `src/screens/FilesScreen.tsx`, `EditorScreen.tsx`, `AppContext.tsx` |
| 文件 App 导出与分享 | ✅ Capacitor Filesystem + Share | ✅ 保持可用 | `src/services/nativeBridge.ts`, `ToolsScreens.tsx` |
| 外部多文件 & ZIP 批量导入 | ⚠️ 仅单文件 `.md/.txt` | ✅ 已实现（预检报告、Zip Slip 防护、目录保留、重名策略、导入历史） | `src/engine/importEngine.ts`, `src/screens/ImportCenterScreen.tsx` |
| HTML / DOCX / RTF / PDF 格式转换 | ❌ 未实现 | ✅ 已实现（HTML/DOCX/RTF 结构化转换；PDF 离线文本流提取并诚实提示扫描件） | `src/engine/importEngine.ts` |
| 相对图片路径修复 | ❌ 未实现 | ✅ 已实现（保留远程 URL，自动修复本地引用并提示缺失） | `src/engine/importEngine.ts` |
| 文档版本历史与 Diff | ❌ 未实现 | ✅ 已实现（手动/自动快照、恢复前保护备份、逐行 LCS Diff） | `src/engine/diffEngine.ts`, `src/screens/AdvancedScreens.tsx` |
| 全局命令面板 (⌘K) | ❌ 未实现 | ✅ 已实现（搜索、最近使用、一键跳转与插入） | `src/components/CommandPaletteModal.tsx` |
| 快捷短语扩展 | ❌ 未实现 | ✅ 已实现（`;date` / `;time` / `;todo` / `;meeting` 及自定义） | `src/screens/AdvancedScreens.tsx`, `EditorScreen.tsx` |
| YAML Front Matter 可视化编辑 | ❌ 未实现 | ✅ 已实现（严格保留所有未知自定义字段） | `src/engine/diffEngine.ts`, `EditorScreen.tsx` |
| 全局任务中心 | ❌ 未实现 | ✅ 已实现（跨文档汇总、双向勾选同步、截止日期/优先级解析） | `src/screens/AdvancedScreens.tsx` |
| 图片与附件中心 | ⚠️ 仅静态预览 | ✅ 已实现（上传、Canvas 自动压缩、搜索、未引用筛选、安全删除防误删、复制引用） | `src/screens/ToolsScreens.tsx` |
| 高级搜索 | ✅ 基础全文搜索 | ✅ 已升级（代码块搜索、保存筛选、时间范围、`-排除词`、未完成任务筛选） | `src/screens/SearchScreen.tsx` |
| 知识库健康检查 & 反向链接 | ❌ 未实现 | ✅ 已实现（健康分、失效双链、孤立文档、重复标题、反向引用统计） | `src/screens/AdvancedScreens.tsx` |
| 阅读批注、书签与系统朗读 | ❌ 未实现 | ✅ 已实现（书签、`speechSynthesis` 朗读、批注变更追踪/待修复预警） | `src/screens/EditorScreen.tsx` |
| 完整归档备份与存储管理 | ⚠️ 仅 JSON | ✅ 已升级（`.zip` 含 manifest/docs/themes/state + 校验预览后恢复） | `src/store/storage.ts`, `src/screens/AdvancedScreens.tsx` |
| Typora 主题兼容引擎 | ✅ 已实现且可用 | ✅ 保留并支持从导入中心直接分流 | `src/engine/typoraEngine.ts`, `ThemeCenterScreen.tsx` |
| Share Extension / 小组件 / iCloud | 🚫 自签证书受限 | 🚫 故意不设为硬依赖（采用 `UIFileSharingEnabled` + 文件 App + WebDAV 备用方案） | `ios/App/App/Info.plist` |
| WebDAV 真网络同步 / AI 云端 API / Face ID 生物识别插件 | ⏳ 占位/未接真实后端 | ⏳ 待按需接入（不伪装为已完成） | `src/screens/SettingsScreen.tsx` |

## 二、真机自签注意事项

- 所有新增能力均 **离线可用、无受限 Entitlements**，不破坏既有 `v2` 数据结构（`loadAppState` 自动平滑迁移）。
- 建议升级或重签前在「**我的 → 隐私与安全 → 存储管理与完整归档备份 (.zip)**」导出一份 `.zip` 归档。
- PDF 文本提取在纯离线环境中仅支持未压缩文本流；扫描版 PDF 会给出清晰提示而不会产生乱码。
