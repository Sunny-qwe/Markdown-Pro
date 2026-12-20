# Markdown Pro — Windows 云端打包与 iPhone 自签安装指南

本工程已完成 **Capacitor 7 iOS 自签版改造**：
- 已移除桌面演示外壳、假灵动岛状态栏、假 Home Bar 与模拟软键盘，默认真机全屏运行。
- 已修复 `vite.config.ts` (`base: './'`) 与所有离线图片相对路径（`./images/...`）。
- 已适配 iPhone `env(safe-area-inset-*)` 安全区、动态视口 `100dvh` 与原生键盘避让。
- 已接入 `@capacitor/filesystem` / `@capacitor/share` / `@capacitor/keyboard` / `@capacitor/status-bar`，导出 `.md` / `.txt` / `.html` / `.css` / `.zip` / 全量备份 JSON 均直接调起 iOS 系统分享面板。
- 已关闭受限的 iCloud / CloudKit Entitlements（避免免费 Apple ID / 自签工具报错），并开启 **`UIFileSharingEnabled`**，所有文档自动镜像至 iPhone **「文件 → 我的 iPhone → Markdown Pro」**。

---

## 第一步：推送到 GitHub 生成未签名 `.ipa`

> 因为 Windows 无法直接运行 Xcode，我们已内置 GitHub Actions 云端 macOS 编译工作流：`.github/workflows/build-ios-ipa.yml`。

```bash
cd e:\MarkDown
git init
git add .
git commit -m "chore: capacitor ios sideload ready"
git branch -M main
git remote add origin https://github.com/你的用户名/markdown-pro.git
git push -u origin main
```

推送完成后：
1. 打开你的 GitHub 仓库 → 点击 **Actions**。
2. 等待 **Build Unsigned iOS IPA** 运行完成（约 3~6 分钟）。
3. 进入该次运行页面，在 **Artifacts** 区域下载 **`MarkdownPro-unsigned-ipa`**。
4. 解压得到 **`MarkdownPro-unsigned.ipa`**。

---

## 第二步：自签安装到 iPhone（任选一种）

| 工具 | 适用环境 | 说明 |
| :--- | :--- | :--- |
| **Sideloadly** | Windows / Mac | 推荐。数据线连手机，拖入 `.ipa`，填 Apple ID 点击 Start（每 7 天续签一次） |
| **AltStore / SideStore** | Windows / iPhone | 支持局域网 / 本机无线自动续签 |
| **轻松签 (ESign) / 全能签** | iPhone 端 | 若你有个人/企业 P12 证书，直接导入 `.ipa` 签名安装 |
| **TrollStore (巨魔)** | 指定系统版本 | 无需签名与续签，直接永久安装 |

安装完成后首次打开若提示「未受信任的开发者」：
- 前往 iPhone **设置 → 通用 → VPN 与设备管理 → 开发者 App → 信任**。

---

## 常见问题

1. **打开后怎么导入/备份本地 Markdown？**
   - 直接打开 iPhone 自带「**文件**」App → **我的 iPhone → Markdown Pro**，可以看到镜像的 `MarkdownPro/` 与 `Backups/` 目录。
2. **如何在手机上导出 PDF？**
   - 在编辑器点击右上角 `…` → **导出 PDF / HTML / MD** → 选择 **导出 PDF**，在弹出的 iOS 分享面板点击 **打印**，再双指缩放预览图即可保存或分享 PDF。
3. **修改了前端代码如何更新 `.ipa`？**
   - 本地跑完 `npm.cmd run build` 确认无报错后 `git push`，GitHub Actions 会自动打出新版 `.ipa`。
