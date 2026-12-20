import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';

export const isNativeIOS = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

export const isNativePlatform = (): boolean => Capacitor.isNativePlatform();

/**
 * Initialize iOS native chrome (StatusBar, Keyboard resize behavior).
 */
export async function initNativeEnvironment(dark: boolean): Promise<void> {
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
