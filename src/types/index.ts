export type TabId = 'files' | 'favorites' | 'vaults' | 'search' | 'settings';

export type RouteName =
  | 'files'
  | 'all-files'
  | 'folder-detail'
  | 'trash'
  | 'import-center'
  | 'version-history'
  | 'tasks'
  | 'health-check'
  | 'quick-phrases'
  | 'storage-manager'
  | 'daily-notes'
  | 'ai-hub'
  | 'automation'
  | 'annotations'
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

export type EditorMode = 'edit' | 'preview' | 'split' | 'split-h' | 'split-v' | 'read';

export type ViewMode = 'iphone' | 'fullscreen' | 'overview';

export type ThemeAppearance = 'light' | 'dark' | 'system';

export type ThemeSource = 'builtin' | 'typora' | 'custom';

export type ConflictStrategy = 'skip' | 'overwrite' | 'rename' | 'keep-both';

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
  bookmarked?: boolean;
  readingProgress?: number; // 0-100
  cursorPos?: number;
  scrollTop?: number;
  // V5.0 PKM fields
  aliases?: string[];
  status?: string;
  dailyDate?: string; // local YYYY-MM-DD
}

export interface DocumentVersion {
  id: string;
  docId: string;
  title: string;
  content: string;
  note: string;
  kind: 'auto' | 'manual' | 'pre-restore';
  wordCount: number;
  createdAt: number;
}

export interface ImportHistoryEntry {
  id: string;
  timestamp: number;
  source: 'files' | 'zip' | 'theme' | 'clipboard';
  targetVaultId: string;
  targetFolderId: string | null;
  totalCount: number;
  successCount: number;
  skippedCount: number;
  failedCount: number;
  strategy: ConflictStrategy;
  errors: string[];
  importedDocTitles: string[];
}

export interface QuickPhraseItem {
  id: string;
  trigger: string; // e.g. ";date"
  label: string;
  expansion: string; // supports {{date}}, {{time}}, {{datetime}}
  enabled: boolean;
}

export interface AnnotationItem {
  id: string;
  docId: string;
  anchorText: string;
  note: string;
  color: string;
  createdAt: number;
  orphaned?: boolean;
}

export interface SavedSearchItem {
  id: string;
  label: string;
  query: string;
  scope: 'all' | 'doc' | 'tag' | 'vault' | 'code';
  onlyStarred?: boolean;
  daysRange?: number;
  onlyUnfinishedTasks?: boolean;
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
  archived?: boolean;
  defaultTemplateId?: string;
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
  width?: number;
  height?: number;
  linkedDocIds: string[];
  relativePath?: string;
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
  maxVersionsPerDoc: number;
  dailyWordGoal: number;
  readingWpm: number;
  enableMermaid: boolean;
  enableLatex: boolean;
  sanitizeHtml: boolean;
  // V4.0 Professional Creation Settings
  splitRatio: number; // 0.25 - 0.75
  scrollSync: boolean;
  lineNumbers: boolean;
  highlightActiveLine: boolean;
  wordWrap: boolean;
  tabWidth: 2 | 4;
  vimMode: boolean;
  codeLineNumbers: boolean;
  codeWordWrap: boolean;
  hiddenToolbarItems: string[];
  pdfSettings: {
    paperSize: 'A4' | 'A5' | 'Letter';
    orientation: 'portrait' | 'landscape';
    margin: 'narrow' | 'normal' | 'wide';
    showHeader: boolean;
    showFooter: boolean;
    showPageNumber: boolean;
    showTitle: boolean;
    showToc: boolean;
    fontSize: number;
  };
  appLockEnabled: boolean;
  // V5.0 PKM Settings
  dailyNoteTemplate: string;
  enableRecommendations: boolean;
  // V6.0 AI Privacy & Controls
  allowRemoteAI: boolean;
  allowSendFullDoc: boolean;
  allowSendRagChunks: boolean;
  allowSendSelection: boolean;
  saveAIConversations: boolean;
  saveAIUsageLogs: boolean;
  activeAIProviderId: string | null;
  // V7.0 Automation Settings
  automationEnabled: boolean;
  spotlightPrivacyHideBody: boolean;
  // V8.0 Sync Settings
  deviceName: string;
  syncPaused: boolean;
  syncIncludeTrash: boolean;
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

export interface AIProviderConfig {
  id: string;
  name: string;
  vendor: string;
  baseUrl: string;
  protocol: 'openai-compatible';
  defaultModel: string;
  models: string[];
  timeoutSec: number;
  maxTokens?: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AIPromptTemplate {
  id: string;
  name: string;
  category: string;
  prompt: string;
  favorite: boolean;
  isBuiltin: boolean;
}

export interface AIConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ docId: string; docTitle: string; heading: string; snippet: string }>;
  createdAt: number;
}

export interface AIUsageRecord {
  id: string;
  timestamp: number;
  providerName: string;
  model: string;
  feature: string;
  durationMs: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  status: 'success' | 'error' | 'cancelled';
  errorMessage?: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  trigger: 'manual' | 'capture' | 'import' | 'new-doc';
  action: 'add-tag' | 'append-source' | 'suggest-keywords';
  targetTag?: string;
  enabled: boolean;
  requireConfirm: boolean;
  lastRunAt?: number;
  lastStatus?: 'success' | 'failed';
  createdAt: number;
}

export interface AutomationTask {
  id: string;
  ruleId?: string;
  name: string;
  source: string;
  status: 'waiting' | 'running' | 'success' | 'failed' | 'cancelled';
  detail: string;
  createdAt: number;
}

export interface SyncManifestDocEntry {
  id: string;
  title: string;
  format: DocumentItem['format'];
  hash: string;
  updatedAt: number;
  deletedAt: number | null;
  vaultId: string;
  folderId: string | null;
  tags: string[];
  aliases?: string[];
  deviceId: string;
  deviceName: string;
}

export interface SyncManifest {
  schemaVersion: number;
  updatedAt: number;
  deviceId: string;
  deviceName: string;
  docs: Record<string, SyncManifestDocEntry>;
}

export interface SyncConflictItem {
  id: string;
  docId: string;
  title: string;
  kind: 'modify-vs-modify' | 'delete-vs-modify';
  localUpdatedAt: number;
  localDeviceName: string;
  localContent: string;
  localDeleted: boolean;
  remoteUpdatedAt: number;
  remoteDeviceName: string;
  remoteContent: string;
  remoteDeleted: boolean;
  remoteHash: string;
  detectedAt: number;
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
  // V3.0 additions (optional for seamless V2 migration)
  docVersions: DocumentVersion[];
  importHistory: ImportHistoryEntry[];
  quickPhrases: QuickPhraseItem[];
  annotations: AnnotationItem[];
  savedSearches: SavedSearchItem[];
  recentCommands: string[];
  // V4.0 Multi-tab persistence
  // V5.0/V4.0 Multi-tab persistence
  openTabs: string[];
  dirtyDocIds: string[];
  // V6.0 AI State (NO API Keys ever stored here!)
  aiProviders: AIProviderConfig[];
  aiPromptTemplates: AIPromptTemplate[];
  aiMessages: AIConversationMessage[];
  aiUsageLogs: AIUsageRecord[];
  // V7.0 Automation & System Integration
  automationRules: AutomationRule[];
  automationTasks: AutomationTask[];
  // V8.0 Offline-First Sync & Conflicts
  syncBaseHashes: Record<string, string>;
  syncConflicts: SyncConflictItem[];
  preRestoreSnapshotJson?: string;
}
