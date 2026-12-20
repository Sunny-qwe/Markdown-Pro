import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  AppSettings,
  AppStateData,
  CodeSnippetItem,
  DocumentItem,
  EditorMode,
  FolderItem,
  MarkdownTheme,
  RouteEntry,
  RouteName,
  TabId,
  VaultItem,
} from '../types';
import { loadAppState, resetAppState, saveAppState } from '../store/storage';
import { countWords, uid } from '../utils/format';
import {
  initNativeEnvironment,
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
      return {
        ...prev,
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
    }));
    showToast('已移入回收站');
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
    setState(next);
    showToast('已恢复备份数据');
  }, [showToast]);

  const resetAll = useCallback(() => {
    setState(resetAppState());
    setStack([{ name: 'files' }]);
    setActiveTab('files');
    showToast('已重置为初始演示数据');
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
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
