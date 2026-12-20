import React, { useMemo, useState } from 'react';
import {
  Search,
  FilePlus2,
  CloudUpload,
  History,
  CheckSquare,
  HeartPulse,
  Palette,
  Download,
  Table2,
  Columns2,
  BookOpen,
  FileCode2,
  Zap,
  Archive,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';

interface CommandAction {
  id: string;
  label: string;
  group: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onInsert?: (snippet: string) => void;
  onFormatTables?: () => void;
  onOpenFrontMatter?: () => void;
}> = ({ open, onClose, onInsert, onFormatTables, onOpenFrontMatter }) => {
  const {
    state,
    activeDocId,
    createDoc,
    openDoc,
    push,
    setEditorMode,
    createVersionSnapshot,
    recordRecentCommand,
  } = useApp();
  const [query, setQuery] = useState('');

  const actions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [
      { id: 'new-doc', label: '新建 Markdown 文档', group: '常用', icon: <FilePlus2 size={16} color="#3b82f6" />, run: () => { const d = createDoc({ title: '新写作笔记' }); openDoc(d.id, 'edit'); } },
      { id: 'import-center', label: '打开外部文件导入中心', group: '常用', icon: <CloudUpload size={16} color="#7c5df7" />, run: () => push('import-center') },
      { id: 'tasks', label: '打开全局任务中心', group: '效率', icon: <CheckSquare size={16} color="#10b981" />, run: () => push('tasks') },
      { id: 'health-check', label: '知识库健康检查与反向链接', group: '知识库', icon: <HeartPulse size={16} color="#ef4444" />, run: () => push('health-check') },
      { id: 'version-history', label: '查看当前文档版本历史', group: '编辑器', icon: <History size={16} color="#7c5df7" />, run: () => push('version-history', { docId: activeDocId }) },
      { id: 'snapshot', label: '立即保存版本快照', group: '编辑器', icon: <History size={16} color="#3b82f6" />, run: () => createVersionSnapshot(activeDocId, '命令面板快照', 'manual') },
      { id: 'split-mode', label: '切换双栏编辑模式', group: '视图', icon: <Columns2 size={16} color="#5b7cfa" />, run: () => setEditorMode('split') },
      { id: 'read-mode', label: '切换沉浸阅读模式', group: '视图', icon: <BookOpen size={16} color="#7c5df7" />, run: () => setEditorMode('read') },
      { id: 'themes', label: '打开主题中心', group: '外观', icon: <Palette size={16} color="#f59e0b" />, run: () => push('theme-center') },
      { id: 'phrases', label: '管理快捷短语', group: '效率', icon: <Zap size={16} color="#f59e0b" />, run: () => push('quick-phrases') },
      { id: 'storage', label: '存储管理与完整归档备份', group: '数据', icon: <Archive size={16} color="#14b8a6" />, run: () => push('storage-manager') },
      { id: 'export', label: '导出当前文档 (MD/HTML/PDF/ZIP)', group: '数据', icon: <Download size={16} color="#0284c7" />, run: () => push('export', { docId: activeDocId }) },
    ];

    if (onOpenFrontMatter) {
      list.unshift({
        id: 'front-matter',
        label: '编辑 YAML Front Matter 属性',
        group: '编辑器',
        icon: <FileCode2 size={16} color="#6366f1" />,
        run: onOpenFrontMatter,
      });
    }
    if (onFormatTables) {
      list.push({
        id: 'format-table',
        label: '对齐格式化文档内 Markdown 表格',
        group: '编辑器',
        icon: <Table2 size={16} color="#0ea5e9" />,
        run: onFormatTables,
      });
    }
    if (onInsert) {
      list.push(
        { id: 'ins-table', label: '插入表格', group: '插入', icon: <Table2 size={16} color="#4f6ef7" />, run: () => onInsert('\n| 列 1 | 列 2 |\n| :--- | :---: |\n| 内容 | ✅ |\n') },
        { id: 'ins-code', label: '插入代码块', group: '插入', icon: <FileCode2 size={16} color="#7c5df7" />, run: () => onInsert('\n```swift\n// 在此输入代码\n```\n') }
      );
    }
    return list;
  }, [activeDocId, createDoc, openDoc, push, setEditorMode, createVersionSnapshot, onInsert, onFormatTables, onOpenFrontMatter]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = actions
    .filter((a) => !q || a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q))
    .sort((a, b) => {
      const ra = state.recentCommands.indexOf(a.id);
      const rb = state.recentCommands.indexOf(b.id);
      if (ra !== -1 && rb === -1) return -1;
      if (rb !== -1 && ra === -1) return 1;
      return 0;
    });

  return (
    <div className="mp-sheet-backdrop" onClick={onClose} style={{ justifyContent: 'flex-start', paddingTop: 'calc(56px + env(safe-area-inset-top))' }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          margin: '0 14px',
          background: 'var(--mp-surface)',
          borderRadius: 18,
          boxShadow: 'var(--mp-shadow-lg)',
          border: '1px solid var(--mp-border-strong)',
          overflow: 'hidden',
          maxHeight: '72vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderBottom: '1px solid var(--mp-border)' }}>
          <Search size={17} color="var(--mp-text-tertiary)" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索命令（如：导入 / 表格 / 快照 / 任务）..."
            autoFocus
            style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: 14.5 }}
          />
          <button type="button" onClick={onClose}><X size={18} color="var(--mp-text-tertiary)" /></button>
        </div>

        <div style={{ overflowY: 'auto', padding: 8 }}>
          {filtered.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                recordRecentCommand(a.id);
                onClose();
                a.run();
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 10px',
                borderRadius: 10,
                textAlign: 'left',
                fontSize: 13.5,
                fontWeight: 600,
              }}
              className="mp-row-card-hover"
            >
              {a.icon}
              <span style={{ flex: 1 }}>{a.label}</span>
              <span className="mp-badge gray">{a.group}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="mp-empty" style={{ padding: 20 }}>未找到匹配命令</div>
          )}
        </div>
      </div>
    </div>
  );
};
