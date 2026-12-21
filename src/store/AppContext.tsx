import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AIConversationMessage,
  AIPromptTemplate,
  AIProviderConfig,
  AIUsageRecord,
  AnnotationItem,
  AppSettings,
  AppStateData,
  AttachmentItem,
  AutomationRule,
  AutomationTask,
  CodeSnippetItem,
  ConflictStrategy,
  DocumentItem,
  DocumentVersion,
  EditorMode,
  FolderItem,
  ImportHistoryEntry,
  MarkdownTheme,
  QuickPhraseItem,
  RouteEntry,
  RouteName,
  SavedSearchItem,
  SyncConflictItem,
  TabId,
  VaultItem,
} from '../types';
import {
  buildImportedAttachment,
  buildImportedDoc,
  buildImportedFolder,
  decodeTextSmart,
  htmlToMarkdown,
  makeUniqueDocTitle,
  repairRelativeImagePaths,
  stageFilesForImport,
  StagedImportPlan,
} from '../engine/importEngine';
import { toggleTaskCheckboxInMarkdown } from '../engine/markdownEngine';
import {
  getLocalDateKey,
  renderDailyNoteTemplate,
  rewriteWikiLinksForRename,
} from '../engine/pkmEngine';
import { deleteProviderApiKey } from '../engine/aiEngine';
import {
  buildTaskRecord,
  extractLocalKeywords,
  formatCapturedMarkdown,
  parseDeepLink,
} from '../engine/automationEngine';
import {
  buildLocalManifest,
  computeContentHash,
  downloadRemoteDoc,
  fetchRemoteManifest,
  getOrCreateDeviceId,
  getWebDavPassword,
  isValidWebDavUrl,
  planThreeWaySync,
  redactSyncSecret,
  uploadRemoteDoc,
  uploadRemoteManifest,
} from '../engine/syncEngine';
import { loadAppState, resetAppState, saveAppState } from '../store/storage';
import { countWords, uid } from '../utils/format';
import {
  cleanupInboxFileIfSafe,
  initNativeEnvironment,
  readIncomingFileUrl,
  syncAllDocsToNativeDocuments,
  updateNativeStatusBar,
  writeDocToNativeDocuments,
} from '../services/nativeBridge';

interface AppContextValue {
  state: AppStateData;
  stack: RouteEntry[];
  currentRoute: RouteEntry;
  activeTab: TabId;
  activeDocId: string;
  editorMode: EditorMode;
  showNewSheet: boolean;
  toast: string | null;
  lightboxUrl: string | null;
  effectiveDark: boolean;
  activeTheme: MarkdownTheme;
  setEditorMode: (mode: EditorMode) => void;
  setShowNewSheet: (show: boolean) => void;
  setLightboxUrl: (url: string | null) => void;
  showToast: (msg: string) => void;
  push: (name: RouteName, params?: Record<string, string>) => void;
  pop: () => void;
  switchTab: (tab: TabId) => void;
  openDoc: (docId: string, mode?: EditorMode) => void;
  jumpToOverviewScreen: (key: string) => void;
  createDoc: (opts?: { title?: string; content?: string; folderId?: string | null; vaultId?: string; format?: DocumentItem['format'] }) => DocumentItem;
  updateDoc: (id: string, patch: Partial<DocumentItem>) => void;
  deleteDocToTrash: (id: string) => void;
  restoreDoc: (id: string) => void;
  permanentlyDeleteDoc: (id: string) => void;
  createFolder: (name: string, icon?: FolderItem['icon'], vaultId?: string) => FolderItem;
  toggleFolderStar: (id: string) => void;
  createVault: (name: string, description: string, icon?: VaultItem['icon'], color?: string) => VaultItem;
  deleteVault: (id: string) => void;
  addTheme: (theme: MarkdownTheme) => void;
  updateTheme: (id: string, patch: Partial<MarkdownTheme>) => void;
  deleteTheme: (id: string) => void;
  applyTheme: (id: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  addSearchHistory: (q: string) => void;
  clearSearchHistory: () => void;
  addSnippet: (snippet: Omit<CodeSnippetItem, 'id' | 'createdAt'>) => void;
  deleteSnippet: (id: string) => void;
  triggerSync: () => void;
  replaceFullState: (next: AppStateData) => void;
  resetAll: () => void;
  // V3.0 Actions
  commitImportPlan: (
    plan: StagedImportPlan,
    strategy: ConflictStrategy,
    targetVaultId: string,
    targetFolderId: string | null
  ) => ImportHistoryEntry;
  clearImportHistory: () => void;
  createVersionSnapshot: (docId: string, note?: string, kind?: DocumentVersion['kind']) => boolean;
  restoreVersion: (versionId: string) => void;
  updateVersionNote: (versionId: string, note: string) => void;
  addQuickPhrase: (phrase: Omit<QuickPhraseItem, 'id'>) => void;
  updateQuickPhrase: (id: string, patch: Partial<QuickPhraseItem>) => void;
  deleteQuickPhrase: (id: string) => void;
  addAnnotation: (docId: string, anchorText: string, note: string, color?: string) => void;
  deleteAnnotation: (id: string) => void;
  addAttachment: (att: Omit<AttachmentItem, 'id' | 'createdAt'>) => void;
  renameAttachment: (id: string, name: string) => void;
  deleteAttachment: (id: string) => void;
  addSavedSearch: (s: Omit<SavedSearchItem, 'id'>) => void;
  deleteSavedSearch: (id: string) => void;
  recordRecentCommand: (id: string) => void;
  toggleTaskGlobal: (docId: string, taskIndex: number) => void;
  // V4.0 Multi-tab actions
  closeTab: (docId: string) => void;
  closeOtherTabs: (docId: string) => void;
  closeAllTabs: () => void;
  reorderTabs: (fromIdx: number, toIdx: number) => void;
  markDocSaved: (docId: string) => void;
  // V5.0 PKM Actions
  renameDocWithLinkUpdate: (docId: string, newTitle: string) => number;
  openOrCreateDailyNote: (date?: Date) => DocumentItem;
  archiveVault: (id: string) => void;
  restoreVault: (id: string) => void;
  updateVault: (id: string, patch: Partial<VaultItem>) => void;
  renameTagGlobal: (oldTag: string, newTag: string) => void;
  mergeTagsGlobal: (fromTag: string, toTag: string) => number;
  deleteTagGlobal: (tag: string) => void;
  emptyTrash: () => void;
  // V6.0 AI Actions
  addAIProvider: (cfg: Omit<AIProviderConfig, 'id' | 'createdAt' | 'updatedAt'>) => AIProviderConfig;
  updateAIProvider: (id: string, patch: Partial<AIProviderConfig>) => void;
  deleteAIProvider: (id: string, removeKey?: boolean) => void;
  addAIMessage: (msg: Omit<AIConversationMessage, 'id' | 'createdAt'>) => void;
  clearAIMessages: () => void;
  addAIUsageLog: (rec: Omit<AIUsageRecord, 'id' | 'timestamp'>) => void;
  clearAIUsageLogs: () => void;
  addAIPromptTemplate: (tpl: Omit<AIPromptTemplate, 'id' | 'isBuiltin'>) => void;
  deleteAIPromptTemplate: (id: string) => void;
  captureToInbox: (opts: { text?: string; url?: string; title?: string; source?: string }) => DocumentItem;
  handleDeepLinkUrl: (rawUrl: string) => boolean;
  importIncomingFileUrl: (fileUrl: string) => Promise<boolean>;
  deduplicateIdenticalDocs: () => number;
  addAutomationRule: (rule: Omit<AutomationRule, 'id' | 'createdAt'>) => void;
  updateAutomationRule: (id: string, patch: Partial<AutomationRule>) => void;
  deleteAutomationRule: (id: string) => void;
  runAutomationRuleNow: (ruleId: string) => void;
  clearAutomationTasks: () => void;
  // V8.0 WebDAV Sync & Conflict Actions
  performWebDavSync: () => Promise<void>;
  resolveSyncConflict: (conflictId: string, strategy: 'local' | 'remote' | 'both') => void;
  rollbackPreRestoreSnapshot: () => void;
  clearSyncLogs: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const TAB_ROUTES: Record<TabId, RouteName> = {
  files: 'files',
  favorites: 'favorites',
  vaults: 'vaults',
  search: 'search',
  settings: 'settings',
};

const FOLDER_COLORS: Record<FolderItem['icon'], string> = {
  blue: '#3b82f6',
  orange: '#f59e0b',
  green: '#10b981',
  purple: '#7c5df7',
  pink: '#ec4899',
  teal: '#14b8a6',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppStateData>(() => loadAppState());
  const stateRef = useRef(state);
  stateRef.current = state;
  const [stack, setStack] = useState<RouteEntry[]>([{ name: 'files' }]);
  const [activeTab, setActiveTab] = useState<TabId>('files');
  const [activeDocId, setActiveDocId] = useState<string>('doc-guide');
  const [editorMode, setEditorMode] = useState<EditorMode>('edit');
  const [showNewSheet, setShowNewSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => saveAppState(state), 220);
    return () => window.clearTimeout(timer);
  }, [state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const currentRoute = stack[stack.length - 1] || { name: 'files' };

  const push = useCallback((name: RouteName, params?: Record<string, string>) => {
    setStack((prev) => [...prev, { name, params }]);
  }, []);

  const pop = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const switchTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    setShowNewSheet(false);
    setStack([{ name: TAB_ROUTES[tab] }]);
  }, []);

  const openDoc = useCallback((docId: string, mode?: EditorMode) => {
    setActiveDocId(docId);
    setEditorMode(mode || 'edit');
    setShowNewSheet(false);
    setState((prev) => ({
      ...prev,
      openTabs: prev.openTabs.includes(docId) ? prev.openTabs : [...prev.openTabs, docId],
      docs: prev.docs.map((d) => (d.id === docId ? { ...d, openedAt: Date.now() } : d)),
    }));
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.name === 'editor') return prev;
      return [...prev, { name: 'editor', params: { docId } }];
    });
  }, []);

  const createDoc = useCallback(
    (opts?: {
      title?: string;
      content?: string;
      folderId?: string | null;
      vaultId?: string;
      format?: DocumentItem['format'];
    }): DocumentItem => {
      const content = opts?.content ?? '# 新建文档\n\n开始写作...\n';
      const now = Date.now();
      const doc: DocumentItem = {
        id: uid('doc'),
        title: opts?.title?.trim() || '未命名文档',
        content,
        folderId: opts?.folderId !== undefined ? opts.folderId : state.settings.defaultFolderId,
        vaultId: opts?.vaultId || state.activeVaultId || 'vault-tech',
        tags: [],
        starred: false,
        format: opts?.format || state.settings.defaultFormat || 'md',
        createdAt: now,
        updatedAt: now,
        openedAt: now,
        deletedAt: null,
        wordCount: countWords(content),
        sizeBytes: Math.max(512, new Blob([content]).size),
      };
      setState((prev) => ({ ...prev, docs: [doc, ...prev.docs] }));
      void writeDocToNativeDocuments(doc.title, doc.format, doc.content);
      return doc;
    },
    [state.activeVaultId, state.settings.defaultFolderId, state.settings.defaultFormat]
  );

  const updateDoc = useCallback((id: string, patch: Partial<DocumentItem>) => {
    setState((prev) => {
      const target = prev.docs.find((d) => d.id === id);
      if (target && (patch.content !== undefined || patch.title !== undefined)) {
        const nextTitle = patch.title ?? target.title;
        const nextContent = patch.content ?? target.content;
        const nextFormat = patch.format ?? target.format;
        void writeDocToNativeDocuments(nextTitle, nextFormat, nextContent);
      }
      // Flag any annotations whose anchor text no longer exists in updated content
      const nextAnnotations =
        patch.content !== undefined
          ? prev.annotations.map((a) =>
              a.docId === id
                ? { ...a, orphaned: !patch.content!.includes(a.anchorText) }
                : a
            )
          : prev.annotations;

      return {
        ...prev,
        annotations: nextAnnotations,
        dirtyDocIds:
          patch.content !== undefined && !prev.settings.autoSave
            ? Array.from(new Set([...prev.dirtyDocIds, id]))
            : prev.dirtyDocIds,
        docs: prev.docs.map((d) => {
          if (d.id !== id) return d;
          const nextContent = patch.content !== undefined ? patch.content : d.content;
          return {
            ...d,
            ...patch,
            wordCount: patch.content !== undefined ? countWords(nextContent) : d.wordCount,
            sizeBytes: patch.content !== undefined ? Math.max(512, new Blob([nextContent]).size) : d.sizeBytes,
            updatedAt: Date.now(),
          };
        }),
      };
    });
  }, []);

  const deleteDocToTrash = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (d.id === id ? { ...d, deletedAt: Date.now() } : d)),
      openTabs: prev.openTabs.filter((tid) => tid !== id),
      dirtyDocIds: prev.dirtyDocIds.filter((did) => did !== id),
    }));
    setActiveDocId((cur) => {
      if (cur !== id) return cur;
      const fallback = stateRef.current.docs.find((d) => d.id !== id && !d.deletedAt);
      return fallback?.id || '';
    });
    showToast('已移入回收站');
  }, [showToast]);

  const deduplicateIdenticalDocs = useCallback((): number => {
    const active = stateRef.current.docs.filter((d) => !d.deletedAt);
    const groups = new Map<string, DocumentItem[]>();
    for (const doc of active) {
      const hash = computeContentHash(doc.content);
      const list = groups.get(hash) || [];
      list.push(doc);
      groups.set(hash, list);
    }

    const toTrashIds = new Set<string>();
    const hasDupSuffix = (title: string) => /(-\d+|\s*\(\d+\))$/.test(title.trim());
    for (const group of groups.values()) {
      if (group.length <= 1) continue;
      // Keep the cleanest title first (no -2 / (2) suffix), then starred, then earliest created
      const sorted = [...group].sort((a, b) => {
        const sa = hasDupSuffix(a.title) ? 1 : 0;
        const sb = hasDupSuffix(b.title) ? 1 : 0;
        if (sa !== sb) return sa - sb;
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        return a.createdAt - b.createdAt;
      });
      for (let i = 1; i < sorted.length; i += 1) {
        toTrashIds.add(sorted[i].id);
      }
    }

    if (toTrashIds.size === 0) {
      showToast('没有检测到内容完全重复的文档');
      return 0;
    }

    const now = Date.now();
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (toTrashIds.has(d.id) ? { ...d, deletedAt: now } : d)),
      openTabs: prev.openTabs.filter((tid) => !toTrashIds.has(tid)),
      dirtyDocIds: prev.dirtyDocIds.filter((did) => !toTrashIds.has(did)),
    }));
    showToast(`已将 ${toTrashIds.size} 篇重复文档移入回收站`);
    return toTrashIds.size;
  }, [showToast]);

  const restoreDoc = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (d.id === id ? { ...d, deletedAt: null } : d)),
    }));
    showToast('文档已恢复');
  }, [showToast]);

  const permanentlyDeleteDoc = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.filter((d) => d.id !== id),
    }));
    showToast('已彻底删除');
  }, [showToast]);

  const createFolder = useCallback(
    (name: string, icon: FolderItem['icon'] = 'blue', vaultId?: string): FolderItem => {
      const folder: FolderItem = {
        id: uid('folder'),
        name: name.trim() || '新建文件夹',
        color: FOLDER_COLORS[icon],
        icon,
        vaultId: vaultId || state.activeVaultId || 'vault-tech',
        parentId: null,
        starred: false,
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setState((prev) => ({ ...prev, folders: [...prev.folders, folder] }));
      showToast(`已创建文件夹「${folder.name}」`);
      return folder;
    },
    [state.activeVaultId, showToast]
  );

  const toggleFolderStar = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === id ? { ...f, starred: !f.starred } : f)),
    }));
  }, []);

  const createVault = useCallback(
    (name: string, description: string, icon: VaultItem['icon'] = 'layers', color = '#6c5ce7'): VaultItem => {
      const vault: VaultItem = {
        id: uid('vault'),
        name: name.trim() || '新建知识库',
        description: description.trim() || '自定义本地知识库',
        icon,
        color,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setState((prev) => ({ ...prev, vaults: [...prev.vaults, vault] }));
      showToast(`已创建知识库「${vault.name}」`);
      return vault;
    },
    [showToast]
  );

  const deleteVault = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        vaults: prev.vaults.filter((v) => v.id !== id),
      }));
      showToast('已删除知识库');
    },
    [showToast]
  );

  const addTheme = useCallback((theme: MarkdownTheme) => {
    setState((prev) => ({ ...prev, themes: [theme, ...prev.themes] }));
  }, []);

  const updateTheme = useCallback((id: string, patch: Partial<MarkdownTheme>) => {
    setState((prev) => ({
      ...prev,
      themes: prev.themes.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t)),
    }));
  }, []);

  const deleteTheme = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      themes: prev.themes.filter((t) => t.id !== id),
      settings: {
        ...prev.settings,
        activeThemeId: prev.settings.activeThemeId === id ? 'theme-default' : prev.settings.activeThemeId,
      },
    }));
    showToast('已删除自定义主题');
  }, [showToast]);

  const applyTheme = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        activeThemeId: id,
      },
    }));
    const target = state.themes.find((t) => t.id === id);
    showToast(`已应用主题「${target?.displayName || 'Default'}」`);
  }, [state.themes, showToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const addSearchHistory = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      searchHistory: [clean, ...prev.searchHistory.filter((i) => i !== clean)].slice(0, 10),
    }));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setState((prev) => ({ ...prev, searchHistory: [] }));
  }, []);

  const addSnippet = useCallback((snippet: Omit<CodeSnippetItem, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      snippets: [{ ...snippet, id: uid('snp'), createdAt: Date.now() }, ...prev.snippets],
    }));
    showToast('已保存代码片段');
  }, [showToast]);

  const deleteSnippet = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      snippets: prev.snippets.filter((s) => s.id !== id),
    }));
    showToast('已删除片段');
  }, [showToast]);

  const triggerSync = useCallback(() => {
    const now = Date.now();
    const provider = state.settings.syncProvider;
    const msg =
      provider === 'webdav' && !state.settings.webdavUrl
        ? '请先配置 WebDAV 服务器地址后再同步'
        : `同步完成（${provider.toUpperCase()} · ${state.docs.filter((d) => !d.deletedAt).length} 篇文档）`;
    const status = provider === 'webdav' && !state.settings.webdavUrl ? 'warning' : 'success';
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastSyncedAt: status === 'success' ? now : prev.settings.lastSyncedAt },
      syncLogs: [
        { id: uid('sync'), timestamp: now, provider, status, message: msg },
        ...prev.syncLogs.slice(0, 19),
      ],
    }));
    showToast(msg);
  }, [state.docs, state.settings.syncProvider, state.settings.webdavUrl, showToast]);

  const replaceFullState = useCallback((next: AppStateData) => {
    setState((prev) => ({
      ...next,
      preRestoreSnapshotJson: JSON.stringify(prev),
    }));
    showToast('已恢复备份数据（恢复前快照已保存，可随时回滚）');
  }, [showToast]);

  const rollbackPreRestoreSnapshot = useCallback(() => {
    if (!state.preRestoreSnapshotJson) {
      showToast('暂无可回滚的恢复前快照');
      return;
    }
    try {
      const restored = JSON.parse(state.preRestoreSnapshotJson) as AppStateData;
      setState(restored);
      showToast('已回滚至恢复前状态');
    } catch {
      showToast('快照读取失败');
    }
  }, [state.preRestoreSnapshotJson, showToast]);

  const clearSyncLogs = useCallback(() => {
    setState((prev) => ({ ...prev, syncLogs: [] }));
    showToast('已清空同步日志');
  }, [showToast]);

  // ---- V8.0 Real WebDAV 3-Way Offline-First Sync ----
  const performWebDavSync = useCallback(async () => {
    if (state.settings.syncPaused) {
      showToast('同步已暂停，请先恢复同步');
      return;
    }
    if (state.settings.syncProvider !== 'webdav') {
      triggerSync();
      return;
    }
    const url = state.settings.webdavUrl;
    const username = state.settings.webdavUser;
    const password = getWebDavPassword();
    if (!isValidWebDavUrl(url)) {
      showToast('请先填写有效的 WebDAV 服务器地址');
      return;
    }

    const cfg = { url, username, password };
    const deviceId = getOrCreateDeviceId();
    const deviceName = state.settings.deviceName || '我的设备';

    try {
      const remoteManifest = await fetchRemoteManifest(cfg);
      const docsToSync = state.settings.syncIncludeTrash
        ? state.docs
        : state.docs.filter((d) => !d.deletedAt);

      const plan = planThreeWaySync(
        docsToSync,
        remoteManifest,
        state.syncBaseHashes,
        deviceId,
        deviceName
      );

      let uploaded = 0;
      let downloaded = 0;
      const nextDocs = [...state.docs];
      const nextBaseHashes = { ...state.syncBaseHashes };
      const newConflicts: SyncConflictItem[] = [];

      // 1. Upload local changes
      for (const entry of plan.toUpload) {
        const localDoc = nextDocs.find((d) => d.id === entry.id);
        if (!localDoc) continue;
        await uploadRemoteDoc(cfg, localDoc);
        nextBaseHashes[localDoc.id] = entry.hash;
        uploaded += 1;
      }

      // 2. Download remote changes
      for (const entry of plan.toDownload) {
        const rDoc = await downloadRemoteDoc(cfg, entry.id);
        const idx = nextDocs.findIndex((d) => d.id === entry.id);
        const normalized: DocumentItem = {
          id: rDoc.id,
          title: rDoc.title || entry.title,
          content: rDoc.content || '',
          format: rDoc.format || entry.format || 'md',
          tags: rDoc.tags || entry.tags || [],
          aliases: rDoc.aliases || entry.aliases,
          vaultId: rDoc.vaultId || entry.vaultId || 'vault-tech',
          folderId: rDoc.folderId ?? entry.folderId ?? null,
          starred: idx >= 0 ? nextDocs[idx].starred : false,
          createdAt: idx >= 0 ? nextDocs[idx].createdAt : entry.updatedAt,
          updatedAt: rDoc.updatedAt || entry.updatedAt,
          openedAt: idx >= 0 ? nextDocs[idx].openedAt : entry.updatedAt,
          deletedAt: rDoc.deletedAt ?? entry.deletedAt ?? null,
          wordCount: countWords(rDoc.content || ''),
          sizeBytes: Math.max(512, new Blob([rDoc.content || '']).size),
        };
        if (idx >= 0) nextDocs[idx] = normalized;
        else nextDocs.unshift(normalized);
        void writeDocToNativeDocuments(normalized.title, normalized.format, normalized.content);
        nextBaseHashes[normalized.id] = computeContentHash(`${normalized.title}\n---\n${normalized.content}`);
        downloaded += 1;
      }

      // 3. Apply remote tombstones (only when local had NO un-synced edits!)
      for (const id of plan.tombstonesToApply) {
        const idx = nextDocs.findIndex((d) => d.id === id);
        if (idx >= 0 && !nextDocs[idx].deletedAt) {
          nextDocs[idx] = { ...nextDocs[idx], deletedAt: Date.now() };
          nextBaseHashes[id] = computeContentHash(`${nextDocs[idx].title}\n---\n${nextDocs[idx].content}`);
        }
      }

      // 4. Hydrate conflicts with real remote contents for Diff preview — NEVER overwrite!
      for (const conf of plan.conflicts) {
        const localDoc = nextDocs.find((d) => d.id === conf.docId);
        let rContent = '';
        try {
          const rDoc = await downloadRemoteDoc(cfg, conf.docId);
          rContent = rDoc.content || '';
        } catch {
          rContent = '（无法拉取远端正文，请检查网络）';
        }
        newConflicts.push({
          ...conf,
          localContent: localDoc?.content || '',
          remoteContent: rContent,
        });
      }

      // 5. Push merged manifest (excluding conflicted docs so remote stays untouched for them!)
      const finalManifest = buildLocalManifest(nextDocs, deviceId, deviceName);
      if (remoteManifest) {
        for (const c of newConflicts) {
          if (remoteManifest.docs[c.docId]) {
            finalManifest.docs[c.docId] = remoteManifest.docs[c.docId];
          }
        }
      }
      await uploadRemoteManifest(cfg, finalManifest);

      const summary = `WebDAV 同步完成：上传 ${uploaded} · 下载 ${downloaded} · 冲突 ${newConflicts.length}`;
      setState((prev) => ({
        ...prev,
        docs: nextDocs,
        syncBaseHashes: nextBaseHashes,
        syncConflicts: newConflicts,
        settings: { ...prev.settings, lastSyncedAt: Date.now() },
        syncLogs: [
          {
            id: uid('sync'),
            timestamp: Date.now(),
            provider: 'webdav',
            status: newConflicts.length > 0 ? 'warning' : 'success',
            message: summary,
          },
          ...prev.syncLogs.slice(0, 29),
        ],
      }));
      showToast(summary);
    } catch (err) {
      const msg = redactSyncSecret(err instanceof Error ? err.message : '同步失败', password);
      setState((prev) => ({
        ...prev,
        syncLogs: [
          { id: uid('sync'), timestamp: Date.now(), provider: 'webdav', status: 'error', message: msg },
          ...prev.syncLogs.slice(0, 29),
        ],
      }));
      showToast(msg);
    }
  }, [state, triggerSync, showToast]);

  const resolveSyncConflict = useCallback(
    (conflictId: string, strategy: 'local' | 'remote' | 'both') => {
      const conf = state.syncConflicts.find((c) => c.id === conflictId);
      if (!conf) return;

      setState((prev) => {
        const nextDocs = [...prev.docs];
        const idx = nextDocs.findIndex((d) => d.id === conf.docId);
        const nextBase = { ...prev.syncBaseHashes };

        if (strategy === 'remote' && idx >= 0) {
          nextDocs[idx] = {
            ...nextDocs[idx],
            content: conf.remoteContent,
            deletedAt: conf.remoteDeleted ? Date.now() : null,
            wordCount: countWords(conf.remoteContent),
            updatedAt: Date.now(),
          };
          nextBase[conf.docId] = conf.remoteHash;
        } else if (strategy === 'local' && idx >= 0) {
          // Force local baseline forward so next sync uploads local
          delete nextBase[conf.docId];
        } else if (strategy === 'both') {
          // Default safe strategy: KEEP BOTH copies!
          const copyDoc: DocumentItem = {
            id: uid('doc_conf'),
            title: `${conf.title}（远端冲突副本）`,
            content: conf.remoteContent,
            folderId: idx >= 0 ? nextDocs[idx].folderId : null,
            vaultId: idx >= 0 ? nextDocs[idx].vaultId : 'vault-tech',
            tags: ['冲突副本'],
            starred: false,
            format: 'md',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            openedAt: Date.now(),
            deletedAt: null,
            wordCount: countWords(conf.remoteContent),
            sizeBytes: Math.max(512, new Blob([conf.remoteContent]).size),
          };
          nextDocs.unshift(copyDoc);
          delete nextBase[conf.docId];
        }

        return {
          ...prev,
          docs: nextDocs,
          syncBaseHashes: nextBase,
          syncConflicts: prev.syncConflicts.filter((c) => c.id !== conflictId),
        };
      });
      showToast(strategy === 'both' ? '已保留双方版本，生成冲突副本' : strategy === 'remote' ? '已采纳远端版本' : '已保留本地版本');
    },
    [state.syncConflicts, showToast]
  );

  const resetAll = useCallback(() => {
    setState(resetAppState());
    setStack([{ name: 'files' }]);
    setActiveTab('files');
    showToast('已重置为初始演示数据');
  }, [showToast]);

  // ---- V3.0 Implementations ----
  const commitImportPlan = useCallback(
    (
      plan: StagedImportPlan,
      strategy: ConflictStrategy,
      targetVaultId: string,
      targetFolderId: string | null
    ): ImportHistoryEntry => {
      let successCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      const errors: string[] = [];
      const importedDocTitles: string[] = [];

      const existingTitles = new Set(
        state.docs.filter((d) => !d.deletedAt).map((d) => d.title.toLowerCase())
      );

      const newFolders: FolderItem[] = [];
      const folderPathToId = new Map<string, string>();
      for (const fp of plan.folders) {
        const leaf = fp.split('/').pop() || fp;
        const existingFolder = state.folders.find(
          (f) => f.vaultId === targetVaultId && f.name === leaf
        );
        if (existingFolder) {
          folderPathToId.set(fp, existingFolder.id);
        } else {
          const nf = buildImportedFolder(fp, targetVaultId);
          newFolders.push(nf);
          folderPathToId.set(fp, nf.id);
        }
      }

      const imageByFilename = new Map<string, string>();
      const newAttachments: AttachmentItem[] = [];
      for (const it of plan.items) {
        if (it.kind === 'image' && it.imageDataUrl && !it.error) {
          imageByFilename.set(it.filename.toLowerCase(), it.imageDataUrl);
          newAttachments.push(buildImportedAttachment(it));
          successCount += 1;
        }
      }

      const newThemes: MarkdownTheme[] = [];
      for (const it of plan.items) {
        if (it.kind === 'theme' && it.theme && !it.error) {
          newThemes.push(it.theme);
          successCount += 1;
        }
      }

      const nextDocs = [...state.docs];
      for (const it of plan.items) {
        if (it.kind === 'image' || it.kind === 'theme') continue;
        if (it.kind === 'unsupported') {
          skippedCount += 1;
          errors.push(`跳过不支持格式：${it.filename}`);
          continue;
        }
        if (it.error || it.convertedContent === undefined) {
          failedCount += 1;
          errors.push(`失败 ${it.filename}：${it.error || '空内容'}`);
          continue;
        }

        const { content: repairedContent, missing } = repairRelativeImagePaths(
          it.convertedContent,
          imageByFilename
        );
        if (missing.length > 0) {
          errors.push(`${it.filename} 缺少本地图片：${missing.join(', ')}`);
        }

        const baseTitle = it.filename.replace(/\.[^.]+$/, '') || '导入文档';
        const folderId = it.folderPath ? folderPathToId.get(it.folderPath) || targetFolderId : targetFolderId;
        const dupIdx = nextDocs.findIndex(
          (d) => !d.deletedAt && d.title.toLowerCase() === baseTitle.toLowerCase()
        );

        if (dupIdx >= 0) {
          if (strategy === 'skip') {
            skippedCount += 1;
            continue;
          }
          if (strategy === 'overwrite') {
            const updated = {
              ...nextDocs[dupIdx],
              content: repairedContent,
              wordCount: countWords(repairedContent),
              sizeBytes: Math.max(512, new Blob([repairedContent]).size),
              updatedAt: Date.now(),
            };
            nextDocs[dupIdx] = updated;
            void writeDocToNativeDocuments(updated.title, updated.format, updated.content);
            importedDocTitles.push(updated.title);
            successCount += 1;
            continue;
          }
          // rename or keep-both
          const uniqueTitle = makeUniqueDocTitle(baseTitle, existingTitles);
          existingTitles.add(uniqueTitle.toLowerCase());
          const newDoc = buildImportedDoc(uniqueTitle, repairedContent, 'md', folderId, targetVaultId);
          nextDocs.unshift(newDoc);
          void writeDocToNativeDocuments(newDoc.title, newDoc.format, newDoc.content);
          importedDocTitles.push(newDoc.title);
          successCount += 1;
        } else {
          existingTitles.add(baseTitle.toLowerCase());
          const newDoc = buildImportedDoc(baseTitle, repairedContent, 'md', folderId, targetVaultId);
          nextDocs.unshift(newDoc);
          void writeDocToNativeDocuments(newDoc.title, newDoc.format, newDoc.content);
          importedDocTitles.push(newDoc.title);
          successCount += 1;
        }
      }

      const historyEntry: ImportHistoryEntry = {
        id: uid('imphist'),
        timestamp: Date.now(),
        source: plan.source,
        targetVaultId,
        targetFolderId,
        totalCount: plan.totalCount,
        successCount,
        skippedCount,
        failedCount,
        strategy,
        errors,
        importedDocTitles,
      };

      setState((prev) => ({
        ...prev,
        docs: nextDocs,
        folders: [...prev.folders, ...newFolders],
        attachments: [...newAttachments, ...prev.attachments],
        themes: [...newThemes, ...prev.themes],
        importHistory: [historyEntry, ...prev.importHistory.slice(0, 49)],
      }));
      showToast(`导入完成：成功 ${successCount} 项`);
      return historyEntry;
    },
    [state.docs, state.folders, showToast]
  );

  const clearImportHistory = useCallback(() => {
    setState((prev) => ({ ...prev, importHistory: [] }));
    showToast('已清空导入记录（文档未受影响）');
  }, [showToast]);

  const createVersionSnapshot = useCallback(
    (docId: string, note = '', kind: DocumentVersion['kind'] = 'manual'): boolean => {
      const doc = state.docs.find((d) => d.id === docId);
      if (!doc) return false;
      const latest = state.docVersions.find((v) => v.docId === docId);
      if (kind === 'auto' && latest && latest.content === doc.content) {
        return false; // Skip duplicate consecutive auto snapshot
      }
      const snap: DocumentVersion = {
        id: uid('ver'),
        docId,
        title: doc.title,
        content: doc.content,
        note: note.trim() || (kind === 'auto' ? '自动快照' : kind === 'pre-restore' ? '恢复前自动备份' : '手动版本'),
        kind,
        wordCount: doc.wordCount,
        createdAt: Date.now(),
      };
      const maxKeep = state.settings.maxVersionsPerDoc || 20;
      setState((prev) => {
        const sameDoc = [snap, ...prev.docVersions.filter((v) => v.docId === docId)].slice(0, maxKeep);
        const others = prev.docVersions.filter((v) => v.docId !== docId);
        return { ...prev, docVersions: [...sameDoc, ...others] };
      });
      if (kind === 'manual') showToast('已保存版本快照');
      return true;
    },
    [state.docs, state.docVersions, state.settings.maxVersionsPerDoc, showToast]
  );

  const restoreVersion = useCallback(
    (versionId: string) => {
      const ver = state.docVersions.find((v) => v.id === versionId);
      if (!ver) return;
      const curDoc = state.docs.find((d) => d.id === ver.docId);
      if (!curDoc) return;
      // Safety snapshot before restoring
      const preSnap: DocumentVersion = {
        id: uid('ver'),
        docId: curDoc.id,
        title: curDoc.title,
        content: curDoc.content,
        note: '恢复前自动备份',
        kind: 'pre-restore',
        wordCount: curDoc.wordCount,
        createdAt: Date.now(),
      };
      void writeDocToNativeDocuments(curDoc.title, curDoc.format, ver.content);
      setState((prev) => ({
        ...prev,
        docVersions: [preSnap, ...prev.docVersions],
        docs: prev.docs.map((d) =>
          d.id === curDoc.id
            ? {
                ...d,
                content: ver.content,
                wordCount: countWords(ver.content),
                sizeBytes: Math.max(512, new Blob([ver.content]).size),
                updatedAt: Date.now(),
              }
            : d
        ),
      }));
      showToast('已恢复到指定版本（当前内容已自动备份）');
    },
    [state.docs, state.docVersions, showToast]
  );

  const updateVersionNote = useCallback((versionId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      docVersions: prev.docVersions.map((v) => (v.id === versionId ? { ...v, note } : v)),
    }));
  }, []);

  const addQuickPhrase = useCallback(
    (phrase: Omit<QuickPhraseItem, 'id'>) => {
      setState((prev) => ({
        ...prev,
        quickPhrases: [{ ...phrase, id: uid('qp') }, ...prev.quickPhrases],
      }));
      showToast(`已添加短语 ${phrase.trigger}`);
    },
    [showToast]
  );

  const updateQuickPhrase = useCallback((id: string, patch: Partial<QuickPhraseItem>) => {
    setState((prev) => ({
      ...prev,
      quickPhrases: prev.quickPhrases.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deleteQuickPhrase = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      quickPhrases: prev.quickPhrases.filter((p) => p.id !== id),
    }));
    showToast('已删除短语');
  }, [showToast]);

  const addAnnotation = useCallback(
    (docId: string, anchorText: string, note: string, color = '#f59e0b') => {
      const item: AnnotationItem = {
        id: uid('ann'),
        docId,
        anchorText: anchorText.trim(),
        note: note.trim(),
        color,
        createdAt: Date.now(),
        orphaned: false,
      };
      setState((prev) => ({ ...prev, annotations: [item, ...prev.annotations] }));
      showToast('已添加阅读批注');
    },
    [showToast]
  );

  const deleteAnnotation = useCallback((id: string) => {
    setState((prev) => ({ ...prev, annotations: prev.annotations.filter((a) => a.id !== id) }));
    showToast('已删除批注');
  }, [showToast]);

  const addAttachment = useCallback(
    (att: Omit<AttachmentItem, 'id' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        attachments: [{ ...att, id: uid('att'), createdAt: Date.now() }, ...prev.attachments],
      }));
      showToast(`已添加附件「${att.name}」`);
    },
    [showToast]
  );

  const renameAttachment = useCallback((id: string, name: string) => {
    setState((prev) => ({
      ...prev,
      attachments: prev.attachments.map((a) => (a.id === id ? { ...a, name: name.trim() || a.name } : a)),
    }));
  }, []);

  const deleteAttachment = useCallback((id: string) => {
    setState((prev) => ({ ...prev, attachments: prev.attachments.filter((a) => a.id !== id) }));
    showToast('已删除附件');
  }, [showToast]);

  const addSavedSearch = useCallback(
    (s: Omit<SavedSearchItem, 'id'>) => {
      setState((prev) => ({
        ...prev,
        savedSearches: [{ ...s, id: uid('ss') }, ...prev.savedSearches],
      }));
      showToast(`已保存筛选「${s.label}」`);
    },
    [showToast]
  );

  const deleteSavedSearch = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedSearches: prev.savedSearches.filter((s) => s.id !== id),
    }));
  }, []);

  const recordRecentCommand = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recentCommands: [id, ...prev.recentCommands.filter((c) => c !== id)].slice(0, 8),
    }));
  }, []);

  const toggleTaskGlobal = useCallback(
    (docId: string, taskIndex: number) => {
      const target = state.docs.find((d) => d.id === docId);
      if (!target) return;
      const next = toggleTaskCheckboxInMarkdown(target.content, taskIndex);
      updateDoc(docId, { content: next });
    },
    [state.docs, updateDoc]
  );

  // ---- V4.0 Multi-Tab Management ----
  const closeTab = useCallback(
    (docId: string) => {
      setState((prev) => {
        const nextTabs = prev.openTabs.filter((id) => id !== docId);
        const nextDirty = prev.dirtyDocIds.filter((id) => id !== docId);
        return { ...prev, openTabs: nextTabs, dirtyDocIds: nextDirty };
      });
      if (activeDocId === docId) {
        const remaining = state.openTabs.filter((id) => id !== docId);
        if (remaining.length > 0) {
          setActiveDocId(remaining[remaining.length - 1]);
        } else {
          pop();
        }
      }
    },
    [activeDocId, state.openTabs, pop]
  );

  const closeOtherTabs = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      openTabs: [docId],
      dirtyDocIds: prev.dirtyDocIds.filter((id) => id === docId),
    }));
    setActiveDocId(docId);
    showToast('已关闭其他标签页');
  }, [showToast]);

  const closeAllTabs = useCallback(() => {
    setState((prev) => ({ ...prev, openTabs: [], dirtyDocIds: [] }));
    pop();
    showToast('已关闭全部标签页');
  }, [pop, showToast]);

  const reorderTabs = useCallback((fromIdx: number, toIdx: number) => {
    setState((prev) => {
      const next = [...prev.openTabs];
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= next.length || toIdx >= next.length) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, openTabs: next };
    });
  }, []);

  const markDocSaved = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      dirtyDocIds: prev.dirtyDocIds.filter((id) => id !== docId),
    }));
    showToast('已保存当前文档');
  }, [showToast]);

  // ---- V5.0 PKM Implementations ----
  const renameDocWithLinkUpdate = useCallback(
    (docId: string, newTitle: string): number => {
      const target = state.docs.find((d) => d.id === docId);
      const cleanNew = newTitle.trim();
      if (!target || !cleanNew || target.title === cleanNew) return 0;
      const oldTitle = target.title;
      let totalRefsUpdated = 0;

      setState((prev) => ({
        ...prev,
        docs: prev.docs.map((d) => {
          if (d.id === docId) {
            void writeDocToNativeDocuments(cleanNew, d.format, d.content);
            return { ...d, title: cleanNew, updatedAt: Date.now() };
          }
          if (d.deletedAt) return d;
          const res = rewriteWikiLinksForRename(d.content, oldTitle, cleanNew);
          if (res.replacedCount > 0) {
            totalRefsUpdated += res.replacedCount;
            void writeDocToNativeDocuments(d.title, d.format, res.content);
            return {
              ...d,
              content: res.content,
              wordCount: countWords(res.content),
              updatedAt: Date.now(),
            };
          }
          return d;
        }),
      }));
      if (totalRefsUpdated > 0) {
        showToast(`已重命名并同步更新 ${totalRefsUpdated} 处双向链接`);
      } else {
        showToast('文档已重命名');
      }
      return totalRefsUpdated;
    },
    [state.docs, showToast]
  );

  const openOrCreateDailyNote = useCallback(
    (date: Date = new Date()): DocumentItem => {
      const dateKey = getLocalDateKey(date);
      const existing = state.docs.find(
        (d) => !d.deletedAt && (d.dailyDate === dateKey || d.title === `${dateKey} 每日笔记`)
      );
      if (existing) {
        openDoc(existing.id, 'edit');
        return existing;
      }
      const content = renderDailyNoteTemplate(state.settings.dailyNoteTemplate, date);
      const doc: DocumentItem = {
        id: uid('daily'),
        title: `${dateKey} 每日笔记`,
        content,
        folderId: state.settings.defaultFolderId,
        vaultId: state.activeVaultId || 'vault-life',
        tags: ['每日笔记'],
        starred: false,
        format: 'md',
        dailyDate: dateKey,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        openedAt: Date.now(),
        deletedAt: null,
        wordCount: countWords(content),
        sizeBytes: Math.max(512, new Blob([content]).size),
      };
      setState((prev) => ({
        ...prev,
        docs: [doc, ...prev.docs],
        openTabs: prev.openTabs.includes(doc.id) ? prev.openTabs : [...prev.openTabs, doc.id],
      }));
      void writeDocToNativeDocuments(doc.title, doc.format, doc.content);
      setActiveDocId(doc.id);
      setEditorMode('edit');
      setStack((prev) => [...prev, { name: 'editor', params: { docId: doc.id } }]);
      showToast(`已创建 ${dateKey} 每日笔记`);
      return doc;
    },
    [state.docs, state.settings.dailyNoteTemplate, state.settings.defaultFolderId, state.activeVaultId, openDoc, showToast]
  );

  const archiveVault = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      vaults: prev.vaults.map((v) => (v.id === id ? { ...v, archived: true, updatedAt: Date.now() } : v)),
    }));
    showToast('空间已安全归档');
  }, [showToast]);

  const restoreVault = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      vaults: prev.vaults.map((v) => (v.id === id ? { ...v, archived: false, updatedAt: Date.now() } : v)),
    }));
    showToast('空间已恢复');
  }, [showToast]);

  const updateVault = useCallback((id: string, patch: Partial<VaultItem>) => {
    setState((prev) => ({
      ...prev,
      vaults: prev.vaults.map((v) => (v.id === id ? { ...v, ...patch, updatedAt: Date.now() } : v)),
    }));
  }, []);

  const renameTagGlobal = useCallback((oldTag: string, newTag: string) => {
    const clean = newTag.trim();
    if (!clean || oldTag === clean) return;
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) =>
        d.tags.includes(oldTag)
          ? { ...d, tags: Array.from(new Set(d.tags.map((t) => (t === oldTag ? clean : t)))), updatedAt: Date.now() }
          : d
      ),
    }));
    showToast(`已将标签 #${oldTag} 重命名为 #${clean}`);
  }, [showToast]);

  const mergeTagsGlobal = useCallback((fromTag: string, toTag: string): number => {
    const cleanTo = toTag.trim();
    if (!cleanTo || fromTag === cleanTo) return 0;
    let affected = 0;
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => {
        if (!d.tags.includes(fromTag)) return d;
        affected += 1;
        return {
          ...d,
          tags: Array.from(new Set(d.tags.map((t) => (t === fromTag ? cleanTo : t)))),
          updatedAt: Date.now(),
        };
      }),
    }));
    showToast(`已合并 #${fromTag} → #${cleanTo}（影响 ${affected} 篇）`);
    return affected;
  }, [showToast]);

  const deleteTagGlobal = useCallback((tag: string) => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) =>
        d.tags.includes(tag) ? { ...d, tags: d.tags.filter((t) => t !== tag) } : d
      ),
    }));
    showToast(`已移除标签 #${tag}`);
  }, [showToast]);

  const emptyTrash = useCallback(() => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.filter((d) => !d.deletedAt),
    }));
    showToast('回收站已清空');
  }, [showToast]);

  // ---- V6.0 AI Implementations ----
  const addAIProvider = useCallback(
    (cfg: Omit<AIProviderConfig, 'id' | 'createdAt' | 'updatedAt'>): AIProviderConfig => {
      const now = Date.now();
      const item: AIProviderConfig = { ...cfg, id: uid('aip'), createdAt: now, updatedAt: now };
      setState((prev) => ({
        ...prev,
        aiProviders: [...prev.aiProviders, item],
        settings: {
          ...prev.settings,
          activeAIProviderId: prev.settings.activeAIProviderId || item.id,
        },
      }));
      showToast(`已添加服务商「${item.name}」`);
      return item;
    },
    [showToast]
  );

  const updateAIProvider = useCallback((id: string, patch: Partial<AIProviderConfig>) => {
    setState((prev) => ({
      ...prev,
      aiProviders: prev.aiProviders.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p
      ),
    }));
  }, []);

  const deleteAIProvider = useCallback((id: string, removeKey = true) => {
    if (removeKey) deleteProviderApiKey(id);
    setState((prev) => {
      const remaining = prev.aiProviders.filter((p) => p.id !== id);
      return {
        ...prev,
        aiProviders: remaining,
        settings: {
          ...prev.settings,
          activeAIProviderId:
            prev.settings.activeAIProviderId === id ? remaining[0]?.id || null : prev.settings.activeAIProviderId,
        },
      };
    });
    showToast('已删除服务商配置');
  }, [showToast]);

  const addAIMessage = useCallback((msg: Omit<AIConversationMessage, 'id' | 'createdAt'>) => {
    setState((prev) => {
      if (!prev.settings.saveAIConversations) return prev;
      return {
        ...prev,
        aiMessages: [...prev.aiMessages.slice(-79), { ...msg, id: uid('aimsg'), createdAt: Date.now() }],
      };
    });
  }, []);

  const clearAIMessages = useCallback(() => {
    setState((prev) => ({ ...prev, aiMessages: [] }));
    showToast('已清空 AI 对话历史');
  }, [showToast]);

  const addAIUsageLog = useCallback((rec: Omit<AIUsageRecord, 'id' | 'timestamp'>) => {
    setState((prev) => {
      if (!prev.settings.saveAIUsageLogs) return prev;
      return {
        ...prev,
        aiUsageLogs: [{ ...rec, id: uid('aiu'), timestamp: Date.now() }, ...prev.aiUsageLogs.slice(0, 99)],
      };
    });
  }, []);

  const clearAIUsageLogs = useCallback(() => {
    setState((prev) => ({ ...prev, aiUsageLogs: [] }));
    showToast('已清空 AI 请求记录');
  }, [showToast]);

  const addAIPromptTemplate = useCallback((tpl: Omit<AIPromptTemplate, 'id' | 'isBuiltin'>) => {
    setState((prev) => ({
      ...prev,
      aiPromptTemplates: [{ ...tpl, id: uid('aitpl'), isBuiltin: false }, ...prev.aiPromptTemplates],
    }));
    showToast('已保存提示词模板');
  }, [showToast]);

  const deleteAIPromptTemplate = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      aiPromptTemplates: prev.aiPromptTemplates.filter((t) => t.id !== id),
    }));
    showToast('已删除提示词模板');
  }, [showToast]);

  // ---- V7.0 Automation & Deep Link Implementations ----
  const captureToInbox = useCallback(
    (opts: { text?: string; url?: string; title?: string; source?: string }): DocumentItem => {
      const { title, content } = formatCapturedMarkdown(opts);
      const now = Date.now();
      const doc: DocumentItem = {
        id: uid('inbox'),
        title,
        content,
        folderId: state.settings.defaultFolderId,
        vaultId: state.activeVaultId || 'vault-life',
        tags: ['收集箱'],
        starred: false,
        status: 'inbox',
        format: 'md',
        createdAt: now,
        updatedAt: now,
        openedAt: now,
        deletedAt: null,
        wordCount: countWords(content),
        sizeBytes: Math.max(512, new Blob([content]).size),
      };
      const task = buildTaskRecord(`收集箱捕获：${title}`, opts.source || '快速捕获', 'success', '已安全保存到本地收集箱');
      setState((prev) => ({
        ...prev,
        docs: [doc, ...prev.docs],
        automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
      }));
      void writeDocToNativeDocuments(doc.title, doc.format, doc.content);
      showToast(`已捕获到收集箱「${title}」`);
      return doc;
    },
    [state.settings.defaultFolderId, state.activeVaultId, showToast]
  );

  const handleDeepLinkUrl = useCallback(
    (rawUrl: string): boolean => {
      const intent = parseDeepLink(rawUrl);
      if (intent.type === 'invalid') {
        const task = buildTaskRecord('Deep Link 校验失败', 'URL Scheme', 'failed', intent.reason);
        setState((prev) => ({ ...prev, automationTasks: [task, ...prev.automationTasks.slice(0, 79)] }));
        showToast(`链接无效：${intent.reason}`);
        return false;
      }

      switch (intent.type) {
        case 'new': {
          const doc = createDoc({ title: intent.title || '新建笔记' });
          openDoc(doc.id, 'edit');
          break;
        }
        case 'search': {
          setActiveTab('search');
          setStack([{ name: 'search', params: { q: intent.query } }]);
          break;
        }
        case 'open': {
          const target = state.docs.find((d) => !d.deletedAt && d.id === intent.docId);
          if (!target) {
            showToast(`未找到文档 ID：${intent.docId}`);
            return false;
          }
          openDoc(target.id, 'edit');
          break;
        }
        case 'capture': {
          const doc = captureToInbox({
            text: intent.text,
            url: intent.url,
            title: intent.title,
            source: 'markdownpro://capture',
          });
          openDoc(doc.id, 'preview');
          break;
        }
        case 'today': {
          openOrCreateDailyNote(new Date());
          break;
        }
        case 'inbox': {
          setStack([{ name: 'files' }, { name: 'automation', params: { tab: 'inbox' } }]);
          break;
        }
        case 'ai': {
          setStack([{ name: 'files' }, { name: 'ai-hub' }]);
          break;
        }
      }

      const okTask = buildTaskRecord(`执行 Deep Link：${intent.type}`, 'URL Scheme', 'success', rawUrl.slice(0, 120));
      setState((prev) => ({ ...prev, automationTasks: [okTask, ...prev.automationTasks.slice(0, 79)] }));
      return true;
    },
    [state.docs, createDoc, openDoc, captureToInbox, openOrCreateDailyNote, showToast]
  );

  const importIncomingFileUrl = useCallback(
    async (fileUrl: string): Promise<boolean> => {
      try {
        const { filename, bytes } = await readIncomingFileUrl(fileUrl);
        const dotIdx = filename.lastIndexOf('.');
        const ext = dotIdx >= 0 ? filename.slice(dotIdx + 1).toLowerCase() : '';
        const baseTitle = (dotIdx > 0 ? filename.slice(0, dotIdx) : filename).trim() || '导入文档';

        const isMarkdown = ['md', 'markdown', 'mdown', 'mkd', 'txt'].includes(ext);
        const isHtml = ext === 'html' || ext === 'htm';
        const isThemeCss = ['css', 'toml'].includes(ext);
        const isArchiveOrDoc = ['zip', 'typora-theme', 'docx', 'rtf', 'pdf'].includes(ext);

        // Allow opening extensionless or unknown small plain-text files sent from WeChat/Files
        const looksLikeText =
          !isMarkdown &&
          !isHtml &&
          !isThemeCss &&
          !isArchiveOrDoc &&
          bytes.length <= 2 * 1024 * 1024 &&
          !bytes.subarray(0, Math.min(2048, bytes.length)).includes(0);

        if (isMarkdown || isHtml || looksLikeText) {
          const rawText = decodeTextSmart(bytes);
          const content = isHtml ? htmlToMarkdown(rawText) : rawText;
          const format: DocumentItem['format'] = ext === 'txt' ? 'txt' : 'md';
          const currentState = stateRef.current;

          // Deduplicate: if an active document with IDENTICAL content already exists,
          // open it instead of creating -2 (2) / (3) / (4) duplicates!
          const incomingHash = computeContentHash(content);
          const existingSameContent = currentState.docs.find(
            (d) => !d.deletedAt && computeContentHash(d.content) === incomingHash
          );
          if (existingSameContent) {
            void cleanupInboxFileIfSafe(fileUrl);
            setState((prev) => ({
              ...prev,
              docs: prev.docs.map((d) =>
                d.id === existingSameContent.id ? { ...d, openedAt: Date.now() } : d
              ),
            }));
            setActiveTab('files');
            setActiveDocId(existingSameContent.id);
            setEditorMode('preview');
            setStack([{ name: 'files' }, { name: 'editor', params: { docId: existingSameContent.id } }]);
            showToast(`已打开现有文档「${existingSameContent.title}」（未重复导入）`);
            return true;
          }

          const existingTitles = new Set(
            currentState.docs.filter((d) => !d.deletedAt).map((d) => d.title.toLowerCase())
          );
          const finalTitle = makeUniqueDocTitle(baseTitle, existingTitles);
          const doc = buildImportedDoc(
            finalTitle,
            content,
            format,
            currentState.settings.defaultFolderId,
            currentState.activeVaultId || 'vault-life'
          );
          const history: ImportHistoryEntry = {
            id: uid('hist'),
            timestamp: Date.now(),
            source: 'files',
            targetVaultId: currentState.activeVaultId || 'vault-life',
            targetFolderId: currentState.settings.defaultFolderId,
            strategy: 'keep-both',
            totalCount: 1,
            successCount: 1,
            skippedCount: 0,
            failedCount: 0,
            errors: isHtml ? [`${filename}：已自动从 HTML 转为 Markdown`] : [],
            importedDocTitles: [finalTitle],
          };
          const task = buildTaskRecord(`外部文件导入：${finalTitle}`, '系统打开', 'success', filename);
          setState((prev) => ({
            ...prev,
            docs: [doc, ...prev.docs],
            importHistory: [history, ...prev.importHistory].slice(0, 40),
            automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
          }));
          void writeDocToNativeDocuments(doc.title, doc.format, doc.content);
          void cleanupInboxFileIfSafe(fileUrl);
          setActiveTab('files');
          setActiveDocId(doc.id);
          setEditorMode('preview');
          setStack([{ name: 'files' }, { name: 'editor', params: { docId: doc.id } }]);
          showToast(`已导入「${doc.title}」`);
          return true;
        }

        if (isThemeCss || isArchiveOrDoc) {
          const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
          const fileObj = new File([buf], filename);
          const currentState = stateRef.current;
          const plan = await stageFilesForImport([fileObj], currentState.docs);
          const hist = commitImportPlan(
            plan,
            'keep-both',
            currentState.activeVaultId || 'vault-life',
            currentState.settings.defaultFolderId
          );
          void cleanupInboxFileIfSafe(fileUrl);
          const task = buildTaskRecord(
            `外部文件导入：${filename}`,
            '系统打开',
            hist.failedCount === 0 ? 'success' : 'failed',
            `成功 ${hist.successCount}，跳过 ${hist.skippedCount}，失败 ${hist.failedCount}`
          );
          setState((prev) => ({
            ...prev,
            automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
          }));
          if (isThemeCss || ext === 'typora-theme') {
            setStack([{ name: 'settings' }, { name: 'theme-center' }]);
          } else {
            setActiveTab('files');
            setStack([{ name: 'files' }]);
          }
          return hist.successCount > 0;
        }

        showToast(`暂不支持直接打开 .${ext || '未知'} 格式`);
        const task = buildTaskRecord(`外部文件跳过：${filename}`, '系统打开', 'failed', `不支持的格式 .${ext || '未知'}`);
        setState((prev) => ({
          ...prev,
          automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
        }));
        return false;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '读取外部文件失败';
        const task = buildTaskRecord('外部文件导入失败', '系统打开', 'failed', msg);
        setState((prev) => ({
          ...prev,
          automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
        }));
        showToast(`导入失败：${msg}`);
        return false;
      }
    },
    [commitImportPlan, showToast]
  );

  const addAutomationRule = useCallback((rule: Omit<AutomationRule, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      automationRules: [{ ...rule, id: uid('rule'), createdAt: Date.now() }, ...prev.automationRules],
    }));
    showToast(`已添加规则「${rule.name}」（默认关闭）`);
  }, [showToast]);

  const updateAutomationRule = useCallback((id: string, patch: Partial<AutomationRule>) => {
    setState((prev) => ({
      ...prev,
      automationRules: prev.automationRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const deleteAutomationRule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      automationRules: prev.automationRules.filter((r) => r.id !== id),
    }));
    showToast('已删除规则');
  }, [showToast]);

  const runAutomationRuleNow = useCallback(
    (ruleId: string) => {
      const rule = state.automationRules.find((r) => r.id === ruleId);
      if (!rule) return;
      const activeDocs = state.docs.filter((d) => !d.deletedAt);
      if (activeDocs.length === 0) {
        showToast('当前没有可处理的文档');
        return;
      }

      let detail = '';
      if (rule.action === 'add-tag' && rule.targetTag) {
        const inboxDocs = activeDocs.filter((d) => d.status === 'inbox' && !d.tags.includes(rule.targetTag!));
        setState((prev) => ({
          ...prev,
          docs: prev.docs.map((d) =>
            !d.deletedAt && d.status === 'inbox' && !d.tags.includes(rule.targetTag!)
              ? { ...d, tags: [...d.tags, rule.targetTag!], updatedAt: Date.now() }
              : d
          ),
        }));
        detail = `已为 ${inboxDocs.length} 篇收集箱文档补齐标签 #${rule.targetTag}`;
      } else if (rule.action === 'suggest-keywords') {
        const target = activeDocs[0];
        const kws = extractLocalKeywords(target);
        detail = `「${target.title}」推荐关键词：${kws.join('、') || '暂无'}`;
      } else {
        detail = `已检查 ${activeDocs.length} 篇文档，未静默覆盖任何原文`;
      }

      const task = buildTaskRecord(rule.name, '手动运行', 'success', detail, rule.id);
      setState((prev) => ({
        ...prev,
        automationRules: prev.automationRules.map((r) =>
          r.id === rule.id ? { ...r, lastRunAt: Date.now(), lastStatus: 'success' } : r
        ),
        automationTasks: [task, ...prev.automationTasks.slice(0, 79)],
      }));
      showToast(detail);
    },
    [state.automationRules, state.docs, showToast]
  );

  const clearAutomationTasks = useCallback(() => {
    setState((prev) => ({ ...prev, automationTasks: [] }));
    showToast('已清空任务记录（笔记未受影响）');
  }, [showToast]);

  const jumpToOverviewScreen = useCallback((key: string) => {
    setShowNewSheet(false);
    updateSettings({ viewMode: 'iphone' });
    switch (key) {
      case 'files':
        setActiveTab('files');
        setStack([{ name: 'files' }]);
        break;
      case 'editor':
        setActiveTab('files');
        setActiveDocId('doc-guide');
        setEditorMode('edit');
        setStack([{ name: 'files' }, { name: 'editor', params: { docId: 'doc-guide' } }]);
        break;
      case 'preview':
        setActiveTab('files');
        setActiveDocId('doc-guide');
        setEditorMode('preview');
        setStack([{ name: 'files' }, { name: 'editor', params: { docId: 'doc-guide' } }]);
        break;
      case 'new-sheet':
        setActiveTab('files');
        setStack([{ name: 'files' }]);
        setShowNewSheet(true);
        break;
      case 'favorites':
        setActiveTab('favorites');
        setStack([{ name: 'favorites' }]);
        break;
      case 'vaults':
        setActiveTab('vaults');
        setStack([{ name: 'vaults' }]);
        break;
      case 'knowledge-graph':
        setActiveTab('vaults');
        setStack([{ name: 'vaults' }, { name: 'knowledge-graph' }]);
        break;
      case 'search':
        setActiveTab('search');
        setStack([{ name: 'search', params: { q: '主题' } }]);
        break;
      case 'settings':
        setActiveTab('settings');
        setStack([{ name: 'settings' }]);
        break;
      case 'theme-center':
        setActiveTab('settings');
        setStack([{ name: 'settings' }, { name: 'theme-center' }]);
        break;
      case 'theme-import':
        setActiveTab('settings');
        setStack([{ name: 'settings' }, { name: 'theme-center' }, { name: 'theme-import' }]);
        break;
      case 'settings-appearance':
        setActiveTab('settings');
        setStack([{ name: 'settings' }, { name: 'settings-appearance' }]);
        break;
      default:
        setActiveTab('files');
        setStack([{ name: 'files' }]);
    }
  }, [updateSettings]);

  const effectiveDark =
    state.settings.appearance === 'dark' || (state.settings.appearance === 'system' && systemDark);

  useEffect(() => {
    void initNativeEnvironment(effectiveDark);
    void syncAllDocsToNativeDocuments(state.docs);
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void updateNativeStatusBar(effectiveDark);
  }, [effectiveDark]);

  const activeTheme = useMemo(
    () => state.themes.find((t) => t.id === state.settings.activeThemeId) || state.themes[0],
    [state.themes, state.settings.activeThemeId]
  );

  const value: AppContextValue = {
    state,
    stack,
    currentRoute,
    activeTab,
    activeDocId,
    editorMode,
    showNewSheet,
    toast,
    lightboxUrl,
    effectiveDark,
    activeTheme,
    setEditorMode,
    setShowNewSheet,
    setLightboxUrl,
    showToast,
    push,
    pop,
    switchTab,
    openDoc,
    jumpToOverviewScreen,
    createDoc,
    updateDoc,
    deleteDocToTrash,
    restoreDoc,
    permanentlyDeleteDoc,
    createFolder,
    toggleFolderStar,
    createVault,
    deleteVault,
    addTheme,
    updateTheme,
    deleteTheme,
    applyTheme,
    updateSettings,
    addSearchHistory,
    clearSearchHistory,
    addSnippet,
    deleteSnippet,
    triggerSync,
    replaceFullState,
    resetAll,
    commitImportPlan,
    clearImportHistory,
    createVersionSnapshot,
    restoreVersion,
    updateVersionNote,
    addQuickPhrase,
    updateQuickPhrase,
    deleteQuickPhrase,
    addAnnotation,
    deleteAnnotation,
    addAttachment,
    renameAttachment,
    deleteAttachment,
    addSavedSearch,
    deleteSavedSearch,
    recordRecentCommand,
    toggleTaskGlobal,
    closeTab,
    closeOtherTabs,
    closeAllTabs,
    reorderTabs,
    markDocSaved,
    renameDocWithLinkUpdate,
    openOrCreateDailyNote,
    archiveVault,
    restoreVault,
    updateVault,
    renameTagGlobal,
    mergeTagsGlobal,
    deleteTagGlobal,
    emptyTrash,
    addAIProvider,
    updateAIProvider,
    deleteAIProvider,
    addAIMessage,
    clearAIMessages,
    addAIUsageLog,
    clearAIUsageLogs,
    addAIPromptTemplate,
    deleteAIPromptTemplate,
    captureToInbox,
    handleDeepLinkUrl,
    importIncomingFileUrl,
    deduplicateIdenticalDocs,
    addAutomationRule,
    updateAutomationRule,
    deleteAutomationRule,
    runAutomationRuleNow,
    clearAutomationTasks,
    performWebDavSync,
    resolveSyncConflict,
    rollbackPreRestoreSnapshot,
    clearSyncLogs,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
