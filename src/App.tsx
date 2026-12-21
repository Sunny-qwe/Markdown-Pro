import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { AppProvider, useApp } from './store/AppContext';
import { BottomTabBar } from './components/BottomTabBar';
import { NewActionSheet } from './components/NewActionSheet';
import { FilesScreen, AllFilesScreen, FolderDetailScreen, TrashScreen } from './screens/FilesScreen';
import { EditorScreen } from './screens/EditorScreen';
import { FavoritesScreen } from './screens/FavoritesScreen';
import { VaultsScreen, VaultDetailScreen, TagsScreen } from './screens/VaultsScreen';
import { KnowledgeGraphScreen } from './screens/KnowledgeGraphScreen';
import { SearchScreen } from './screens/SearchScreen';
import {
  SettingsScreen,
  SettingsAppearanceScreen,
  SettingsSyncScreen,
  SettingsGenericScreen,
} from './screens/SettingsScreen';
import {
  ThemeCenterScreen,
  ThemeImportScreen,
  ThemeDetailScreen,
  CustomThemeScreen,
} from './screens/ThemeCenterScreen';
import {
  TemplatesScreen,
  SnippetsScreen,
  AttachmentsScreen,
  StatsScreen,
  ExportScreen,
} from './screens/ToolsScreens';
import { ImportCenterScreen } from './screens/ImportCenterScreen';
import {
  VersionHistoryScreen,
  TasksScreen,
  HealthCheckScreen,
  QuickPhrasesScreen,
  StorageManagerScreen,
} from './screens/AdvancedScreens';
import { DailyNotesScreen } from './screens/DailyNotesScreen';
import { AIScreen } from './screens/AIScreen';
import { AutomationScreen } from './screens/AutomationScreen';
import { SyncCenterScreen } from './screens/SyncCenterScreen';

const ROOT_TAB_ROUTES = new Set(['files', 'favorites', 'vaults', 'search', 'settings']);

const AppContent: React.FC = () => {
  const {
    currentRoute,
    activeTab,
    activeDocId,
    editorMode,
    setEditorMode,
    setShowNewSheet,
    switchTab,
    createDoc,
    openDoc,
    openOrCreateDailyNote,
    markDocSaved,
    pop,
    handleDeepLinkUrl,
    importIncomingFileUrl,
    effectiveDark,
    toast,
    lightboxUrl,
    setLightboxUrl,
  } = useApp();

  const isTabRoot = ROOT_TAB_ROUTES.has(currentRoute.name);
  const showFab = currentRoute.name === 'files';

  // Stable refs so Capacitor URL listener registers EXACTLY ONCE per app lifetime!
  // (Previously depending on handleDeepLinkUrl caused getLaunchUrl() to re-fire
  // every time state.docs changed — duplicating imported files & resurrecting trashed ones!)
  const handleDeepLinkRef = useRef(handleDeepLinkUrl);
  handleDeepLinkRef.current = handleDeepLinkUrl;
  const importIncomingRef = useRef(importIncomingFileUrl);
  importIncomingRef.current = importIncomingFileUrl;
  const popRef = useRef(pop);
  popRef.current = pop;
  const isTabRootRef = useRef(isTabRoot);
  isTabRootRef.current = isTabRoot;

  const launchUrlProcessedRef = useRef(false);
  const lastIncomingUrlRef = useRef<{ url: string; ts: number } | null>(null);

  // V7.0 / V8.0.3 Native iOS URL Scheme (markdownpro://) & external file:// import listener
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handleIncoming = (url: string | undefined, fromColdLaunch = false) => {
      const cleaned = (url || '').trim();
      if (!cleaned) return;
      if (fromColdLaunch) {
        if (launchUrlProcessedRef.current) return;
        launchUrlProcessedRef.current = true;
      }
      const now = Date.now();
      if (
        lastIncomingUrlRef.current &&
        lastIncomingUrlRef.current.url === cleaned &&
        now - lastIncomingUrlRef.current.ts < 3000
      ) {
        return;
      }
      lastIncomingUrlRef.current = { url: cleaned, ts: now };

      const lower = cleaned.toLowerCase();
      if (lower.startsWith('file:') || lower.startsWith('content:')) {
        void importIncomingRef.current(cleaned);
      } else {
        handleDeepLinkRef.current(cleaned);
      }
    };

    // Handle cold-launch URL ONCE (never re-run on state.docs updates!)
    void CapApp.getLaunchUrl()
      .then((res) => {
        if (res?.url) handleIncoming(res.url, true);
      })
      .catch(() => {
        // Ignore
      });

    // Handle warm-launch / switch-from-WeChat URL
    const listener = CapApp.addListener('appUrlOpen', ({ url }) => {
      handleIncoming(url, false);
    });
    return () => {
      void listener.then((h) => h.remove());
    };
  }, []);

  // V8.0.3 Global iOS Left-Edge Swipe-Back Gesture (侧滑返回)
  const [edgeDragX, setEdgeDragX] = useState(0);
  const edgeDragXRef = useRef(0);
  const edgeSwipeRef = useRef<{ x: number; y: number; ts: number; active: boolean; locked: 'h' | 'v' | null } | null>(null);

  const handleEdgeTouchStart = (e: React.TouchEvent) => {
    if (isTabRootRef.current) return;
    const t = e.touches[0];
    if (t.clientX > 32) return;
    edgeDragXRef.current = 0;
    edgeSwipeRef.current = { x: t.clientX, y: t.clientY, ts: Date.now(), active: true, locked: null };
  };

  const handleEdgeTouchMove = (e: React.TouchEvent) => {
    const st = edgeSwipeRef.current;
    if (!st || !st.active) return;
    const t = e.touches[0];
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;
    if (!st.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx > 0 && Math.abs(dx) > Math.abs(dy)) {
        st.locked = 'h';
      } else {
        st.locked = 'v';
        st.active = false;
        return;
      }
    }
    if (st.locked === 'h') {
      const clamped = Math.max(0, Math.min(window.innerWidth * 0.65, dx));
      edgeDragXRef.current = clamped;
      setEdgeDragX(clamped);
    }
  };

  const handleEdgeTouchEnd = () => {
    const st = edgeSwipeRef.current;
    edgeSwipeRef.current = null;
    const finalDx = edgeDragXRef.current;
    edgeDragXRef.current = 0;
    if (!st || st.locked !== 'h') {
      setEdgeDragX(0);
      return;
    }
    const dt = Math.max(1, Date.now() - st.ts);
    const velocity = finalDx / dt;
    if (finalDx >= 84 || (finalDx >= 45 && velocity >= 0.35)) {
      popRef.current();
    }
    setEdgeDragX(0);
  };

  // V7.0 Global External Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        const d = createDoc({ title: '新建笔记' });
        openDoc(d.id, 'edit');
      } else if (key === 's') {
        e.preventDefault();
        if (currentRoute.name === 'editor') markDocSaved(activeDocId);
      } else if (key === 'p' && currentRoute.name === 'editor') {
        e.preventDefault();
        setEditorMode(editorMode === 'preview' ? 'edit' : 'preview');
      } else if (key === 'd' && e.shiftKey) {
        e.preventDefault();
        openOrCreateDailyNote(new Date());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentRoute.name, activeDocId, editorMode, setEditorMode, createDoc, openDoc, markDocSaved, openOrCreateDailyNote]);

  const renderActiveScreen = () => {
    switch (currentRoute.name) {
      case 'files':
        return <FilesScreen />;
      case 'all-files':
        return <AllFilesScreen filter={currentRoute.params?.filter} />;
      case 'folder-detail':
        return <FolderDetailScreen folderId={currentRoute.params?.folderId || 'folder-study'} />;
      case 'trash':
        return <TrashScreen />;
      case 'import-center':
        return <ImportCenterScreen />;
      case 'version-history':
        return <VersionHistoryScreen docId={currentRoute.params?.docId} />;
      case 'tasks':
        return <TasksScreen />;
      case 'health-check':
        return <HealthCheckScreen />;
      case 'quick-phrases':
        return <QuickPhrasesScreen />;
      case 'storage-manager':
        return <StorageManagerScreen />;
      case 'daily-notes':
        return <DailyNotesScreen />;
      case 'ai-hub':
        return <AIScreen />;
      case 'automation':
        return <AutomationScreen initialTab={currentRoute.params?.tab} />;
      case 'editor':
        return <EditorScreen />;
      case 'favorites':
        return <FavoritesScreen />;
      case 'vaults':
        return <VaultsScreen />;
      case 'vault-detail':
        return <VaultDetailScreen vaultId={currentRoute.params?.vaultId || 'vault-tech'} />;
      case 'tags':
        return <TagsScreen />;
      case 'knowledge-graph':
        return <KnowledgeGraphScreen />;
      case 'search':
        return <SearchScreen initialQuery={currentRoute.params?.q ?? '主题'} />;
      case 'settings':
        return <SettingsScreen />;
      case 'settings-sync':
        return <SyncCenterScreen />;
      case 'settings-appearance':
        return <SettingsAppearanceScreen />;
      case 'settings-editor':
      case 'settings-editor-advanced':
        return <SettingsGenericScreen section="editor" />;
      case 'settings-files':
        return <SettingsGenericScreen section="files" />;
      case 'settings-io':
        return <SettingsGenericScreen section="io" />;
      case 'settings-writing':
        return <SettingsGenericScreen section="writing" />;
      case 'settings-advanced':
        return <SettingsGenericScreen section="advanced" />;
      case 'settings-privacy':
        return <SettingsGenericScreen section="privacy" />;
      case 'settings-about':
        return <SettingsGenericScreen section="about" />;
      case 'theme-center':
        return <ThemeCenterScreen />;
      case 'theme-import':
        return <ThemeImportScreen />;
      case 'theme-detail':
        return <ThemeDetailScreen themeId={currentRoute.params?.themeId || 'theme-default'} />;
      case 'theme-custom':
        return <CustomThemeScreen />;
      case 'templates':
        return <TemplatesScreen />;
      case 'snippets':
        return <SnippetsScreen />;
      case 'attachments':
        return <AttachmentsScreen />;
      case 'stats':
        return <StatsScreen />;
      case 'export':
        return <ExportScreen docId={currentRoute.params?.docId} />;
      default:
        return <FilesScreen />;
    }
  };

  return (
    <div
      className={`mp-native-root ${effectiveDark ? 'mp-app-dark' : ''}`}
      onTouchStart={handleEdgeTouchStart}
      onTouchMove={handleEdgeTouchMove}
      onTouchEnd={handleEdgeTouchEnd}
      onTouchCancel={handleEdgeTouchEnd}
    >
      <div
        className="mp-app-viewport"
        style={{
          flex: 1,
          transform: edgeDragX > 0 ? `translateX(${edgeDragX}px)` : undefined,
          transition: edgeDragX > 0 ? 'none' : 'transform 0.18s ease-out',
        }}
      >
        {renderActiveScreen()}

        {showFab && (
          <button
            type="button"
            className="mp-fab"
            aria-label="新建文档"
            title="新建文档 / 文件夹 / 导入"
            onClick={() => setShowNewSheet(true)}
          >
            <Plus size={26} strokeWidth={2.5} />
          </button>
        )}

        {isTabRoot && <BottomTabBar active={activeTab} onSelect={switchTab} />}
        <NewActionSheet />
        {toast && <div className="mp-toast">{toast}</div>}
      </div>

      {edgeDragX > 12 && (
        <div
          className="mp-edge-back-pill"
          style={{
            opacity: Math.min(1, edgeDragX / 84),
            transform: `translateY(-50%) scale(${0.85 + Math.min(0.25, edgeDragX / 300)})`,
          }}
        >
          <ChevronLeft size={22} />
        </div>
      )}

      {lightboxUrl && (
        <div className="mp-lightbox" onClick={() => setLightboxUrl(null)}>
          <img src={lightboxUrl} alt="预览大图" />
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
