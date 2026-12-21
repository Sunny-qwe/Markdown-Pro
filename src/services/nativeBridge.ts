import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';

export const isNativeIOS = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

export const isNativePlatform = (): boolean => Capacitor.isNativePlatform();

/**
 * Track live iOS/Web keyboard height into CSS variables (--mp-kb-height, data-kb-open)
 * so fixed bottom sheets and modals always stay cleanly above the soft keyboard.
 */
let kbTrackerInstalled = false;
function installKeyboardHeightTracker(): void {
  if (kbTrackerInstalled || typeof window === 'undefined') return;
  kbTrackerInstalled = true;

  let lastWidth = window.innerWidth;
  let baselineInnerHeight = window.innerHeight;
  let nativeKbHeight = 0;

  const applyKbHeight = () => {
    const root = document.documentElement;
    // Reset baseline height if device rotated / resized horizontally
    if (Math.abs(window.innerWidth - lastWidth) > 20) {
      lastWidth = window.innerWidth;
      baselineInnerHeight = window.innerHeight;
    } else if (nativeKbHeight === 0 && window.innerHeight > baselineInnerHeight) {
      baselineInnerHeight = window.innerHeight;
    }

    const vv = window.visualViewport;
    const vvInset = vv ? Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop))) : 0;
    const windowShrank = Math.max(0, baselineInnerHeight - window.innerHeight);
    const nativeOffset = nativeKbHeight > 0 ? Math.max(0, nativeKbHeight - windowShrank) : 0;
    const effective = Math.max(vvInset, nativeOffset);

    root.style.setProperty('--mp-kb-height', `${effective}px`);
    root.setAttribute('data-kb-open', effective > 40 || nativeKbHeight > 40 ? 'true' : 'false');
  };

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', applyKbHeight);
    window.visualViewport.addEventListener('scroll', applyKbHeight);
  }
  window.addEventListener('resize', applyKbHeight);

  if (Capacitor.isNativePlatform()) {
    void Keyboard.addListener('keyboardWillShow', (info) => {
      nativeKbHeight = Math.max(0, Math.round(info.keyboardHeight || 0));
      applyKbHeight();
    }).catch(() => {});
    void Keyboard.addListener('keyboardDidShow', (info) => {
      nativeKbHeight = Math.max(0, Math.round(info.keyboardHeight || 0));
      applyKbHeight();
    }).catch(() => {});
    void Keyboard.addListener('keyboardWillHide', () => {
      nativeKbHeight = 0;
      applyKbHeight();
    }).catch(() => {});
    void Keyboard.addListener('keyboardDidHide', () => {
      nativeKbHeight = 0;
      applyKbHeight();
    }).catch(() => {});
  }
}

/**
 * Initialize iOS native chrome (StatusBar, Keyboard resize behavior).
 */
export async function initNativeEnvironment(dark: boolean): Promise<void> {
  installKeyboardHeightTracker();
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch {
    // Ignore on unsupported platforms
  }
  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
    await Keyboard.setAccessoryBarVisible({ isVisible: false });
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function updateNativeStatusBar(dark: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch {
    // Ignore
  }
}

/**
 * Convert Blob to raw Base64 payload (without data:*;base64, prefix).
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'document';
}

/**
 * Export a text file (.md / .txt / .html / .css / .json) using native Filesystem + Share Sheet
 * on iOS, or standard <a download> fallback on desktop/mobile Web.
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<'shared' | 'downloaded'> {
  const safeName = sanitizeFilename(filename);

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: `Exports/${safeName}`,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    await Share.share({
      title: safeName,
      url: written.uri,
      dialogTitle: `分享或保存 ${safeName}`,
    });
    return 'shared';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

/**
 * Export a binary Blob (e.g. .zip archive) using native Filesystem + Share Sheet on iOS.
 */
export async function exportBinaryBlob(
  filename: string,
  blob: Blob
): Promise<'shared' | 'downloaded'> {
  const safeName = sanitizeFilename(filename);

  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(blob);
    const written = await Filesystem.writeFile({
      path: `Exports/${safeName}`,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: safeName,
      url: written.uri,
      dialogTitle: `分享或保存 ${safeName}`,
    });
    return 'shared';
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

/**
 * Mirror a document as a real file inside iOS app's Documents/MarkdownPro/ folder
 * so it shows up directly inside the iOS "Files" (文件) app via UIFileSharingEnabled.
 */
export async function writeDocToNativeDocuments(
  title: string,
  format: string,
  content: string
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const safeName = `${sanitizeFilename(title)}.${format || 'md'}`;
    await Filesystem.writeFile({
      path: `MarkdownPro/${safeName}`,
      data: content,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Save a full JSON snapshot into iOS Documents/Backups/ so users can grab it from Files app anytime.
 */
export async function writeBackupToNativeDocuments(json: string): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const name = `markdown-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const res = await Filesystem.writeFile({
      path: `Backups/${name}`,
      data: json,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return res.uri;
  } catch {
    return null;
  }
}

/**
 * Mirror all active documents into iOS Documents/MarkdownPro/ directory.
 */
export async function syncAllDocsToNativeDocuments(
  docs: Array<{ title: string; format: string; content: string; deletedAt: number | null }>
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  let count = 0;
  for (const doc of docs) {
    if (doc.deletedAt) continue;
    const ok = await writeDocToNativeDocuments(doc.title, doc.format, doc.content);
    if (ok) count += 1;
  }
  return count;
}

/**
 * Export styled HTML for PDF printing on iOS (Share Sheet -> Print / Save PDF) or browser print popup.
 */
export async function exportPdfOrPrint(
  title: string,
  fullHtml: string
): Promise<'shared-html' | 'print-dialog'> {
  if (Capacitor.isNativePlatform()) {
    const safeName = `${sanitizeFilename(title)}.html`;
    const written = await Filesystem.writeFile({
      path: `Exports/${safeName}`,
      data: fullHtml,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    await Share.share({
      title: `${title} (可在系统面板选择「打印 → 存储为 PDF」)`,
      url: written.uri,
      dialogTitle: `导出 PDF / 打印 ${title}`,
    });
    return 'shared-html';
  }

  const win = window.open('', '_blank');
  if (win) {
    win.document.write(fullHtml);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 300);
  }
  return 'print-dialog';
}

function decodeBase64ToBytes(raw: string): Uint8Array {
  const comma = raw.indexOf(',');
  const clean = (comma >= 0 ? raw.slice(comma + 1) : raw).replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Safely extract a human-readable filename from a file:// or content:// URI,
 * properly decoding URL-encoded UTF-8 Chinese characters (e.g. from WeChat / Files).
 */
export function extractFilenameFromFileUrl(fileUrl: string): string {
  const withoutHash = fileUrl.split('#')[0] || fileUrl;
  const withoutQuery = withoutHash.split('?')[0] || withoutHash;
  const slashIdx = Math.max(withoutQuery.lastIndexOf('/'), withoutQuery.lastIndexOf('\\'));
  const rawName = slashIdx >= 0 ? withoutQuery.slice(slashIdx + 1) : withoutQuery;
  try {
    return decodeURIComponent(rawName).trim() || '导入文档.md';
  } catch {
    return rawName.trim() || '导入文档.md';
  }
}

/**
 * Read raw bytes from an incoming iOS/Android file:// URL (e.g. WeChat "Open with Markdown Pro").
 * Uses layered fallbacks to handle URL encoding, Documents/Inbox/, and Open-in-Place URLs.
 */
export async function readIncomingFileUrl(
  fileUrl: string
): Promise<{ filename: string; bytes: Uint8Array }> {
  const filename = extractFilenameFromFileUrl(fileUrl);
  const candidates: Array<{ path: string; directory?: Directory }> = [{ path: fileUrl }];

  try {
    const decoded = decodeURI(fileUrl);
    if (decoded !== fileUrl) candidates.push({ path: decoded });
  } catch {
    // Ignore malformed URI sequence
  }

  // Handle paths inside the app sandbox Documents directory (e.g. Documents/Inbox/xxx.md)
  for (const raw of [fileUrl, (() => { try { return decodeURI(fileUrl); } catch { return fileUrl; } })()]) {
    const cleanPath = raw.split('#')[0].split('?')[0];
    const marker = '/Documents/';
    const idx = cleanPath.indexOf(marker);
    if (idx >= 0) {
      const rel = cleanPath.slice(idx + marker.length);
      if (rel) {
        candidates.push({ path: rel, directory: Directory.Documents });
        try {
          const decodedRel = decodeURIComponent(rel);
          if (decodedRel !== rel) candidates.push({ path: decodedRel, directory: Directory.Documents });
        } catch {
          // Ignore
        }
      }
    }
  }

  let lastErr: unknown = null;

  for (const target of candidates) {
    try {
      const res = await Filesystem.readFile(
        target.directory
          ? { path: target.path, directory: target.directory }
          : { path: target.path }
      );
      if (typeof res.data === 'string') {
        return { filename, bytes: decodeBase64ToBytes(res.data) };
      }
      if (res.data instanceof Blob) {
        return { filename, bytes: new Uint8Array(await res.data.arrayBuffer()) };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  // Final fallback: fetch via Capacitor's local file bridge URL
  try {
    const converted = Capacitor.convertFileSrc(fileUrl);
    const resp = await fetch(converted);
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      return { filename, bytes: new Uint8Array(buf) };
    }
    lastErr = new Error(`HTTP ${resp.status}`);
  } catch (err) {
    lastErr = err;
  }

  throw new Error(
    lastErr instanceof Error && lastErr.message
      ? `无法读取文件「${filename}」：${lastErr.message}`
      : `无法读取文件「${filename}」`
  );
}

/**
 * Safely delete a temporary imported copy ONLY if it lives strictly inside iOS Documents/Inbox/.
 * Never touches user files or Open-in-Place URLs outside Inbox/.
 */
export async function cleanupInboxFileIfSafe(fileUrl: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const candidates = [fileUrl];
  try {
    const decoded = decodeURI(fileUrl);
    if (decoded !== fileUrl) candidates.push(decoded);
  } catch {
    // Ignore
  }

  for (const raw of candidates) {
    const cleanPath = raw.split('#')[0].split('?')[0];
    const marker = '/Documents/Inbox/';
    const idx = cleanPath.indexOf(marker);
    if (idx < 0) continue;
    const rel = cleanPath.slice(idx + '/Documents/'.length);
    if (!rel || !rel.startsWith('Inbox/') || rel.includes('..')) continue;
    try {
      await Filesystem.deleteFile({ path: rel, directory: Directory.Documents });
      return true;
    } catch {
      try {
        const decodedRel = decodeURIComponent(rel);
        if (decodedRel !== rel && decodedRel.startsWith('Inbox/') && !decodedRel.includes('..')) {
          await Filesystem.deleteFile({ path: decodedRel, directory: Directory.Documents });
          return true;
        }
      } catch {
        // Best-effort cleanup
      }
    }
  }
  return false;
}
