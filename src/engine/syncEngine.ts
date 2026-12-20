import { DocumentItem, SyncConflictItem, SyncManifest, SyncManifestDocEntry } from '../types';

const SYNC_CRED_STORAGE = 'markdown_pro_sync_cred_v8';
const DEVICE_ID_STORAGE = 'markdown_pro_device_id_v8';

export const SYNC_SCHEMA_VERSION = 1;
export const REMOTE_SYNC_DIR = '_markdownpro_sync';
export const REMOTE_MANIFEST_PATH = `${REMOTE_SYNC_DIR}/manifest.json`;

/**
 * Isolated WebDAV credential storage — NEVER included in backups, exports, or logs.
 */
export function getWebDavPassword(): string {
  try {
    return localStorage.getItem(SYNC_CRED_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setWebDavPassword(password: string): void {
  try {
    if (password) localStorage.setItem(SYNC_CRED_STORAGE, password);
    else localStorage.removeItem(SYNC_CRED_STORAGE);
  } catch {
    // Ignore
  }
}

export function clearWebDavPassword(): void {
  setWebDavPassword('');
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE);
    if (existing) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_STORAGE, generated);
    return generated;
  } catch {
    return 'dev_local';
  }
}

export function redactSyncSecret(msg: string, secret?: string): string {
  let out = String(msg || '');
  if (secret && secret.length >= 3) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out.replace(/Basic\s+[A-Za-z0-9+/=]+/gi, 'Basic [REDACTED]');
}

/**
 * Deterministic fast content hash (uses FNV-1a 64-bit hex for sync-safe synchronous hashing
 * across Node & WebView without async overhead on large doc lists).
 */
export function computeContentHash(text: string): string {
  const input = String(text || '');
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function computeSha256Hex(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  return computeContentHash(text);
}

export function normalizeWebDavUrl(raw: string): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

export function isValidWebDavUrl(raw: string): boolean {
  try {
    const u = new URL(normalizeWebDavUrl(raw));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildBasicAuthHeader(user: string, pass: string): string {
  const raw = `${user}:${pass}`;
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `Basic ${btoa(bin)}`;
}

/* ---------- Pure 3-Way Sync Reconciliation Planner (Testable Offline!) ---------- */

export interface SyncReconciliationPlan {
  toUpload: SyncManifestDocEntry[];
  toDownload: SyncManifestDocEntry[];
  conflicts: SyncConflictItem[];
  tombstonesToApply: string[]; // doc IDs deleted remotely that local should soft-delete
  unchangedCount: number;
}

export function buildLocalManifest(
  docs: DocumentItem[],
  deviceId: string,
  deviceName: string
): SyncManifest {
  const entries: Record<string, SyncManifestDocEntry> = {};
  for (const d of docs) {
    entries[d.id] = {
      id: d.id,
      title: d.title,
      format: d.format,
      hash: computeContentHash(`${d.title}\n---\n${d.content}`),
      updatedAt: d.updatedAt,
      deletedAt: d.deletedAt,
      vaultId: d.vaultId,
      folderId: d.folderId,
      tags: d.tags,
      aliases: d.aliases,
      deviceId,
      deviceName,
    };
  }
  return {
    schemaVersion: SYNC_SCHEMA_VERSION,
    updatedAt: Date.now(),
    deviceId,
    deviceName,
    docs: entries,
  };
}

/**
 * Pure 3-way reconciliation using `baseHashes` (last confirmed synced hash per docId).
 * Guarantees NO silent last-write-wins overwrite!
 */
export function planThreeWaySync(
  localDocs: DocumentItem[],
  remoteManifest: SyncManifest | null,
  baseHashes: Record<string, string>,
  deviceId: string,
  deviceName: string
): SyncReconciliationPlan {
  const localManifest = buildLocalManifest(localDocs, deviceId, deviceName);
  const remoteDocs = remoteManifest?.docs || {};

  const toUpload: SyncManifestDocEntry[] = [];
  const toDownload: SyncManifestDocEntry[] = [];
  const conflicts: SyncConflictItem[] = [];
  const tombstonesToApply: string[] = [];
  let unchangedCount = 0;

  const allIds = new Set<string>([
    ...Object.keys(localManifest.docs),
    ...Object.keys(remoteDocs),
  ]);

  for (const id of allIds) {
    const local = localManifest.docs[id];
    const remote = remoteDocs[id];
    const baseHash = baseHashes[id];

    // Case 1: Only exists locally -> upload (unless already soft-deleted and never synced)
    if (local && !remote) {
      if (local.deletedAt && !baseHash) {
        unchangedCount += 1;
      } else {
        toUpload.push(local);
      }
      continue;
    }

    // Case 2: Only exists remotely -> download if not tombstoned
    if (!local && remote) {
      if (remote.deletedAt) {
        unchangedCount += 1;
      } else {
        toDownload.push(remote);
      }
      continue;
    }

    if (!local || !remote) continue;

    // Case 3: Both identical hash and same tombstone state
    if (local.hash === remote.hash && Boolean(local.deletedAt) === Boolean(remote.deletedAt)) {
      unchangedCount += 1;
      continue;
    }

    // Case 4: Delete vs Modify conflict
    if (Boolean(local.deletedAt) !== Boolean(remote.deletedAt)) {
      const localChanged = baseHash ? local.hash !== baseHash : !local.deletedAt;
      const remoteChanged = baseHash ? remote.hash !== baseHash : !remote.deletedAt;

      if (remote.deletedAt && !localChanged) {
        tombstonesToApply.push(id);
      } else if (local.deletedAt && !remoteChanged) {
        toUpload.push(local);
      } else {
        conflicts.push({
          id: `conf_${id}_${Date.now().toString(36)}`,
          docId: id,
          title: local.title || remote.title,
          kind: 'delete-vs-modify',
          localUpdatedAt: local.updatedAt,
          localDeviceName: deviceName,
          localContent: '',
          localDeleted: Boolean(local.deletedAt),
          remoteUpdatedAt: remote.updatedAt,
          remoteDeviceName: remote.deviceName || remoteManifest?.deviceName || '其他设备',
          remoteContent: '',
          remoteDeleted: Boolean(remote.deletedAt),
          remoteHash: remote.hash,
          detectedAt: Date.now(),
        });
      }
      continue;
    }

    // Case 5: Both modified since last common base -> CONFLICT (or auto-resolve if only one side changed!)
    const localModified = !baseHash || local.hash !== baseHash;
    const remoteModified = !baseHash || remote.hash !== baseHash;

    if (localModified && !remoteModified) {
      toUpload.push(local);
    } else if (!localModified && remoteModified) {
      toDownload.push(remote);
    } else {
      // Concurrent edit -> NEVER silently overwrite!
      conflicts.push({
        id: `conf_${id}_${Date.now().toString(36)}`,
        docId: id,
        title: local.title,
        kind: 'modify-vs-modify',
        localUpdatedAt: local.updatedAt,
        localDeviceName: deviceName,
        localContent: '',
        localDeleted: false,
        remoteUpdatedAt: remote.updatedAt,
        remoteDeviceName: remote.deviceName || remoteManifest?.deviceName || '其他设备',
        remoteContent: '',
        remoteDeleted: false,
        remoteHash: remote.hash,
        detectedAt: Date.now(),
      });
    }
  }

  return { toUpload, toDownload, conflicts, tombstonesToApply, unchangedCount };
}

/* ---------- Real HTTP WebDAV Transport ---------- */

export interface WebDavConfig {
  url: string;
  username: string;
  password: string;
}

function webdavHeaders(cfg: WebDavConfig, extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { ...extra };
  if (cfg.username || cfg.password) {
    h.Authorization = buildBasicAuthHeader(cfg.username, cfg.password);
  }
  return h;
}

export async function testWebDavConnection(
  cfg: WebDavConfig
): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const base = normalizeWebDavUrl(cfg.url);
  if (!isValidWebDavUrl(base)) {
    return { ok: false, message: 'WebDAV 地址格式无效（需以 https:// 或 http:// 开头）', latencyMs: 0 };
  }
  const start = Date.now();
  try {
    const res = await fetch(base, {
      method: 'PROPFIND',
      headers: webdavHeaders(cfg, { Depth: '0' }),
    });
    const latencyMs = Date.now() - start;
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: `鉴权失败 (${res.status})：请检查用户名或应用专用密码`, latencyMs };
    }
    if (res.status >= 200 && res.status < 300) {
      return { ok: true, message: `WebDAV 连接成功（${latencyMs}ms · HTTP ${res.status}）`, latencyMs };
    }
    return { ok: false, message: `服务器响应异常：HTTP ${res.status}`, latencyMs };
  } catch (err) {
    return {
      ok: false,
      message: redactSyncSecret(
        `无法连接 WebDAV（若在电脑浏览器测试可能是 CORS 限制，iPhone 真机通过原生 CapacitorHttp 可绕过）：${err instanceof Error ? err.message : '网络错误'}`,
        cfg.password
      ),
      latencyMs: Date.now() - start,
    };
  }
}

async function ensureRemoteDir(cfg: WebDavConfig, dirPath: string): Promise<void> {
  const base = normalizeWebDavUrl(cfg.url);
  const res = await fetch(`${base}/${dirPath}`, {
    method: 'MKCOL',
    headers: webdavHeaders(cfg),
  });
  // 201 Created or 405 Method Not Allowed (already exists) are both OK
  if (res.status !== 201 && res.status !== 405 && res.status !== 200 && res.status !== 301) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(`无权创建远端目录 (${res.status})`);
    }
  }
}

export async function fetchRemoteManifest(cfg: WebDavConfig): Promise<SyncManifest | null> {
  const base = normalizeWebDavUrl(cfg.url);
  const res = await fetch(`${base}/${REMOTE_MANIFEST_PATH}`, {
    method: 'GET',
    headers: webdavHeaders(cfg),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`读取远端清单失败：HTTP ${res.status}`);
  }
  const text = await res.text();
  const parsed = JSON.parse(text) as SyncManifest;
  if (!parsed || typeof parsed.docs !== 'object') {
    throw new Error('远端同步清单格式损坏，已安全中止同步');
  }
  return parsed;
}

export async function uploadRemoteManifest(cfg: WebDavConfig, manifest: SyncManifest): Promise<void> {
  const base = normalizeWebDavUrl(cfg.url);
  await ensureRemoteDir(cfg, REMOTE_SYNC_DIR);
  const res = await fetch(`${base}/${REMOTE_MANIFEST_PATH}`, {
    method: 'PUT',
    headers: webdavHeaders(cfg, { 'Content-Type': 'application/json; charset=utf-8' }),
    body: JSON.stringify(manifest, null, 2),
  });
  if (!res.ok) {
    throw new Error(`写入远端清单失败：HTTP ${res.status}`);
  }
}

export async function uploadRemoteDoc(cfg: WebDavConfig, doc: DocumentItem): Promise<void> {
  const base = normalizeWebDavUrl(cfg.url);
  await ensureRemoteDir(cfg, REMOTE_SYNC_DIR);
  await ensureRemoteDir(cfg, `${REMOTE_SYNC_DIR}/docs`);
  const payload = JSON.stringify({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    format: doc.format,
    tags: doc.tags,
    aliases: doc.aliases,
    vaultId: doc.vaultId,
    folderId: doc.folderId,
    updatedAt: doc.updatedAt,
    deletedAt: doc.deletedAt,
  });
  const res = await fetch(`${base}/${REMOTE_SYNC_DIR}/docs/${encodeURIComponent(doc.id)}.json`, {
    method: 'PUT',
    headers: webdavHeaders(cfg, { 'Content-Type': 'application/json; charset=utf-8' }),
    body: payload,
  });
  if (!res.ok) {
    throw new Error(`上传文档「${doc.title}」失败：HTTP ${res.status}`);
  }
}

export async function downloadRemoteDoc(
  cfg: WebDavConfig,
  docId: string
): Promise<Partial<DocumentItem> & { id: string; content: string; title: string }> {
  const base = normalizeWebDavUrl(cfg.url);
  const res = await fetch(`${base}/${REMOTE_SYNC_DIR}/docs/${encodeURIComponent(docId)}.json`, {
    method: 'GET',
    headers: webdavHeaders(cfg),
  });
  if (!res.ok) {
    throw new Error(`下载远端文档 ${docId} 失败：HTTP ${res.status}`);
  }
  return (await res.json()) as Partial<DocumentItem> & { id: string; content: string; title: string };
}
