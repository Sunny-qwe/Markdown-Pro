# Markdown Pro V7.0 自动化与 iOS 系统集成版 — 审计与发布说明

> 基座：Capacitor 7 + React 18 + TypeScript + Vite 6（完整保留 V2–V6 全部数据与功能）  
> 分发：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`

## 一、V2–V6 回归审计与 Bug 修复

开发 V7.0 前已执行全部引擎回归测试：
- ✅ `pkmEngine.ts`（7/7 单测通过）
- ✅ `aiEngine.ts`（6/6 单测通过）
- ✅ `docxEngine.ts`（压力测试 `.docx` 21 个 XML/rels 文件全部合法、中文与内嵌 PNG 正常）
- ✅ `importEngine.ts` / `diffEngine.ts` / `typoraEngine.ts` 回归测试全部通过
- 🐛 **修复 2 处真实小缺陷**：
  1. `EditorScreen.tsx` 重命名对话框在清空输入框时无法删除最后一个字符（已改为打开时初始化 `renameDraft`）。
  2. `ToolsScreens.tsx` 导出页面当 `activeDocId` 指向回收站文档时的兜底选择逻辑。

## 二、V7.0 功能完成状态表

| 模块 | 状态 | 关键实现位置 |
| :--- | :--- | :--- |
| `markdownpro://` URL Scheme 注册与 `@capacitor/app` 原生监听 | ✅ 已完成并通过单元测试（真机冷启动待实测） | `ios/App/App/Info.plist`, `src/engine/automationEngine.ts`, `src/App.tsx` |
| Deep Link 安全校验（禁止危险操作、禁止传密钥、长度限制） | ✅ 已完成并通过单元测试 | `automationEngine.ts` |
| 快速捕获 & 收集箱 (Inbox) | ✅ 已完成 | `src/screens/AutomationScreen.tsx`, `AppContext.tsx` |
| 自动化规则中心（**默认全部关闭**、手动运行、独立启停、新建/删除） | ✅ 已完成 | `AutomationScreen.tsx`, `AppContext.tsx` |
| 任务执行记录中心（记录成功/失败、一键清空不删笔记） | ✅ 已完成 | `AutomationScreen.tsx` |
| 外接键盘快捷键（`⌘N / ⌘K / ⌘P / ⌘S / ⌘F / ⌘Shift+D`） | ✅ 已完成 | `src/App.tsx`, `AutomationScreen.tsx` |
| 快捷指令调用说明（使用 iOS「打开 URL」动作调用 `markdownpro://`） | ✅ 已完成 | `AutomationScreen.tsx` |
| Widget / Share Extension / App Groups / Core Spotlight / Universal Links | 🚫 受自签证书/域名限制（未强加为硬依赖，确保主 App 自签零失败） | — |

## 三、自签 `.ipa` 兼容性

- 无任何受限 Apple Entitlements（无 App Groups / 无 iCloud / 无多余 Extension Target）。
- `Info.plist` 新增 `CFBundleURLTypes` (`markdownpro`) 与 `UIFileSharingEnabled` 完全兼容免费 Apple ID 自签（Sideloadly / AltStore / SideStore / 轻松签 / TrollStore）。
