export type TabId = 'files' | 'favorites' | 'vaults' | 'search' | 'settings';

export type RouteName =
  | 'files'
  | 'all-files'
  | 'folder-detail'
  | 'trash'
  | 'editor'
  | 'favorites'
  | 'vaults'
  | 'vault-detail'
  | 'tags'
  | 'knowledge-graph'
  | 'search'
  | 'settings'
  | 'settings-sync'
  | 'settings-appearance'
  | 'settings-editor'
  | 'settings-editor-advanced'
  | 'settings-files'
  | 'settings-io'
  | 'settings-writing'
  | 'settings-advanced'
  | 'settings-privacy'
  | 'settings-about'
  | 'theme-center'
  | 'theme-import'
  | 'theme-detail'
  | 'theme-custom'
  | 'templates'
  | 'snippets'
  | 'attachments'
  | 'stats'
  | 'export';

export interface RouteEntry {
  name: RouteName;
  params?: Record<string, string>;
}

export type EditorMode = 'edit' | 'preview' | 'split' | 'read';

export type ViewMode = 'iphone' | 'fullscreen' | 'overview';

export type ThemeAppearance = 'light' | 'dark' | 'system';

export type ThemeSource = 'builtin' | 'typora' | 'custom';

export interface DocumentItem {
  id: string;
  title: string;
  content: string;
  folderId: string | null;
  vaultId: string;
  tags: string[];
  starred: boolean;
  starNote?: string;
  thumbnail?: string;
  format: 'md' | 'markdown' | 'mdown' | 'txt';
  createdAt: number;
  updatedAt: number;
  openedAt: number;
  deletedAt: number | null;
  wordCount: number;
  sizeBytes: number;
  pinned?: boolean;
}

export interface FolderItem {
  id: string;
  name: string;
  color: string;
  icon: 'blue' | 'orange' | 'green' | 'purple' | 'pink' | 'teal';
  vaultId: string;
  parentId: string | null;
  starred: boolean;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VaultItem {
  id: string;
  name: string;
  description: string;
  icon: 'book' | 'home' | 'grad' | 'code' | 'sparkles' | 'layers';
  color: string;
  docCountBase?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ThemeCompatibilityReport {
  sourceName: string;
  fileType: 'css' | 'zip' | 'toml-pack' | 'typora-theme';
  parsedVariables: Array<{ name: string; value: string }>;
  mappedSelectors: Array<{ from: string; to: string }>;
  warnings: string[];
  missingResources: string[];
  securityFlags: string[];
  score: number;
  resources: string[];
}

export interface MarkdownTheme {
  id: string;
  name: string;
  displayName: string;
  description: string;
  source: ThemeSource;
  appearance: 'light' | 'dark';
  version: string;
  author: string;
  favorite: boolean;
  css: string;
  rawCss?: string;
  tomlMeta?: Record<string, string>;
  previewColors: {
    bg: string;
    cardBg: string;
    text: string;
    muted: string;
    heading: string;
    accent: string;
    border: string;
    codeBg: string;
  };
  compatibilityReport?: ThemeCompatibilityReport;
  createdAt: number;
  updatedAt: number;
}

export interface TemplateItem {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  color: string;
  content: string;
  favorite: boolean;
  isBuiltin: boolean;
}

export interface CodeSnippetItem {
  id: string;
  title: string;
  language: string;
  category: string;
  code: string;
  note: string;
  favorite: boolean;
  createdAt: number;
}

export interface AttachmentItem {
  id: string;
  name: string;
  type: 'image' | 'pdf' | 'txt' | 'audio' | 'video' | 'zip' | 'other';
  sizeBytes: number;
  url: string;
  linkedDocIds: string[];
  createdAt: number;
}

export interface SyncLogItem {
  id: string;
  timestamp: number;
  provider: 'local' | 'icloud' | 'webdav';
  status: 'success' | 'warning' | 'error';
  message: string;
}

export interface WritingLogEntry {
  date: string; // YYYY-MM-DD
  words: number;
  minutes: number;
}

export interface AppSettings {
  appearance: ThemeAppearance;
  activeThemeId: string;
  lightThemeId: string;
  darkThemeId: string;
  readingThemeId: string;
  codeTheme: 'monokai' | 'github-dark' | 'one-dark' | 'dracula' | 'atom-light';
  editorFont: 'SF Mono' | 'JetBrains Mono' | 'PingFang SC' | 'Georgia' | 'System';
  fontSize: number; // pt
  lineHeight: number;
  paragraphSpacing: number;
  contentWidth: 'narrow' | 'standard' | 'wide';
  autoSave: boolean;
  autoSaveIntervalSec: number;
  autoIndent: boolean;
  bracketMatch: boolean;
  syntaxHighlight: boolean;
  defaultEditorMode: EditorMode;
  defaultFolderId: string | null;
  defaultFormat: 'md' | 'markdown' | 'mdown' | 'txt';
  sortBy: 'updatedAt' | 'title' | 'sizeBytes' | 'openedAt';
  sortOrder: 'asc' | 'desc';
  trashRetentionDays: number;
  dailyWordGoal: number;
  readingWpm: number;
  enableMermaid: boolean;
  enableLatex: boolean;
  sanitizeHtml: boolean;
  appLockEnabled: boolean;
  syncProvider: 'local' | 'icloud' | 'webdav';
  webdavUrl: string;
  webdavUser: string;
  lastSyncedAt: number | null;
  autoBackup: boolean;
  toolbarOrder: string[];
  customColors: {
    bg?: string;
    text?: string;
    accent?: string;
    quoteBg?: string;
    codeBg?: string;
  };
  viewMode: ViewMode;
  filesViewLayout: 'list' | 'grid';
  showKeyboardHint: boolean;
}

export interface AppStateData {
  docs: DocumentItem[];
  folders: FolderItem[];
  vaults: VaultItem[];
  themes: MarkdownTheme[];
  templates: TemplateItem[];
  snippets: CodeSnippetItem[];
  attachments: AttachmentItem[];
  searchHistory: string[];
  syncLogs: SyncLogItem[];
  writingLogs: WritingLogEntry[];
  settings: AppSettings;
  activeVaultId: string;
}
