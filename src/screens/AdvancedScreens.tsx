import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  History,
  RotateCcw,
  Plus,
  CheckSquare,
  AlertTriangle,
  Link2Off,
  Copy,
  Zap,
  Trash2,
  HardDrive,
  Archive,
  Upload,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { computeLineDiff, extractAllTasks } from '../engine/diffEngine';
import { extractWikiLinks, formatBytes, formatRelativeTime } from '../utils/format';
import {
  exportFullBackupArchiveZip,
  getEstimatedStorageBytes,
  parseBackupFile,
} from '../store/storage';
import { AppStateData } from '../types';

/* ---------- P1: 文档版本历史 ---------- */
export const VersionHistoryScreen: React.FC<{ docId?: string }> = ({ docId }) => {
  const { state, activeDocId, pop, createVersionSnapshot, restoreVersion, showToast } = useApp();
  const targetId = docId || activeDocId;
  const doc = state.docs.find((d) => d.id === targetId);
  const versions = state.docVersions
    .filter((v) => v.docId === targetId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const [selectedVerId, setSelectedVerId] = useState<string | null>(versions[0]?.id || null);
  const [noteInput, setNoteInput] = useState('');

  const selectedVer = versions.find((v) => v.id === selectedVerId);
  const diffLines = useMemo(() => {
    if (!selectedVer || !doc) return [];
    return computeLineDiff(selectedVer.content, doc.content);
  }, [selectedVer, doc]);

  if (!doc) return null;

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">版本历史</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-setting-group" style={{ padding: 12 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>{doc.title}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="版本备注（如：定稿前备份）"
              style={{
                flex: 1,
                minWidth: 0,
                padding: '8px 10px',
                borderRadius: 9,
                border: '1px solid var(--mp-border-strong)',
                background: 'var(--mp-bg)',
                fontSize: 13,
              }}
            />
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ background: 'var(--mp-gradient-btn)', color: '#fff', flexShrink: 0 }}
              onClick={() => {
                createVersionSnapshot(doc.id, noteInput, 'manual');
                setNoteInput('');
              }}
            >
              <Plus size={15} /> 创建快照
            </button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--mp-text-tertiary)', marginTop: 6 }}>
            每个文档最多保留 {state.settings.maxVersionsPerDoc} 个历史版本；恢复前会自动备份当前内容。
          </div>
        </div>

        {versions.length === 0 ? (
          <div className="mp-empty">
            <History size={40} opacity={0.32} />
            <div className="mp-empty-title">暂无历史快照</div>
            <div className="mp-empty-sub">点击上方「创建快照」即可记录当前版本</div>
          </div>
        ) : (
          <div className="mp-card-list">
            {versions.map((ver) => {
              const active = ver.id === selectedVerId;
              return (
                <div
                  key={ver.id}
                  className="mp-row-card"
                  style={{
                    cursor: 'pointer',
                    borderColor: active ? 'var(--mp-primary)' : undefined,
                  }}
                  onClick={() => setSelectedVerId(ver.id)}
                >
                  <span className="mp-row-icon-box" style={{ background: '#f0eaff', color: '#7c5df7' }}>
                    <History size={18} />
                  </span>
                  <div className="mp-row-main">
                    <div className="mp-row-title" style={{ fontSize: 13.5 }}>{ver.note}</div>
                    <div className="mp-row-sub">
                      {formatRelativeTime(ver.createdAt)} · {ver.wordCount} 字 · {ver.kind === 'pre-restore' ? '恢复前保护' : ver.kind === 'auto' ? '自动' : '手动'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mp-secondary-btn"
                    style={{ padding: '5px 9px', fontSize: 11.5 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      restoreVersion(ver.id);
                      showToast('已安全恢复');
                    }}
                  >
                    <RotateCcw size={13} /> 恢复
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {selectedVer && (
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
              逐行差异对比（所选版本 → 当前）
            </div>
            <div
              style={{
                fontFamily: 'var(--mp-font-mono)',
                fontSize: 11.5,
                lineHeight: 1.55,
                maxHeight: 240,
                overflow: 'auto',
                borderRadius: 9,
                border: '1px solid var(--mp-border)',
                padding: 6,
              }}
            >
              {diffLines.map((ln, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '1px 6px',
                    whiteSpace: 'pre-wrap',
                    background:
                      ln.type === 'added'
                        ? 'rgba(34,197,94,0.14)'
                        : ln.type === 'removed'
                          ? 'rgba(239,68,68,0.14)'
                          : 'transparent',
                    color:
                      ln.type === 'added'
                        ? '#15803d'
                        : ln.type === 'removed'
                          ? '#b91c1c'
                          : 'var(--mp-text-secondary)',
                  }}
                >
                  {ln.type === 'added' ? '+ ' : ln.type === 'removed' ? '− ' : '  '}
                  {ln.text || ' '}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- P1: 全局任务中心 ---------- */
export const TasksScreen: React.FC = () => {
  const { state, pop, openDoc, toggleTaskGlobal } = useApp();
  const [filter, setFilter] = useState<'todo' | 'all' | 'done'>('todo');
  const allTasks = useMemo(() => extractAllTasks(state.docs), [state.docs]);
  const doneCount = allTasks.filter((t) => t.done).length;
  const pct = allTasks.length ? Math.round((doneCount / allTasks.length) * 100) : 0;

  const visible = allTasks.filter((t) =>
    filter === 'all' ? true : filter === 'done' ? t.done : !t.done
  );

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">全局任务中心</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-setting-group" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <strong style={{ fontSize: 13.5 }}>任务完成进度</strong>
            <span className="mp-badge blue">{doneCount} / {allTasks.length} ({pct}%)</span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'var(--mp-surface-muted)', overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--mp-gradient-btn)', borderRadius: 99 }} />
          </div>
        </div>

        <div className="mp-segmented">
          {[
            { id: 'todo', label: `待办 (${allTasks.length - doneCount})` },
            { id: 'done', label: `已完成 (${doneCount})` },
            { id: 'all', label: `全部 (${allTasks.length})` },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`mp-seg-btn ${filter === s.id ? 'active-blue' : ''}`}
              onClick={() => setFilter(s.id as typeof filter)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="mp-empty">
            <CheckSquare size={38} opacity={0.32} />
            <div className="mp-empty-title">暂无匹配任务</div>
            <div className="mp-empty-sub">在任意文档中使用 `- [ ] 事项` 即可自动汇总</div>
          </div>
        ) : (
          <div className="mp-card-list">
            {visible.map((t, idx) => (
              <div key={`${t.docId}-${t.taskIndex}-${idx}`} className="mp-row-card" style={{ padding: '11px 12px' }}>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => toggleTaskGlobal(t.docId, t.taskIndex)}
                  style={{ width: 18, height: 18, accentColor: '#5b7cfa', flexShrink: 0, cursor: 'pointer' }}
                />
                <div className="mp-row-main" style={{ cursor: 'pointer' }} onClick={() => openDoc(t.docId, 'preview')}>
                  <div
                    className="mp-row-title"
                    style={{
                      fontSize: 13.5,
                      textDecoration: t.done ? 'line-through' : 'none',
                      opacity: t.done ? 0.55 : 1,
                    }}
                  >
                    {t.text}
                  </div>
                  <div className="mp-row-sub">
                    {t.docTitle}
                    {t.dueDate ? ` · 截止 ${t.dueDate}` : ''}
                    {t.priority === 'high' ? ' · 高优先级' : t.priority === 'medium' ? ' · 中优先级' : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- P2: 知识库健康检查 & 反向链接 ---------- */
export const HealthCheckScreen: React.FC = () => {
  const { state, pop, openDoc } = useApp();
  const activeDocs = useMemo(() => state.docs.filter((d) => !d.deletedAt), [state.docs]);

  const report = useMemo(() => {
    const titleSet = new Set(activeDocs.map((d) => d.title.toLowerCase()));
    const incoming = new Map<string, string[]>();
    const brokenLinks: Array<{ docId: string; docTitle: string; target: string }> = [];

    for (const d of activeDocs) {
      for (const target of extractWikiLinks(d.content)) {
        if (!titleSet.has(target.toLowerCase())) {
          brokenLinks.push({ docId: d.id, docTitle: d.title, target });
        } else {
          const arr = incoming.get(target.toLowerCase()) || [];
          if (!arr.includes(d.title)) arr.push(d.title);
          incoming.set(target.toLowerCase(), arr);
        }
      }
    }

    const orphans = activeDocs.filter(
      (d) =>
        extractWikiLinks(d.content).length === 0 &&
        !(incoming.get(d.title.toLowerCase())?.length)
    );

    const seenTitles = new Map<string, number>();
    activeDocs.forEach((d) => {
      const k = d.title.trim().toLowerCase();
      seenTitles.set(k, (seenTitles.get(k) || 0) + 1);
    });
    const duplicateTitles = Array.from(seenTitles.entries()).filter(([, cnt]) => cnt > 1);

    const score = Math.max(
      40,
      Math.min(100, 100 - brokenLinks.length * 8 - orphans.length * 5 - duplicateTitles.length * 10)
    );

    return { brokenLinks, orphans, duplicateTitles, incoming, score };
  }, [activeDocs]);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">知识库健康检查</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-quick-grid">
          <div className="mp-quick-card">
            <div className="mp-quick-title" style={{ color: report.score >= 85 ? '#16a34a' : '#d97706', fontSize: 18 }}>
              {report.score}
            </div>
            <div className="mp-quick-count">健康评分</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{report.brokenLinks.length}</div>
            <div className="mp-quick-count">失效链接</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{report.orphans.length}</div>
            <div className="mp-quick-count">孤立文档</div>
          </div>
        </div>

        <div className="mp-section-head"><h3>失效内部链接</h3></div>
        {report.brokenLinks.length === 0 ? (
          <div className="mp-info-banner" style={{ background: '#dcfce7', color: '#15803d' }}>
            <CheckCircle2 size={16} /> 所有 `[[双向链接]]` 均有效指向真实文档
          </div>
        ) : (
          <div className="mp-card-list">
            {report.brokenLinks.map((b, i) => (
              <button key={i} type="button" className="mp-row-card" onClick={() => openDoc(b.docId, 'edit')}>
                <span className="mp-row-icon-box" style={{ background: '#fee2e2', color: '#ef4444' }}><Link2Off size={18} /></span>
                <div className="mp-row-main">
                  <div className="mp-row-title">[[{b.target}]]</div>
                  <div className="mp-row-sub">位于「{b.docTitle}」中</div>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="mp-section-head"><h3>孤立文档（无入链也无出链）</h3></div>
        {report.orphans.length === 0 ? (
          <div className="mp-info-banner" style={{ background: '#dcfce7', color: '#15803d' }}>
            <CheckCircle2 size={16} /> 没有孤立文档，知识网络连通良好
          </div>
        ) : (
          <div className="mp-card-list">
            {report.orphans.map((d) => (
              <button key={d.id} type="button" className="mp-row-card" onClick={() => openDoc(d.id, 'edit')}>
                <span className="mp-row-icon-box" style={{ background: '#fff4e0', color: '#d97706' }}><AlertTriangle size={18} /></span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{d.title}</div>
                  <div className="mp-row-sub">建议添加 [[关联文档]] 建立知识连接</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {report.duplicateTitles.length > 0 && (
          <>
            <div className="mp-section-head"><h3>重复标题文档</h3></div>
            <div className="mp-card-list">
              {report.duplicateTitles.map(([title, count]) => (
                <div key={title} className="mp-row-card">
                  <span className="mp-row-icon-box" style={{ background: '#f0eaff', color: '#7c5df7' }}><Copy size={18} /></span>
                  <div className="mp-row-main">
                    <div className="mp-row-title">{title}</div>
                    <div className="mp-row-sub">发现 {count} 篇同名文档</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mp-section-head"><h3>反向链接概览</h3></div>
        <div className="mp-card-list">
          {activeDocs.map((d) => {
            const backs = report.incoming.get(d.title.toLowerCase()) || [];
            return (
              <button key={d.id} type="button" className="mp-row-card" onClick={() => openDoc(d.id, 'preview')}>
                <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}><FileText size={18} /></span>
                <div className="mp-row-main">
                  <div className="mp-row-title">{d.title}</div>
                  <div className="mp-row-sub">
                    {backs.length > 0 ? `被引用 ${backs.length} 次：${backs.slice(0, 3).join('、')}` : '暂无反向引用'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ---------- P3: 快捷短语 ---------- */
export const QuickPhrasesScreen: React.FC = () => {
  const { state, pop, addQuickPhrase, updateQuickPhrase, deleteQuickPhrase } = useApp();
  const [trigger, setTrigger] = useState('');
  const [label, setLabel] = useState('');
  const [expansion, setExpansion] = useState('');

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">快捷短语</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-info-banner">
          <Zap size={16} style={{ flexShrink: 0 }} />
          <span>在编辑器内输入触发词（如 <code>;date</code>）即可自动展开。支持变量：<code>{'{{date}}'}</code>、<code>{'{{time}}'}</code>。</span>
        </div>

        <div className="mp-setting-group" style={{ padding: 12 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="触发词如 ;sig" style={{ width: '40%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', fontSize: 13 }} />
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="说明如 签名档" style={{ flex: 1, padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', fontSize: 13 }} />
          </div>
          <textarea value={expansion} onChange={(e) => setExpansion(e.target.value)} placeholder="展开内容..." style={{ width: '100%', height: 60, padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', fontSize: 12.5, marginBottom: 8 }} />
          <button
            type="button"
            className="mp-primary-cta"
            style={{ height: 38, fontSize: 13.5 }}
            onClick={() => {
              if (!trigger.trim() || !expansion.trim()) return;
              addQuickPhrase({ trigger: trigger.trim(), label: label.trim() || trigger.trim(), expansion, enabled: true });
              setTrigger('');
              setLabel('');
              setExpansion('');
            }}
          >
            添加快捷短语
          </button>
        </div>

        <div className="mp-card-list">
          {state.quickPhrases.map((p) => (
            <div key={p.id} className="mp-row-card">
              <div className="mp-row-main">
                <div className="mp-row-title">
                  <code style={{ color: 'var(--mp-primary)' }}>{p.trigger}</code> · {p.label}
                </div>
                <div className="mp-row-sub">{p.expansion.replace(/\n/g, ' ↵ ')}</div>
              </div>
              <button
                type="button"
                className={`mp-switch ${p.enabled ? 'on' : ''}`}
                onClick={() => updateQuickPhrase(p.id, { enabled: !p.enabled })}
              />
              <button type="button" className="mp-icon-btn" style={{ width: 28, height: 28 }} onClick={() => deleteQuickPhrase(p.id)}>
                <Trash2 size={14} color="#ef4444" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------- P3: 存储管理与完整归档备份 ---------- */
export const StorageManagerScreen: React.FC = () => {
  const { state, pop, replaceFullState, showToast } = useApp();
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [stagedBackup, setStagedBackup] = useState<{ state: AppStateData; summary: string } | null>(null);

  const totalBytes = getEstimatedStorageBytes(state);
  const docsBytes = state.docs.reduce((a, b) => a + b.sizeBytes, 0);
  const attBytes = state.attachments.reduce((a, b) => a + b.sizeBytes, 0);

  const handlePickBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await parseBackupFile(file);
      setStagedBackup(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '备份校验失败');
    }
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">存储与完整备份</div>
        <div className="mp-nav-side right" />
      </div>

      <input
        ref={restoreInputRef}
        type="file"
        accept=".zip,.json"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handlePickBackup(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-setting-group">
          <div className="mp-setting-row"><span className="mp-setting-row-label"><HardDrive size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />本地总数据占用</span><strong>{formatBytes(totalBytes)}</strong></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">文档索引（{state.docs.length} 篇）</span><span>{formatBytes(docsBytes)}</span></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">图片与附件（{state.attachments.length} 个）</span><span>{formatBytes(attBytes)}</span></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">历史快照（{state.docVersions.length} 条）</span><span>保留上限 {state.settings.maxVersionsPerDoc}/篇</span></div>
        </div>

        <button
          type="button"
          className="mp-primary-cta"
          style={{ marginBottom: 10 }}
          onClick={async () => {
            try {
              const mode = await exportFullBackupArchiveZip(state);
              showToast(mode === 'shared' ? '已调起分享保存完整 ZIP 备份' : '已下载完整归档备份 ZIP');
            } catch {
              showToast('生成归档备份失败');
            }
          }}
        >
          <Archive size={16} /> 一键导出完整归档备份 (.zip)
        </button>

        <button
          type="button"
          className="mp-secondary-btn"
          style={{ width: '100%', padding: 12, marginBottom: 14 }}
          onClick={() => restoreInputRef.current?.click()}
        >
          <Upload size={16} /> 校验并恢复备份 (.zip / .json)
        </button>

        {stagedBackup && (
          <div className="mp-setting-group" style={{ padding: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>备份完整性校验通过</div>
            <div style={{ fontSize: 12.5, color: 'var(--mp-text-secondary)', marginBottom: 10 }}>
              {stagedBackup.summary}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="mp-secondary-btn" onClick={() => setStagedBackup(null)}>取消</button>
              <button
                type="button"
                className="mp-primary-cta"
                style={{ height: 38, fontSize: 13.5 }}
                onClick={() => {
                  replaceFullState(stagedBackup.state);
                  setStagedBackup(null);
                }}
              >
                确认恢复数据
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
