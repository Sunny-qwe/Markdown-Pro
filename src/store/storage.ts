import { AppStateData } from '../types';
import { INITIAL_STATE } from '../data/seedData';
import { BUILTIN_THEMES } from '../data/themes';
import { exportTextFile, writeBackupToNativeDocuments } from '../services/nativeBridge';

const STORAGE_KEY = 'markdown_pro_state_v2';

export function loadAppState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppStateData>;
    // Ensure built-in themes are always present & merged cleanly
    const customThemes = (parsed.themes || []).filter((t) => t.source !== 'builtin');
    return {
      ...INITIAL_STATE,
      ...parsed,
      themes: [...BUILTIN_THEMES, ...customThemes],
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
        // Always ensure real native layout defaults on sideloaded builds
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

export function resetAppState(): AppStateData {
  localStorage.removeItem(STORAGE_KEY);
  return INITIAL_STATE;
}
