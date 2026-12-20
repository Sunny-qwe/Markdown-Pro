import React, { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Folder,
  FileText,
  Clock,
  FileEdit,
  Star,
  ChevronRight,
  ChevronLeft,
  Trash2,
  RotateCcw,
  ArrowUpDown,
  FolderPlus,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatBytes, formatRelativeTime } from '../utils/format';

const FOLDER_STYLE_MAP: Record<string, { bg: string; color: string }> = {
  blue: { bg: '#3b82f6', color: '#fff' },
  orange: { bg: '#f59e0b', color: '#fff' },
  green: { bg: '#10b981', color: '#fff' },
  purple: { bg: '#7c5df7', color: '#fff' },
  pink: { bg: '#ec4899', color: '#fff' },
  teal: { bg: '#14b8a6', color: '#fff' },
};

export const FilesScreen: React.FC = () => {
  const { state, openDoc, push, switchTab, updateSettings } = useApp();
  const [filterText, setFilterText] = useState('');

  const activeDocs = useMemo(() => state.docs.filter((d) => !d.deletedAt), [state.docs]);
  const deletedDocs = useMemo(() => state.docs.filter((d) => d.deletedAt), [state.docs]);
  const starredCount = useMemo(() => activeDocs.filter((d) => d.starred).length, [activeDocs]);
  const layout = state.settings.filesViewLayout;

  const filteredDocs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = q
      ? activeDocs.filter((d) => d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q))
      : activeDocs;
    return [...list].sort((a, b) => b.openedAt - a.openedAt);
  }, [activeDocs, filterText]);

  const filteredFolders = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q ? state.folders.filter((f) => f.name.toLowerCase().includes(q)) : state.folders;
  }, [state.folders, filterText]);

  // Display counts matching rich real + prototype base feel
  const folderCount = (folderId: string) => {
    const base: Record<string, number> = {
      'folder-study': 24,
      'folder-work': 18,
      'folder-life': 12,
    };
    const actual = activeDocs.filter((d) => d.folderId === folderId).length;
    return Math.max(actual, base[folderId] || actual);
  };

  return (
    <div className="mp-app-viewport">
      <header className="mp-large-header">
        <h2>文件</h2>
        <div className="mp-header-actions">
          <button
            type="button"
            className="mp-icon-btn"
            title={layout === 'list' ? '切换网格视图' : '切换列表视图'}
            onClick={() => updateSettings({ filesViewLayout: layout === 'list' ? 'grid' : 'list' })}
          >
            {layout === 'list' ? <LayoutGrid size={20} /> : <List size={20} />}
          </button>
          <button
            type="button"
            className="mp-icon-btn"
            title="全部文件与排序"
            onClick={() => push('all-files', { filter: 'all' })}
          >
            <ArrowUpDown size={19} />
          </button>
        </div>
      </header>

      <div className="mp-scroll">
        <div className="mp-search-box">
          <Search size={17} />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="搜索文件..."
          />
        </div>

        {/* 3 Quick Access Cards */}
        <div className="mp-quick-grid">
          <button
            type="button"
            className="mp-quick-card"
            onClick={() => push('all-files', { filter: 'recent-open' })}
          >
            <div className="mp-quick-icon blue">
              <Clock size={18} />
            </div>
            <div className="mp-quick-title">最近打开</div>
            <div className="mp-quick-count">{Math.max(activeDocs.length, 12)} 篇</div>
          </button>

          <button
            type="button"
            className="mp-quick-card"
            onClick={() => push('all-files', { filter: 'recent-edit' })}
          >
            <div className="mp-quick-icon purple">
              <FileEdit size={18} />
            </div>
            <div className="mp-quick-title">最近编辑</div>
            <div className="mp-quick-count">{Math.max(activeDocs.length, 8)} 篇</div>
          </button>

          <button
            type="button"
            className="mp-quick-card"
            onClick={() => switchTab('favorites')}
          >
            <div className="mp-quick-icon indigo">
              <Star size={18} fill="currentColor" />
            </div>
            <div className="mp-quick-title">我的收藏</div>
            <div className="mp-quick-count">{Math.max(starredCount, 6)} 篇</div>
          </button>
        </div>

        {/* Quick V3.0 / V5.0 / V6.0 Tools Strip */}
        <div className="mp-pills" style={{ marginBottom: 16 }}>
          <button type="button" className="mp-pill active" onClick={() => push('ai-hub')}>AI 助手</button>
          <button type="button" className="mp-pill" onClick={() => push('automation')}>收集箱</button>
          <button type="button" className="mp-pill" onClick={() => push('daily-notes')}>每日笔记</button>
          <button type="button" className="mp-pill" onClick={() => push('import-center')}>导入中心</button>
          <button type="button" className="mp-pill" onClick={() => push('tasks')}>全局任务</button>
          <button type="button" className="mp-pill" onClick={() => push('attachments')}>附件中心</button>
          <button type="button" className="mp-pill" onClick={() => push('storage-manager')}>存储备份</button>
        </div>

        {/* My Folders */}
        <div className="mp-section-head">
          <h3>我的文件夹</h3>
          <button type="button" className="mp-link-btn" onClick={() => push('all-files', { filter: 'folders' })}>
            全部 <ChevronRight size={14} />
          </button>
        </div>

        <div className={layout === 'grid' ? 'mp-card-grid-2' : 'mp-card-list'}>
          {filteredFolders.map((folder) => {
            const st = FOLDER_STYLE_MAP[folder.icon] || FOLDER_STYLE_MAP.blue;
            return (
              <button
                key={folder.id}
                type="button"
                className={`mp-row-card ${layout === 'grid' ? 'grid-item' : ''}`}
                onClick={() => push('folder-detail', { folderId: folder.id })}
              >
                <span className="mp-row-icon-box" style={{ background: st.bg, color: st.color }}>
                  <Folder size={20} fill="currentColor" />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{folder.name}</div>
                  <div className="mp-row-sub">{folderCount(folder.id)} 篇</div>
                </div>
                {layout === 'list' && <ChevronRight size={17} className="mp-row-chevron" />}
              </button>
            );
          })}
        </div>

        {/* Recent Documents */}
        <div className="mp-section-head">
          <h3>最近文档</h3>
          <button type="button" className="mp-link-btn" onClick={() => push('trash')}>
            回收站{deletedDocs.length > 0 ? ` (${deletedDocs.length})` : ''} <ChevronRight size={14} />
          </button>
        </div>

        <div className={layout === 'grid' ? 'mp-card-grid-2' : 'mp-card-list'}>
          {filteredDocs.slice(0, 5).map((doc) => (
            <button
              key={doc.id}
              type="button"
              className={`mp-row-card ${layout === 'grid' ? 'grid-item' : ''}`}
              onClick={() => openDoc(doc.id, 'edit')}
            >
              <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
                <FileText size={20} />
              </span>
              <div className="mp-row-main">
                <div className="mp-row-title">{doc.title}</div>
                <div className="mp-row-sub">
                  {formatRelativeTime(doc.openedAt)} · {formatBytes(doc.sizeBytes)}
                </div>
              </div>
              {doc.starred && <Star size={15} fill="#f59e0b" color="#f59e0b" />}
              {layout === 'list' && <ChevronRight size={17} className="mp-row-chevron" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AllFilesScreen: React.FC<{ filter?: string }> = ({ filter = 'all' }) => {
  const { state, pop, openDoc, push, createFolder } = useApp();
  const [sortBy, setSortBy] = useState<'updatedAt' | 'openedAt' | 'title' | 'sizeBytes'>(
    filter === 'recent-open' ? 'openedAt' : 'updatedAt'
  );
  const [query, setQuery] = useState('');

  const docs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.docs
      .filter((d) => !d.deletedAt && (!q || d.title.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN');
        return b[sortBy] - a[sortBy];
      });
  }, [state.docs, query, sortBy]);

  const titleMap: Record<string, string> = {
    all: '全部文件',
    'recent-open': '最近打开',
    'recent-edit': '最近编辑',
    folders: '全部文件夹',
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">{titleMap[filter] || '全部文件'}</div>
        <div className="mp-nav-side right">
          <button
            type="button"
            className="mp-icon-btn"
            title="新建文件夹"
            onClick={() => createFolder(`文件夹 ${state.folders.length + 1}`, 'purple')}
          >
            <FolderPlus size={19} />
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-search-box">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="筛选文件..." />
        </div>

        {filter === 'folders' ? (
          <div className="mp-card-list">
            {state.folders.map((folder) => {
              const st = FOLDER_STYLE_MAP[folder.icon] || FOLDER_STYLE_MAP.blue;
              const cnt = state.docs.filter((d) => !d.deletedAt && d.folderId === folder.id).length;
              return (
                <button
                  key={folder.id}
                  type="button"
                  className="mp-row-card"
                  onClick={() => push('folder-detail', { folderId: folder.id })}
                >
                  <span className="mp-row-icon-box" style={{ background: st.bg, color: st.color }}>
                    <Folder size={20} fill="currentColor" />
                  </span>
                  <div className="mp-row-main">
                    <div className="mp-row-title">{folder.name}</div>
                    <div className="mp-row-sub">{cnt} 篇真实文档</div>
                  </div>
                  <ChevronRight size={17} className="mp-row-chevron" />
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="mp-pills">
              {[
                { id: 'updatedAt', label: '按修改时间' },
                { id: 'openedAt', label: '按打开时间' },
                { id: 'title', label: '按名称' },
                { id: 'sizeBytes', label: '按大小' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`mp-pill ${sortBy === s.id ? 'active' : ''}`}
                  onClick={() => setSortBy(s.id as typeof sortBy)}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="mp-card-list">
              {docs.map((doc) => (
                <button key={doc.id} type="button" className="mp-row-card" onClick={() => openDoc(doc.id)}>
                  <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
                    <FileText size={20} />
                  </span>
                  <div className="mp-row-main">
                    <div className="mp-row-title">{doc.title}</div>
                    <div className="mp-row-sub">
                      {formatRelativeTime(doc[sortBy === 'openedAt' ? 'openedAt' : 'updatedAt'])} · {doc.wordCount} 字 · {formatBytes(doc.sizeBytes)}
                    </div>
                  </div>
                  {doc.starred && <Star size={14} fill="#f59e0b" color="#f59e0b" />}
                  <ChevronRight size={17} className="mp-row-chevron" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const FolderDetailScreen: React.FC<{ folderId: string }> = ({ folderId }) => {
  const { state, pop, openDoc, createDoc, toggleFolderStar } = useApp();
  const folder = state.folders.find((f) => f.id === folderId);
  const docs = state.docs.filter((d) => !d.deletedAt && d.folderId === folderId);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">{folder?.name || '文件夹'}</div>
        <div className="mp-nav-side right">
          {folder && (
            <button type="button" className="mp-icon-btn" onClick={() => toggleFolderStar(folder.id)}>
              <Star size={18} color={folder.starred ? '#f59e0b' : undefined} fill={folder.starred ? '#f59e0b' : 'none'} />
            </button>
          )}
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-section-head">
          <h3>共 {docs.length} 篇文档</h3>
          <button
            type="button"
            className="mp-link-btn"
            style={{ color: 'var(--mp-primary)' }}
            onClick={() => {
              const doc = createDoc({ title: `${folder?.name || ''}笔记`, folderId });
              openDoc(doc.id, 'edit');
            }}
          >
            + 新建文档
          </button>
        </div>

        <div className="mp-card-list">
          {docs.length === 0 ? (
            <div className="mp-empty">
              <Folder size={40} opacity={0.35} />
              <div className="mp-empty-title">文件夹为空</div>
              <div className="mp-empty-sub">点击右上角新建一篇 Markdown 文档</div>
            </div>
          ) : (
            docs.map((doc) => (
              <button key={doc.id} type="button" className="mp-row-card" onClick={() => openDoc(doc.id)}>
                <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
                  <FileText size={20} />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{doc.title}</div>
                  <div className="mp-row-sub">
                    {formatRelativeTime(doc.updatedAt)} · {formatBytes(doc.sizeBytes)}
                  </div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const TrashScreen: React.FC = () => {
  const { state, pop, restoreDoc, permanentlyDeleteDoc, emptyTrash } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  const deleted = state.docs.filter((d) => d.deletedAt);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">回收站 ({deleted.length})</div>
        <div className="mp-nav-side right">
          {deleted.length > 0 && (
            <button type="button" className="mp-link-btn" style={{ color: '#ef4444', fontSize: 12 }} onClick={() => setConfirmClear(true)}>
              清空
            </button>
          )}
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-info-banner">
          <span>回收站中的文档默认保留 {state.settings.trashRetentionDays} 天，期间可随时恢复且保留原有 ID 与标签。</span>
        </div>

        {confirmClear && (
          <div className="mp-setting-group" style={{ padding: 12, borderColor: '#ef4444' }}>
            <div style={{ fontSize: 13, color: '#b91c1c', marginBottom: 8 }}>
              确定永久清空回收站中的 <strong>{deleted.length} 篇文档</strong>吗？此操作不可撤销。
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="mp-secondary-btn" onClick={() => setConfirmClear(false)}>取消</button>
              <button
                type="button"
                className="mp-secondary-btn"
                style={{ background: '#ef4444', color: '#fff' }}
                onClick={() => {
                  emptyTrash();
                  setConfirmClear(false);
                }}
              >
                确认永久清空
              </button>
            </div>
          </div>
        )}

        {deleted.length === 0 ? (
          <div className="mp-empty">
            <Trash2 size={42} opacity={0.32} />
            <div className="mp-empty-title">回收站空空如也</div>
            <div className="mp-empty-sub">已删除的文档会安全暂存在这里</div>
          </div>
        ) : (
          <div className="mp-card-list">
            {deleted.map((doc) => (
              <div key={doc.id} className="mp-row-card">
                <span className="mp-row-icon-box" style={{ background: '#fee2e2', color: '#ef4444' }}>
                  <FileText size={20} />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{doc.title}</div>
                  <div className="mp-row-sub">删除于 {formatRelativeTime(doc.deletedAt!)}</div>
                </div>
                <button
                  type="button"
                  className="mp-icon-btn"
                  title="恢复"
                  onClick={() => restoreDoc(doc.id)}
                >
                  <RotateCcw size={17} color="#10b981" />
                </button>
                <button
                  type="button"
                  className="mp-icon-btn"
                  title="彻底删除"
                  onClick={() => permanentlyDeleteDoc(doc.id)}
                >
                  <Trash2 size={17} color="#ef4444" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
