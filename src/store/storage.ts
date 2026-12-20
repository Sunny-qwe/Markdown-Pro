import JSZip from 'jszip';
import { AppStateData } from '../types';
import { INITIAL_STATE } from '../data/seedData';
import { BUILTIN_THEMES } from '../data/themes';
import { exportBinaryBlob, exportTextFile, writeBackupToNativeDocuments } from '../services/nativeBridge';

const STORAGE_KEY = 'markdown_pro_state_v2';

export function loadAppState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppStateData>;
    const customThemes = (parsed.themes || []).filter((t) => t.source !== 'builtin');
    return {
      ...INITIAL_STATE,
      ...parsed,
      themes: [...BUILTIN_THEMES, ...customThemes],
      docVersions: parsed.docVersions || INITIAL_STATE.docVersions,
      importHistory: parsed.importHistory || INITIAL_STATE.importHistory,
      quickPhrases: parsed.quickPhrases || INITIAL_STATE.quickPhrases,
      annotations: parsed.annotations || INITIAL_STATE.annotations,
      savedSearches: parsed.savedSearches || INITIAL_STATE.savedSearches,
      recentCommands: parsed.recentCommands || [],
      openTabs: parsed.openTabs || INITIAL_STATE.openTabs,
      dirtyDocIds: parsed.dirtyDocIds || [],
      aiProviders: parsed.aiProviders || [],
      aiPromptTemplates: parsed.aiPromptTemplates || INITIAL_STATE.aiPromptTemplates,
      aiMessages: parsed.aiMessages || [],
      aiUsageLogs: parsed.aiUsageLogs || [],
      automationRules: parsed.automationRules || INITIAL_STATE.automationRules,
      automationTasks: parsed.automationTasks || [],
      syncBaseHashes: parsed.syncBaseHashes || {},
      syncConflicts: parsed.syncConflicts || [],
      preRestoreSnapshotJson: parsed.preRestoreSnapshotJson,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
        pdfSettings: {
          ...INITIAL_STATE.settings.pdfSettings,
          ...(parsed.settings?.pdfSettings || {}),
        },
        toolbarOrder:
          parsed.settings?.toolbarOrder && parsed.settings.toolbarOrder.includes('H1')
            ? parsed.settings.toolbarOrder
            : INITIAL_STATE.settings.toolbarOrder,
        maxVersionsPerDoc: parsed.settings?.maxVersionsPerDoc ?? 20,
        dailyNoteTemplate: parsed.settings?.dailyNoteTemplate || INITIAL_STATE.settings.dailyNoteTemplate,
        enableRecommendations: parsed.settings?.enableRecommendations ?? true,
        showKeyboardHint: false,
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveAppState(state: AppStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to persist Markdown Pro state:', err);
  }
}

export async function exportFullBackupJson(state: AppStateData): Promise<'shared' | 'downloaded'> {
  const json = JSON.stringify(state, null, 2);
  const filename = `markdown-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  await writeBackupToNativeDocuments(json);
  return exportTextFile(filename, json, 'application/json;charset=utf-8');
}

/**
 * V3.0 Complete Backup Archive (.zip): manifest + JSON state + readable .md docs + themes CSS.
 */
export async function exportFullBackupArchiveZip(state: AppStateData): Promise<'shared' | 'downloaded'> {
  const zip = new JSZip();
  const activeDocs = state.docs.filter((d) => !d.deletedAt);
  const manifest = {
    app: 'Markdown Pro',
    version: __APP_VERSION__,
    exportedAt: new Date().toISOString(),
    docCount: activeDocs.length,
    folderCount: state.folders.length,
    vaultCount: state.vaults.length,
    attachmentCount: state.attachments.length,
    themeCount: state.themes.length,
    versionSnapshots: state.docVersions.length,
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('state.json', JSON.stringify(state, null, 2));

  const docsFolder = zip.folder('docs');
  activeDocs.forEach((doc) => {
    const safeName = doc.title.replace(/[\\/:*?"<>|]/g, '_');
    docsFolder?.file(`${safeName}.${doc.format}`, doc.content);
  });

  const themesFolder = zip.folder('themes');
  state.themes
    .filter((t) => t.source !== 'builtin')
    .forEach((t) => {
      themesFolder?.file(`${t.name || t.id}.css`, t.rawCss || t.css);
    });

  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `MarkdownPro-Backup-${new Date().toISOString().slice(0, 10)}.zip`;
  return exportBinaryBlob(filename, blob);
}

/**
 * Validate and extract a backup (.json or .zip containing state.json).
 */
export async function parseBackupFile(file: File): Promise<{ state: AppStateData; summary: string }> {
  const lower = file.name.toLowerCase();
  let jsonText = '';

  if (lower.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const stateFile = zip.file('state.json');
    if (!stateFile) {
      throw new Error('压缩包内未找到 state.json 备份数据');
    }
    jsonText = await stateFile.async('string');
  } else {
    jsonText = await file.text();
  }

  const parsed = JSON.parse(jsonText) as Partial<AppStateData>;
  if (!parsed || !Array.isArray(parsed.docs)) {
    throw new Error('备份文件结构无效，缺少 docs 数组');
  }

  const customThemes = (parsed.themes || []).filter((t) => t.source !== 'builtin');
  const merged: AppStateData = {
    ...INITIAL_STATE,
    ...parsed,
    themes: [...BUILTIN_THEMES, ...customThemes],
    docVersions: parsed.docVersions || [],
    importHistory: parsed.importHistory || [],
    quickPhrases: parsed.quickPhrases || INITIAL_STATE.quickPhrases,
    annotations: parsed.annotations || [],
    savedSearches: parsed.savedSearches || INITIAL_STATE.savedSearches,
    recentCommands: parsed.recentCommands || [],
    settings: {
      ...INITIAL_STATE.settings,
      ...(parsed.settings || {}),
      showKeyboardHint: false,
    },
  };

  const summary = `包含 ${merged.docs.length} 篇文档、${merged.folders.length} 个文件夹、${merged.attachments.length} 个附件、${merged.docVersions.length} 条历史版本`;
  return { state: merged, summary };
}

export function getEstimatedStorageBytes(state: AppStateData): number {
  try {
    return new Blob([JSON.stringify(state)]).size;
  } catch {
    return 0;
  }
}

export function resetAppState(): AppStateData {
  localStorage.removeItem(STORAGE_KEY);
  return INITIAL_STATE;
}
