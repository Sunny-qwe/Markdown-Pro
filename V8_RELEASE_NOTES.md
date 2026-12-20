# Markdown Pro V8.0 云端与多端同步版 — 审计与能力边界说明

> 基座：Capacitor 7 (`CapacitorHttp` 原生直连) + React 18 + TypeScript + Vite 6  
> 分发：GitHub Actions `macos-15` 编译未签名 `MarkdownPro-unsigned.ipa`

## 一、已真实实现且零已知 Bug 的功能

| 模块 | 状态 | 说明与文件位置 |
| :--- | :--- | :--- |
| 离线优先架构 + 同步队列计数器 | ✅ 已完成并通过测试 | 基于内容哈希（`computeContentHash`）与 `syncBaseHashes` 基线推导真实待同步数 |
| **WebDAV 真实多端同步后端**（坚果云 / Nextcloud / OwnCloud / 群晖/威联通 NAS） | ✅ 已完成并通过模拟双端测试（真机填写账号后待实测） | `src/engine/syncEngine.ts`, `src/screens/SyncCenterScreen.tsx`；已开启 `CapacitorHttp` 绕开 iOS WKWebView CORS |
| **三方冲突检测与安全解决**（绝对禁止静默覆盖） | ✅ 已完成并通过双设备并发模拟测试 | 支持 `modify-vs-modify` / `delete-vs-modify` 检测、逐行 Diff 对比、**保留双方版本（默认推荐） / 保留本地 / 采纳远端** |
| **删除标记（Tombstone）** | ✅ 已完成并通过测试 | 远端已删且本地未修改时安全软删；本地已修改时触发冲突而非静默丢失 |
| 设备身份管理 + 密码隔离存储 + 日志脱敏 | ✅ 已完成 | WebDAV 密码存于独立 `markdown_pro_sync_cred_v8`，绝不进入备份、导出或日志 |
| 暂停 / 恢复同步 + 回收站同步范围开关 | ✅ 已完成 | `SyncCenterScreen.tsx` |
| 备份恢复前自动保护快照 + 一键回滚 | ✅ 已完成 | `AppContext.tsx` (`preRestoreSnapshotJson` / `rollbackPreRestoreSnapshot`) |
| 完整 `.zip` 归档备份与完整性校验 | ✅ 沿用 V3.0 并增强 | `storage.ts` |

## 二、明确**无法在当前环境实现**（不伪造）的功能及原因

| 功能 | 无法实现的原因 | 可靠替代方案 |
| :--- | :--- | :--- |
| iCloud Drive / CloudKit 原生同步 | 免费 Apple ID / 普通自签证书不支持 iCloud Entitlements，强行启用会导致 `.ipa` 签不上或闪退 | 使用本版 **WebDAV（坚果云/NAS）** + iOS **「文件」App 镜像** |
| 自建账号系统（注册/登录/服务端撤权/配额/限流） | 需要独立购买云服务器、域名、HTTPS 证书和数据库并长期运维 | 使用你自己的坚果云 / Nextcloud / NAS WebDAV |
| Web 在线只读/编辑端与公共分享链接 | 需要独立云端部署与后端鉴权服务 | 现有 React+Vite 工程可单独部署至 Vercel/Cloudflare Pages 做离线 PWA |
| 端到端加密（E2EE） | 按安全约束，未经独立审计和完备密钥恢复体系设计不得伪称 E2EE | 当前使用 **HTTPS/TLS 传输 + 密钥隔离 + 日志脱敏** |
| iOS 后台持续静默实时同步 | iOS 省电调度严格限制后台常驻，任何 App 都无法保证 | 支持 **手动立即同步** 与前台使用，绝不承诺后台准时 |
| 两台真机联网并发实测 | 当前 Windows 构建环境无两台真机和你的 WebDAV 账号 | 已用自动化双设备三方同步模拟测试覆盖全部状态机 |
