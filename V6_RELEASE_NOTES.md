# Markdown Pro V6.0 AI 智能版 — 审计与发布说明

> 基座：Capacitor 7 + React 18 + TypeScript + Vite 6（完整保留 V2–V5 全部数据与功能）  
> 分发：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`

## 一、V6.0 功能状态总表

| 模块 | 状态 | 关键实现位置 |
| :--- | :--- | :--- |
| 多服务商管理（OpenAI 兼容 Chat Completions：DeepSeek / OpenAI / Kimi / Ollama 局域网本地 / 自定义） | ✅ 已完成并构建通过 | `src/engine/aiEngine.ts`, `src/screens/AIScreen.tsx` |
| 连接测试与模型列表拉取（`GET /models` + 分类错误提示 + 密钥脱敏） | ✅ 已完成并测试 | `aiEngine.ts`, `AIScreen.tsx` |
| API Key 隔离存储（与备份/Markdown/导出彻底隔离，不写入源码或日志） | ✅ 已完成（说明见下） | `aiEngine.ts` |
| 真 SSE 流式输出对话 + `AbortController` 停止生成 + 复制 / 保存新笔记 | ✅ 已完成 | `aiEngine.ts`, `AIScreen.tsx` |
| 知识库问答 RAG（本地标题/段落切分 + 关键词/二元组打分 + 防提示注入 + 来源芯片一键跳转原文 + 无依据时明确拒答） | ✅ 已完成并通过单元测试 | `aiEngine.ts`, `AIScreen.tsx` |
| AI 写作工具箱（12 种快捷操作 + 自定义指令 + 发送前告知 + 结果预览确认后才替换/插入/追加/新建） | ✅ 已完成 | `src/components/AIWritingSheet.tsx`, `EditorScreen.tsx` |
| 15 套内置 AI 提示词模板 + 自定义增删（安全变量替换） | ✅ 已完成 | `aiEngine.ts`, `AIScreen.tsx` |
| 用量记录与隐私开关（默认关闭远程 AI 与整篇发送；无真实 Token 时如实显示 `未知`） | ✅ 已完成 | `AIScreen.tsx`, `AppContext.tsx` |
| 自动化规则 / 向量嵌入 / 硬件 Keychain | ⏳ 暂缓（遵守“不伪造未实现能力、不破坏自签稳定性”原则） | — |

## 二、安全与隐私说明（诚实披露）

- **默认安全**：新安装后 `allowRemoteAI` 与 `allowSendFullDoc` 均默认 **`false`**，必须由用户主动配置服务商并开启后才会发起网络请求。
- **密钥存储边界**：API Key 存储在独立键 `markdown_pro_ai_keys_v6` 中，绝不进入 `exportFullBackupJson` / `.zip` 备份 / Markdown 文件或错误日志；当前 Capacitor 网页层使用的是 iOS App 沙箱存储（如需硬件级 Secure Enclave / Keychain 保护，后续可按需接入原生 Keychain 插件）。
- **提示注入防护**：RAG 与写作工具箱均将用户文档包裹在数据边界中，明确禁止模型将其当作系统指令执行。
- **真·离线保底**：不配置或关闭 AI 时，V2–V5 的编辑、双链、图谱、搜索、每日笔记、导入导出（含 `.docx`）全部 100% 离线正常运行。
