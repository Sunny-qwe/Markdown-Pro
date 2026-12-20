import React from 'react';
import { Plus } from 'lucide-react';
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

const ROOT_TAB_ROUTES = new Set(['files', 'favorites', 'vaults', 'search', 'settings']);

const AppContent: React.FC = () => {
  const {
    currentRoute,
    activeTab,
    setShowNewSheet,
    switchTab,
    effectiveDark,
    toast,
    lightboxUrl,
    setLightboxUrl,
  } = useApp();

  const isTabRoot = ROOT_TAB_ROUTES.has(currentRoute.name);
  const showFab = currentRoute.name === 'files';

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
        return <SettingsSyncScreen />;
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
    <div className={`mp-native-root ${effectiveDark ? 'mp-app-dark' : ''}`}>
      <div className="mp-app-viewport" style={{ flex: 1 }}>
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
