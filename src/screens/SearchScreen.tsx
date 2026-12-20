import React, { useMemo, useState } from 'react';
import { Search, X, SlidersHorizontal, ChevronRight, FileText, Hash, Library } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatBytes, formatRelativeTime } from '../utils/format';

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <span className="mp-hl">{text.slice(idx, idx + q.length)}</span>
      {text.slice(idx + q.length)}
    </>
  );
}

export const SearchScreen: React.FC<{ initialQuery?: string }> = ({ initialQuery = '主题' }) => {
  const { state, openDoc, push, addSearchHistory, clearSearchHistory, addSavedSearch } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<'all' | 'doc' | 'tag' | 'vault' | 'code'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [onlyUnfinishedTasks, setOnlyUnfinishedTasks] = useState(false);
  const [daysRange, setDaysRange] = useState<number>(0);

  const q = query.trim().toLowerCase();

  const matchedDocs = useMemo(() => {
    const terms = q.split(/\s+/).filter(Boolean);
    const includes = terms.filter((t) => !t.startsWith('-'));
    const excludes = terms.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
    const cutoff = daysRange > 0 ? Date.now() - daysRange * 86400000 : 0;

    return state.docs
      .filter((d) => !d.deletedAt)
      .filter((d) => !onlyStarred || d.starred)
      .filter((d) => !onlyUnfinishedTasks || d.content.includes('- [ ]'))
      .filter((d) => cutoff === 0 || d.updatedAt >= cutoff)
      .filter((d) => {
        if (scope === 'code' && !d.content.includes('```')) return false;
        if (includes.length === 0 && excludes.length === 0) return true;
        const hay = `${d.title}\n${(d.aliases || []).join(' ')}\n${d.content}\n${d.tags.join(' ')}`.toLowerCase();
        if (excludes.some((ex) => hay.includes(ex))) return false;
        return includes.every((inc) => hay.includes(inc));
      })
      .sort((a, b) => {
        const aTitle = q && a.title.toLowerCase().includes(q) ? 1 : 0;
        const bTitle = q && b.title.toLowerCase().includes(q) ? 1 : 0;
        return bTitle - aTitle || b.updatedAt - a.updatedAt;
      });
  }, [state.docs, q, onlyStarred, onlyUnfinishedTasks, daysRange, scope]);

  const matchedVaults = useMemo(() => {
    if (!q) return state.vaults;
    return state.vaults.filter(
      (v) => v.name.toLowerCase().includes(q) || v.description.toLowerCase().includes(q)
    );
  }, [state.vaults, q]);

  const matchedTags = useMemo(() => {
    const all = new Set<string>();
    state.docs.filter((d) => !d.deletedAt).forEach((d) => d.tags.forEach((t) => all.add(t)));
    return Array.from(all).filter((t) => !q || t.toLowerCase().includes(q));
  }, [state.docs, q]);

  return (
    <div className="mp-app-viewport">
      <header className="mp-large-header">
        <h2>搜索</h2>
        <button
          type="button"
          className="mp-icon-btn"
          title="高级筛选"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal size={19} color={onlyStarred ? 'var(--mp-primary)' : undefined} />
        </button>
      </header>

      <div className="mp-scroll">
        <div className="mp-search-box" style={{ background: 'var(--mp-surface)', border: '1px solid var(--mp-border)' }}>
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addSearchHistory(query)}
            placeholder="搜索文件名、正文、标签或知识库..."
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="清空">
              <X size={16} color="var(--mp-text-tertiary)" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="mp-pills">
          {[
            { id: 'all', label: '全部' },
            { id: 'doc', label: '文档' },
            { id: 'code', label: '代码块' },
            { id: 'tag', label: '标签' },
            { id: 'vault', label: '知识库' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mp-pill ${scope === item.id ? 'active' : ''}`}
              onClick={() => setScope(item.id as typeof scope)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Saved Searches */}
        {state.savedSearches.length > 0 && (
          <div className="mp-pills" style={{ marginTop: -6 }}>
            {state.savedSearches.map((ss) => (
              <button
                key={ss.id}
                type="button"
                className="mp-pill"
                style={{ background: '#f0eaff', color: '#6d28d9', fontSize: 11.5 }}
                onClick={() => {
                  setQuery(ss.query);
                  setScope(ss.scope);
                  setOnlyStarred(!!ss.onlyStarred);
                  setOnlyUnfinishedTasks(!!ss.onlyUnfinishedTasks);
                  setDaysRange(ss.daysRange || 0);
                }}
              >
                ★ {ss.label}
              </button>
            ))}
          </div>
        )}

        {showFilters && (
          <div className="mp-setting-group" style={{ marginBottom: 12 }}>
            <div className="mp-setting-row">
              <div>
                <div className="mp-setting-row-label">仅显示已收藏</div>
                <div className="mp-setting-row-sub">支持用 -关键词 排除匹配内容</div>
              </div>
              <button
                type="button"
                className={`mp-switch ${onlyStarred ? 'on' : ''}`}
                onClick={() => setOnlyStarred((v) => !v)}
              />
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">仅含未完成任务</span>
              <button
                type="button"
                className={`mp-switch ${onlyUnfinishedTasks ? 'on' : ''}`}
                onClick={() => setOnlyUnfinishedTasks((v) => !v)}
              />
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">时间范围</span>
              <select className="mp-select" value={daysRange} onChange={(e) => setDaysRange(Number(e.target.value))}>
                <option value={0}>不限</option>
                <option value={7}>最近 7 天</option>
                <option value={30}>最近 30 天</option>
              </select>
            </div>
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ width: '100%', margin: '6px 0 8px' }}
              onClick={() =>
                addSavedSearch({
                  label: query.trim() || '自定义筛选',
                  query,
                  scope,
                  onlyStarred,
                  onlyUnfinishedTasks,
                  daysRange,
                })
              }
            >
              保存当前搜索条件
            </button>
          </div>
        )}

        {/* Recent search history when empty */}
        {!q && state.searchHistory.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="mp-section-head">
              <h3>搜索历史</h3>
              <button type="button" className="mp-link-btn" onClick={clearSearchHistory}>
                清空
              </button>
            </div>
            <div className="mp-pills">
              {state.searchHistory.map((h) => (
                <button key={h} type="button" className="mp-pill" onClick={() => setQuery(h)}>
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Document Results with rich thumbnails matching Screen 8 */}
        {(scope === 'all' || scope === 'doc' || scope === 'code') && (
          <div className="mp-card-list">
            {matchedDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                className="mp-row-card"
                style={{ padding: 10 }}
                onClick={() => {
                  addSearchHistory(query);
                  openDoc(doc.id, 'preview');
                }}
              >
                {doc.thumbnail ? (
                  <img
                    src={doc.thumbnail}
                    alt={doc.title}
                    style={{
                      width: 62,
                      height: 48,
                      borderRadius: 10,
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <span className="mp-row-icon-box" style={{ width: 52, height: 48, background: '#edf2ff', color: '#4f6ef7' }}>
                    <FileText size={20} />
                  </span>
                )}
                <div className="mp-row-main">
                  <div className="mp-row-title">
                    <HighlightText text={doc.title} query={query} />
                  </div>
                  <div className="mp-row-sub">
                    {formatRelativeTime(doc.updatedAt)} · {formatBytes(doc.sizeBytes)}
                  </div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </button>
            ))}
          </div>
        )}

        {/* Tag Matches */}
        {(scope === 'tag' || (scope === 'all' && matchedTags.length > 0 && q)) && (
          <div style={{ marginBottom: 14 }}>
            <div className="mp-section-head">
              <h3>匹配标签</h3>
            </div>
            <div className="mp-pills">
              {matchedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="mp-pill active"
                  onClick={() => push('tags')}
                >
                  <Hash size={11} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Vault Matches */}
        {(scope === 'vault' || (scope === 'all' && matchedVaults.length > 0 && q)) && (
          <div className="mp-card-list">
            {matchedVaults.map((v) => (
              <button
                key={v.id}
                type="button"
                className="mp-row-card"
                onClick={() => push('vault-detail', { vaultId: v.id })}
              >
                <span className="mp-row-icon-box" style={{ background: v.color, color: '#fff' }}>
                  <Library size={19} />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title">
                    <HighlightText text={v.name} query={query} />
                  </div>
                  <div className="mp-row-sub">{v.description}</div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
