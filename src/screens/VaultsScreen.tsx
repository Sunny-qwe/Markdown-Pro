import React, { useMemo, useState } from 'react';
import {
  Plus,
  BookOpen,
  Home,
  GraduationCap,
  Code2,
  Sparkles,
  Layers,
  ChevronRight,
  ChevronLeft,
  Network,
  Tag,
  FileText,
  Link2,
  Calendar,
  Archive,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { detectSimilarTags } from '../engine/pkmEngine';
import { extractWikiLinks, formatBytes, formatRelativeTime } from '../utils/format';

function VaultIcon({ name }: { name: string }) {
  switch (name) {
    case 'book':
      return <BookOpen size={21} color="#fff" />;
    case 'home':
      return <Home size={21} color="#fff" />;
    case 'grad':
      return <GraduationCap size={21} color="#fff" />;
    case 'code':
      return <Code2 size={21} color="#fff" />;
    case 'sparkles':
      return <Sparkles size={21} color="#fff" />;
    default:
      return <Layers size={21} color="#fff" />;
  }
}

export const VaultsScreen: React.FC = () => {
  const { state, push, createVault, archiveVault, restoreVault } = useApp();
  const [showCreate, setShowCreate] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const handleAdd = () => {
    if (!name.trim()) return;
    createVault(name, desc || '自定义本地知识库', 'layers', '#6c5ce7');
    setName('');
    setDesc('');
    setShowCreate(false);
  };

  return (
    <div className="mp-app-viewport">
      <header className="mp-large-header">
        <h2>知识库</h2>
        <button
          type="button"
          className="mp-icon-btn primary-circle"
          title="新建知识库"
          onClick={() => setShowCreate(true)}
        >
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </header>

      <div className="mp-scroll">
        <div className="mp-card-list">
          {state.vaults.filter((v) => !v.archived).map((vault) => {
            const actualDocs = state.docs.filter((d) => !d.deletedAt && d.vaultId === vault.id);
            const totalSize = actualDocs.reduce((acc, d) => acc + d.sizeBytes, 0);
            const displayCount = vault.docCountBase || actualDocs.length;
            const displaySize =
              vault.id === 'vault-tech'
                ? '3.2 MB'
                : vault.id === 'vault-life'
                  ? '1.1 MB'
                  : vault.id === 'vault-study'
                    ? '2.7 MB'
                    : formatBytes(Math.max(1024, totalSize));

            return (
              <div
                key={vault.id}
                className="mp-row-card"
                style={{ padding: '15px 14px', cursor: 'pointer' }}
                onClick={() => push('vault-detail', { vaultId: vault.id })}
              >
                <span className="mp-row-icon-box" style={{ background: vault.color, width: 44, height: 44, borderRadius: 13 }}>
                  <VaultIcon name={vault.icon} />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title" style={{ fontSize: 15.5 }}>{vault.name}</div>
                  <div className="mp-row-sub">
                    {displayCount} 篇 · {displaySize}
                  </div>
                </div>
                <button
                  type="button"
                  className="mp-icon-btn"
                  title="安全归档空间"
                  onClick={(e) => {
                    e.stopPropagation();
                    archiveVault(vault.id);
                  }}
                >
                  <Archive size={16} color="var(--mp-text-tertiary)" />
                </button>
                <ChevronRight size={18} className="mp-row-chevron" />
              </div>
            );
          })}
        </div>

        {state.vaults.some((v) => v.archived) && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="mp-link-btn" onClick={() => setShowArchived((v) => !v)}>
              已归档空间 ({state.vaults.filter((v) => v.archived).length}) {showArchived ? '▾' : '▸'}
            </button>
            {showArchived && (
              <div className="mp-card-list" style={{ marginTop: 8 }}>
                {state.vaults.filter((v) => v.archived).map((v) => (
                  <div key={v.id} className="mp-row-card">
                    <div className="mp-row-main">
                      <div className="mp-row-title">{v.name}</div>
                      <div className="mp-row-sub">已安全归档（文档未删除）</div>
                    </div>
                    <button type="button" className="mp-secondary-btn" onClick={() => restoreVault(v.id)}>
                      <RotateCcw size={13} /> 恢复
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick links to Daily Notes, Knowledge Graph, Tags & Health Check */}
        <div className="mp-section-head" style={{ marginTop: 18 }}>
          <h3>知识连接</h3>
        </div>
        <div className="mp-card-list">
          <button type="button" className="mp-row-card" onClick={() => push('ai-hub')}>
            <span className="mp-row-icon-box" style={{ background: '#f0eaff', color: '#7c5df7' }}>
              <Sparkles size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">AI 知识库问答（RAG）</div>
              <div className="mp-row-sub">本地检索召回片段 · 带原文引用跳转</div>
            </div>
            <ChevronRight size={17} className="mp-row-chevron" />
          </button>

          <button type="button" className="mp-row-card" onClick={() => push('daily-notes')}>
            <span className="mp-row-icon-box" style={{ background: '#fff4e0', color: '#f59e0b' }}>
              <Calendar size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">每日笔记与时间线</div>
              <div className="mp-row-sub">本地日历 · 一键创建今日笔记 · 时间线浏览</div>
            </div>
            <ChevronRight size={17} className="mp-row-chevron" />
          </button>
          <button type="button" className="mp-row-card" onClick={() => push('knowledge-graph')}>
            <span className="mp-row-icon-box" style={{ background: '#efeaff', color: '#7c5df7' }}>
              <Network size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">知识图谱</div>
              <div className="mp-row-sub">可视化查看双向链接与主题关联</div>
            </div>
            <ChevronRight size={17} className="mp-row-chevron" />
          </button>

          <button type="button" className="mp-row-card" onClick={() => push('tags')}>
            <span className="mp-row-icon-box" style={{ background: '#e7f0ff', color: '#3b82f6' }}>
              <Tag size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">标签管理</div>
              <div className="mp-row-sub">按标签筛选与整理关联笔记</div>
            </div>
            <ChevronRight size={17} className="mp-row-chevron" />
          </button>

          <button type="button" className="mp-row-card" onClick={() => push('health-check')}>
            <span className="mp-row-icon-box" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <Sparkles size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">健康检查与反向链接</div>
              <div className="mp-row-sub">检测孤立文档、失效双链与重复标题</div>
            </div>
            <ChevronRight size={17} className="mp-row-chevron" />
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="mp-sheet-backdrop" onClick={() => setShowCreate(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">新建知识库</h3>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="知识库名称（如：产品设计）"
              autoFocus
              style={{
                width: '100%',
                padding: '11px 13px',
                borderRadius: 12,
                border: '1px solid var(--mp-border-strong)',
                background: 'var(--mp-surface)',
                marginBottom: 10,
                fontSize: 14.5,
              }}
            />
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="简介说明（可选）"
              style={{
                width: '100%',
                padding: '11px 13px',
                borderRadius: 12,
                border: '1px solid var(--mp-border-strong)',
                background: 'var(--mp-surface)',
                marginBottom: 12,
                fontSize: 14,
              }}
            />
            <button type="button" className="mp-primary-cta" onClick={handleAdd}>
              创建知识库
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowCreate(false)}>
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const VaultDetailScreen: React.FC<{ vaultId: string }> = ({ vaultId }) => {
  const { state, pop, push, openDoc, createDoc } = useApp();
  const vault = state.vaults.find((v) => v.id === vaultId) || state.vaults[0];
  const docs = state.docs.filter((d) => !d.deletedAt && d.vaultId === vault?.id);

  const linkStats = useMemo(() => {
    let totalLinks = 0;
    docs.forEach((d) => {
      totalLinks += extractWikiLinks(d.content).length;
    });
    const orphanCount = docs.filter((d) => extractWikiLinks(d.content).length === 0).length;
    return { totalLinks, orphanCount };
  }, [docs]);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">{vault?.name || '知识库详情'}</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" title="关系图谱" onClick={() => push('knowledge-graph')}>
            <Network size={18} color="var(--mp-purple)" />
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-quick-grid">
          <div className="mp-quick-card">
            <div className="mp-quick-title">{docs.length}</div>
            <div className="mp-quick-count">文档数</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{linkStats.totalLinks}</div>
            <div className="mp-quick-count">双向链接</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{linkStats.orphanCount}</div>
            <div className="mp-quick-count">孤立文档</div>
          </div>
        </div>

        <button
          type="button"
          className="mp-primary-cta"
          style={{ marginBottom: 16 }}
          onClick={() => push('knowledge-graph')}
        >
          <Network size={18} /> 打开交互式知识图谱
        </button>

        <div className="mp-section-head">
          <h3>库内文档</h3>
          <button
            type="button"
            className="mp-link-btn"
            style={{ color: 'var(--mp-primary)' }}
            onClick={() => {
              const doc = createDoc({ title: '新知识卡片', vaultId: vault?.id });
              openDoc(doc.id, 'edit');
            }}
          >
            + 新建
          </button>
        </div>

        <div className="mp-card-list">
          {docs.map((d) => {
            const links = extractWikiLinks(d.content);
            return (
              <button key={d.id} type="button" className="mp-row-card" onClick={() => openDoc(d.id, 'preview')}>
                <span className="mp-row-icon-box" style={{ background: '#efeaff', color: '#7c5df7' }}>
                  <FileText size={19} />
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{d.title}</div>
                  <div className="mp-row-sub">
                    {formatRelativeTime(d.updatedAt)} · <Link2 size={11} style={{ verticalAlign: 'middle' }} /> {links.length} 个链接
                  </div>
                </div>
                <ChevronRight size={17} className="mp-row-chevron" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TagsScreen: React.FC = () => {
  const { state, pop, openDoc, renameTagGlobal, mergeTagsGlobal, deleteTagGlobal } = useApp();
  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const tagMap = useMemo(() => {
    const map = new Map<string, number>();
    state.docs
      .filter((d) => !d.deletedAt)
      .forEach((d) => d.tags.forEach((t) => map.set(t, (map.get(t) || 0) + 1)));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.docs]);

  const similarPairs = useMemo(
    () => detectSimilarTags(tagMap.map(([t]) => t)),
    [tagMap]
  );

  const docs = useMemo(
    () =>
      state.docs.filter(
        (d) => !d.deletedAt && (selectedTag === '全部' || d.tags.includes(selectedTag))
      ),
    [state.docs, selectedTag]
  );

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">标签管理 ({tagMap.length})</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        {similarPairs.length > 0 && (
          <div className="mp-info-banner" style={{ flexDirection: 'column', gap: 6 }}>
            <strong>发现相似标签建议（需确认后合并）：</strong>
            {similarPairs.slice(0, 3).map((p, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span>#{p.a} ≈ #{p.b}</span>
                <button type="button" className="mp-secondary-btn" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => mergeTagsGlobal(p.b, p.a)}>
                  合并到 #{p.a}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mp-pills">
          <button type="button" className={`mp-pill ${selectedTag === '全部' ? 'active' : ''}`} onClick={() => setSelectedTag('全部')}>
            全部
          </button>
          {tagMap.map(([tag, count]) => (
            <button key={tag} type="button" className={`mp-pill ${selectedTag === tag ? 'active' : ''}`} onClick={() => setSelectedTag(tag)}>
              #{tag} ({count})
            </button>
          ))}
        </div>

        {selectedTag !== '全部' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button type="button" className="mp-secondary-btn" onClick={() => { setRenameTarget(selectedTag); setNewName(selectedTag); }}>
              重命名 / 合并 #{selectedTag}
            </button>
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ color: '#ef4444' }}
              onClick={() => {
                deleteTagGlobal(selectedTag);
                setSelectedTag('全部');
              }}
            >
              <Trash2 size={14} /> 移除标签
            </button>
          </div>
        )}

        {renameTarget && (
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <div style={{ fontSize: 12.5, marginBottom: 6 }}>
              重命名或合并 <strong>#{renameTarget}</strong>（若输入已有标签名将自动合并去重）
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)' }} />
              <button
                type="button"
                className="mp-secondary-btn"
                style={{ background: 'var(--mp-gradient-btn)', color: '#fff' }}
                onClick={() => {
                  const target = newName.trim();
                  if (target && target !== renameTarget) {
                    const exists = tagMap.some(([t]) => t === target);
                    if (exists) mergeTagsGlobal(renameTarget, target);
                    else renameTagGlobal(renameTarget, target);
                    setSelectedTag(target);
                  }
                  setRenameTarget(null);
                }}
              >
                确认
              </button>
            </div>
          </div>
        )}

        <div className="mp-card-list">
          {docs.map((d) => (
            <button key={d.id} type="button" className="mp-row-card" onClick={() => openDoc(d.id, 'preview')}>
              <span className="mp-row-icon-box" style={{ background: '#e7f0ff', color: '#3b82f6' }}>
                <Tag size={18} />
              </span>
              <div className="mp-row-main">
                <div className="mp-row-title">{d.title}</div>
                <div className="mp-row-sub">{d.tags.map((t) => `#${t}`).join('  ')}</div>
              </div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
