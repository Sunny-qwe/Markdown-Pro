import React, { useMemo, useState } from 'react';
import { Search, Star, SlidersHorizontal, ChevronRight, Folder } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatRelativeTime } from '../utils/format';

export const FavoritesScreen: React.FC = () => {
  const { state, openDoc, updateDoc, push, toggleFolderStar } = useApp();
  const [filterTab, setFilterTab] = useState<'all' | 'docs' | 'folders'>('all');
  const [query, setQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);

  const starredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.docs
      .filter((d) => !d.deletedAt && d.starred && (!q || d.title.toLowerCase().includes(q)))
      .sort((a, b) => (sortAsc ? a.updatedAt - b.updatedAt : b.updatedAt - a.updatedAt));
  }, [state.docs, query, sortAsc]);

  const starredFolders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.folders.filter((f) => f.starred && (!q || f.name.toLowerCase().includes(q)));
  }, [state.folders, query]);

  const showDocs = filterTab === 'all' || filterTab === 'docs';
  const showFolders = filterTab === 'all' || filterTab === 'folders';

  return (
    <div className="mp-app-viewport">
      <header className="mp-large-header">
        <h2>收藏</h2>
        <button
          type="button"
          className="mp-icon-btn"
          title="切换排序"
          onClick={() => setSortAsc((v) => !v)}
        >
          <SlidersHorizontal size={19} />
        </button>
      </header>

      <div className="mp-scroll">
        <div className="mp-search-box">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索收藏..."
          />
        </div>

        <div className="mp-segmented">
          {[
            { id: 'all', label: '全部' },
            { id: 'docs', label: '文档' },
            { id: 'folders', label: '文件夹' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`mp-seg-btn ${filterTab === tab.id ? 'active-blue' : ''}`}
              onClick={() => setFilterTab(tab.id as typeof filterTab)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mp-card-list">
          {showDocs &&
            starredDocs.map((doc) => (
              <div key={doc.id} className="mp-row-card" style={{ cursor: 'pointer' }} onClick={() => openDoc(doc.id, 'preview')}>
                <button
                  type="button"
                  title="取消收藏"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateDoc(doc.id, { starred: false });
                  }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28 }}
                >
                  <Star size={21} fill="#f59e0b" color="#f59e0b" />
                </button>
                <div className="mp-row-main">
                  <div className="mp-row-title">{doc.title}</div>
                  <div className="mp-row-sub">
                    {formatRelativeTime(doc.updatedAt)}
                    {doc.starNote ? ` · ${doc.starNote}` : ''}
                  </div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </div>
            ))}

          {showFolders &&
            starredFolders.map((folder) => (
              <div
                key={folder.id}
                className="mp-row-card"
                style={{ cursor: 'pointer' }}
                onClick={() => push('folder-detail', { folderId: folder.id })}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFolderStar(folder.id);
                  }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28 }}
                >
                  <Folder size={20} fill="#f59e0b" color="#f59e0b" />
                </button>
                <div className="mp-row-main">
                  <div className="mp-row-title">{folder.name}</div>
                  <div className="mp-row-sub">已收藏文件夹</div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </div>
            ))}

          {((showDocs && starredDocs.length === 0) && (!showFolders || starredFolders.length === 0)) && (
            <div className="mp-empty">
              <Star size={40} opacity={0.3} />
              <div className="mp-empty-title">暂无收藏内容</div>
              <div className="mp-empty-sub">在编辑器或文件列表中轻点星标即可收藏</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
