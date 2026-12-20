import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  RefreshCw,
  Pause,
  Play,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ShieldCheck,
  RotateCcw,
  Copy,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  computeContentHash,
  getOrCreateDeviceId,
  getWebDavPassword,
  setWebDavPassword,
  testWebDavConnection,
} from '../engine/syncEngine';
import { computeLineDiff } from '../engine/diffEngine';
import { formatRelativeTime } from '../utils/format';

export const SyncCenterScreen: React.FC = () => {
  const {
    state,
    pop,
    push,
    updateSettings,
    performWebDavSync,
    resolveSyncConflict,
    rollbackPreRestoreSnapshot,
    clearSyncLogs,
    showToast,
  } = useApp();

  const s = state.settings;
  const [passwordDraft, setPasswordDraft] = useState(() => getWebDavPassword());
  const [syncing, setSyncing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [activeConflictId, setActiveConflictId] = useState<string | null>(null);

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);

  // Compute REAL pending upload count from content hashes vs last synced baseline
  const pendingCount = useMemo(() => {
    let count = 0;
    for (const d of state.docs) {
      if (!s.syncIncludeTrash && d.deletedAt) continue;
      const curHash = computeContentHash(`${d.title}\n---\n${d.content}`);
      if (state.syncBaseHashes[d.id] !== curHash) count += 1;
    }
    return count;
  }, [state.docs, state.syncBaseHashes, s.syncIncludeTrash]);

  const activeConflict = state.syncConflicts.find((c) => c.id === activeConflictId);
  const conflictDiff = useMemo(
    () => (activeConflict ? computeLineDiff(activeConflict.remoteContent, activeConflict.localContent) : []),
    [activeConflict]
  );

  const handleRunSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await performWebDavSync();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">同步与云端中心</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        {/* Real Status Counters */}
        <div className="mp-quick-grid">
          <div className="mp-quick-card">
            <div className="mp-quick-title">{pendingCount}</div>
            <div className="mp-quick-count">待同步变更</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title" style={{ color: state.syncConflicts.length ? '#d97706' : '#16a34a' }}>
              {state.syncConflicts.length}
            </div>
            <div className="mp-quick-count">待处理冲突</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{Object.keys(state.syncBaseHashes).length}</div>
            <div className="mp-quick-count">已确认基线</div>
          </div>
        </div>

        {/* Conflict Queue (Highest Priority!) */}
        {state.syncConflicts.length > 0 && (
          <div className="mp-setting-group" style={{ padding: 12, borderColor: '#f59e0b' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b45309', fontWeight: 700, marginBottom: 8 }}>
              <AlertTriangle size={16} /> 检测到 {state.syncConflicts.length} 个同步冲突（不会静默覆盖）
            </div>
            {state.syncConflicts.map((c) => (
              <div key={c.id} className="mp-row-card" style={{ marginBottom: 8 }}>
                <div className="mp-row-main">
                  <div className="mp-row-title">{c.title}</div>
                  <div className="mp-row-sub">
                    {c.kind === 'delete-vs-modify' ? '删除与修改冲突' : '双端并发修改'} · 远端设备：{c.remoteDeviceName}
                  </div>
                </div>
                <button
                  type="button"
                  className="mp-secondary-btn"
                  style={{ fontSize: 11.5, padding: '5px 8px' }}
                  onClick={() => setActiveConflictId(c.id)}
                >
                  对比并解决
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Conflict Diff Resolver Modal Sheet */}
        {activeConflict && (
          <div className="mp-sheet-backdrop" onClick={() => setActiveConflictId(null)}>
            <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="mp-sheet-handle" />
              <h3 className="mp-sheet-title">解决冲突：{activeConflict.title}</h3>
              <div style={{ fontSize: 11.5, color: 'var(--mp-text-secondary)', marginBottom: 8 }}>
                远端（{activeConflict.remoteDeviceName}） vs 本地（{activeConflict.localDeviceName}）
              </div>
              <div style={{ fontFamily: 'var(--mp-font-mono)', fontSize: 11, maxHeight: 200, overflow: 'auto', border: '1px solid var(--mp-border)', borderRadius: 9, padding: 6, marginBottom: 12 }}>
                {conflictDiff.map((ln, i) => (
                  <div
                    key={i}
                    style={{
                      whiteSpace: 'pre-wrap',
                      background: ln.type === 'added' ? 'rgba(34,197,94,0.14)' : ln.type === 'removed' ? 'rgba(239,68,68,0.14)' : 'transparent',
                      color: ln.type === 'added' ? '#15803d' : ln.type === 'removed' ? '#b91c1c' : 'var(--mp-text-secondary)',
                    }}
                  >
                    {ln.type === 'added' ? '+ ' : ln.type === 'removed' ? '− ' : '  '}{ln.text || ' '}
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                <button type="button" className="mp-primary-cta" onClick={() => { resolveSyncConflict(activeConflict.id, 'both'); setActiveConflictId(null); }}>
                  保留双方版本（推荐 · 安全）
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="mp-secondary-btn" style={{ flex: 1 }} onClick={() => { resolveSyncConflict(activeConflict.id, 'local'); setActiveConflictId(null); }}>
                    保留本地
                  </button>
                  <button type="button" className="mp-secondary-btn" style={{ flex: 1 }} onClick={() => { resolveSyncConflict(activeConflict.id, 'remote'); setActiveConflictId(null); }}>
                    采纳远端
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sync Backend Configuration */}
        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">同步后端</span>
            <select
              className="mp-select"
              value={s.syncProvider}
              onChange={(e) => updateSettings({ syncProvider: e.target.value as typeof s.syncProvider })}
            >
              <option value="local">仅本地离线（文件 App 可见）</option>
              <option value="webdav">WebDAV（坚果云 / Nextcloud / NAS）</option>
            </select>
          </div>

          <div className="mp-setting-row">
            <span className="mp-setting-row-label">本机名称</span>
            <input
              value={s.deviceName || '我的 iPhone'}
              onChange={(e) => updateSettings({ deviceName: e.target.value })}
              style={{ textAlign: 'right', border: 'none', background: 'transparent', fontWeight: 600, fontSize: 13 }}
            />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">设备标识</span>
            <code style={{ fontSize: 11, color: 'var(--mp-text-tertiary)' }}>{deviceId}</code>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">上次同步</span>
            <span style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>
              {s.lastSyncedAt ? formatRelativeTime(s.lastSyncedAt) : '尚未同步'}
            </span>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">同步回收站删除标记</span>
            <button type="button" className={`mp-switch ${s.syncIncludeTrash ? 'on' : ''}`} onClick={() => updateSettings({ syncIncludeTrash: !s.syncIncludeTrash })} />
          </div>
        </div>

        {s.syncProvider === 'webdav' && (
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <div className="mp-info-banner" style={{ marginBottom: 10 }}>
              <ShieldCheck size={15} style={{ flexShrink: 0 }} />
              <span>密码独立隔离保存（不进入备份或日志）。iPhone 真机通过原生 <code>CapacitorHttp</code> 直连 WebDAV，避开网页 CORS 限制。</span>
            </div>
            <input
              value={s.webdavUrl}
              onChange={(e) => updateSettings({ webdavUrl: e.target.value })}
              placeholder="WebDAV 地址，如 https://dav.jianguoyun.com/dav/MarkdownPro"
              style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8, fontSize: 12.5 }}
            />
            <input
              value={s.webdavUser}
              onChange={(e) => updateSettings({ webdavUser: e.target.value })}
              placeholder="用户名 / 邮箱"
              style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8, fontSize: 12.5 }}
            />
            <input
              type="password"
              value={passwordDraft}
              onChange={(e) => {
                setPasswordDraft(e.target.value);
                setWebDavPassword(e.target.value);
              }}
              placeholder="应用专用密码"
              style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8, fontSize: 12.5 }}
            />
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ width: '100%' }}
              disabled={testing}
              onClick={async () => {
                setTesting(true);
                const res = await testWebDavConnection({ url: s.webdavUrl, username: s.webdavUser, password: passwordDraft });
                setTestResult(res);
                setTesting(false);
              }}
            >
              {testing ? '测试连接中...' : '测试 WebDAV 连接'}
            </button>
            {testResult && (
              <div style={{ marginTop: 8, fontSize: 12, color: testResult.ok ? '#15803d' : '#b91c1c', display: 'flex', gap: 5 }}>
                {testResult.ok ? <CheckCircle2 size={14} style={{ flexShrink: 0 }} /> : <AlertTriangle size={14} style={{ flexShrink: 0 }} />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        )}

        {/* Sync Controls */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button type="button" className="mp-primary-cta" style={{ flex: 1 }} disabled={syncing} onClick={() => void handleRunSync()}>
            <RefreshCw size={16} /> {syncing ? '正在同步...' : '立即同步'}
          </button>
          <button
            type="button"
            className="mp-secondary-btn"
            onClick={() => updateSettings({ syncPaused: !s.syncPaused })}
            title={s.syncPaused ? '恢复同步' : '暂停同步'}
          >
            {s.syncPaused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>

        {/* Backup & Rollback Entry */}
        <div className="mp-card-list">
          <button type="button" className="mp-row-card" onClick={() => push('storage-manager')}>
            <div className="mp-row-main">
              <div className="mp-row-title">完整归档备份与恢复 (.zip)</div>
              <div className="mp-row-sub">同步 ≠ 备份；定期备份可防误删</div>
            </div>
          </button>
          {state.preRestoreSnapshotJson && (
            <button type="button" className="mp-row-card" onClick={rollbackPreRestoreSnapshot}>
              <span className="mp-row-icon-box" style={{ background: '#fff4e0', color: '#d97706' }}><RotateCcw size={18} /></span>
              <div className="mp-row-main">
                <div className="mp-row-title">回滚上次备份恢复</div>
                <div className="mp-row-sub">一键回到恢复前的保护快照</div>
              </div>
            </button>
          )}
        </div>

        {/* Sync Logs */}
        <div className="mp-section-head">
          <h3>同步日志 ({state.syncLogs.length})</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="mp-link-btn"
              onClick={() => {
                const txt = state.syncLogs.map((l) => `[${new Date(l.timestamp).toISOString()}] ${l.provider} ${l.status}: ${l.message}`).join('\n');
                navigator.clipboard?.writeText(txt).then(() => showToast('已复制脱敏日志'));
              }}
            >
              <Copy size={12} /> 复制
            </button>
            {state.syncLogs.length > 0 && (
              <button type="button" className="mp-link-btn" onClick={clearSyncLogs}>
                <Trash2 size={12} /> 清空
              </button>
            )}
          </div>
        </div>
        <div className="mp-card-list">
          {state.syncLogs.map((log) => (
            <div key={log.id} className="mp-row-card" style={{ padding: '10px 12px' }}>
              <div className="mp-row-main">
                <div className="mp-row-title" style={{ fontSize: 12.5 }}>{log.message}</div>
                <div className="mp-row-sub">{formatRelativeTime(log.timestamp)} · {log.provider.toUpperCase()}</div>
              </div>
              <span className={`mp-badge ${log.status === 'success' ? 'green' : log.status === 'warning' ? 'orange' : 'gray'}`}>
                {log.status === 'success' ? '成功' : log.status === 'warning' ? '提醒' : '失败'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
