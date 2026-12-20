import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  CloudUpload,
  FileArchive,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  FolderOpen,
  Image as ImageIcon,
  FileText,
  Palette,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { ConflictStrategy, ImportHistoryEntry } from '../types';
import { stageFilesForImport, StagedImportPlan } from '../engine/importEngine';
import { formatBytes, formatRelativeTime } from '../utils/format';

const STRATEGY_OPTIONS: Array<{ id: ConflictStrategy; label: string; desc: string }> = [
  { id: 'rename', label: '自动重命名', desc: '保留双方并追加序号' },
  { id: 'skip', label: '跳过重复', desc: '保持已有文档不变' },
  { id: 'keep-both', label: '保留两个版本', desc: '以新副本形式导入' },
  { id: 'overwrite', label: '覆盖原文件', desc: '需二次确认' },
];

export const ImportCenterScreen: React.FC = () => {
  const { state, pop, commitImportPlan, clearImportHistory, showToast } = useApp();
  const multiFileRef = useRef<HTMLInputElement>(null);
  const zipFileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<StagedImportPlan | null>(null);
  const [strategy, setStrategy] = useState<ConflictStrategy>('rename');
  const [targetVaultId, setTargetVaultId] = useState(state.activeVaultId || state.vaults[0]?.id || 'vault-tech');
  const [targetFolderId, setTargetFolderId] = useState<string>(state.settings.defaultFolderId || '');
  const [lastResult, setLastResult] = useState<ImportHistoryEntry | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const handleSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setLoading(true);
    setLastResult(null);
    try {
      const staged = await stageFilesForImport(Array.from(files), state.docs);
      setPlan(staged);
    } catch {
      showToast('预检文件失败，请确认文件未损坏');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = () => {
    if (!plan) return;
    if (strategy === 'overwrite' && plan.duplicateCount > 0 && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    const res = commitImportPlan(plan, strategy, targetVaultId, targetFolderId || null);
    setLastResult(res);
    setPlan(null);
    setConfirmOverwrite(false);
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">外部文件导入中心</div>
        <div className="mp-nav-side right" />
      </div>

      <input
        ref={multiFileRef}
        type="file"
        multiple
        accept=".md,.markdown,.mdown,.mkd,.txt,.html,.htm,.docx,.rtf,.pdf,.png,.jpg,.jpeg,.webp,.gif,.css,.toml,.typora-theme,.zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handleSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={zipFileRef}
        type="file"
        accept=".zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handleSelected(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        {/* Entry Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
          <button
            type="button"
            className="mp-row-card grid-item"
            style={{ alignItems: 'center', textAlign: 'center', padding: '18px 10px' }}
            onClick={() => multiFileRef.current?.click()}
          >
            <span className="mp-row-icon-box" style={{ background: '#e8f1ff', color: '#3b82f6' }}>
              <FolderOpen size={22} />
            </span>
            <div className="mp-row-title">选择多文件导入</div>
            <div className="mp-row-sub">MD / TXT / HTML / DOCX / PDF / 图片</div>
          </button>

          <button
            type="button"
            className="mp-row-card grid-item"
            style={{ alignItems: 'center', textAlign: 'center', padding: '18px 10px' }}
            onClick={() => zipFileRef.current?.click()}
          >
            <span className="mp-row-icon-box" style={{ background: '#f0eaff', color: '#7c5df7' }}>
              <FileArchive size={22} />
            </span>
            <div className="mp-row-title">ZIP 批量导入</div>
            <div className="mp-row-sub">安全解压 · 保留目录 · 修复图片路径</div>
          </button>
        </div>

        <div className="mp-info-banner">
          <CloudUpload size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            默认采用<strong>复制导入</strong>，不会修改或删除外部源文件。内置 Zip Slip 路径穿越防护、80 MB 解压上限及相对图片路径自动修复。
          </span>
        </div>

        {loading && (
          <div className="mp-setting-group" style={{ padding: 18, textAlign: 'center' }}>
            正在解析与安全预检文件，请稍候...
          </div>
        )}

        {/* Pre-import Staging Preview */}
        {plan && (
          <div className="mp-setting-group" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: 15 }}>导入预检报告</strong>
              <span className="mp-badge blue">共 {plan.totalCount} 项 · {formatBytes(plan.estimatedBytes)}</span>
            </div>

            <div className="mp-quick-grid" style={{ marginBottom: 10 }}>
              <div className="mp-quick-card" style={{ padding: 9 }}>
                <FileText size={16} color="#3b82f6" />
                <div className="mp-quick-title">{plan.markdownCount}</div>
                <div className="mp-quick-count">文档</div>
              </div>
              <div className="mp-quick-card" style={{ padding: 9 }}>
                <ImageIcon size={16} color="#10b981" />
                <div className="mp-quick-title">{plan.imageCount}</div>
                <div className="mp-quick-count">图片</div>
              </div>
              <div className="mp-quick-card" style={{ padding: 9 }}>
                <Palette size={16} color="#7c5df7" />
                <div className="mp-quick-title">{plan.themeCount}</div>
                <div className="mp-quick-count">主题</div>
              </div>
            </div>

            {(plan.folders.length > 0 || plan.duplicateCount > 0 || plan.unsupportedCount > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {plan.folders.length > 0 && <span className="mp-badge gray">{plan.folders.length} 个目录</span>}
                {plan.duplicateCount > 0 && <span className="mp-badge orange">{plan.duplicateCount} 个重名</span>}
                {plan.unsupportedCount > 0 && <span className="mp-badge gray">{plan.unsupportedCount} 个不支持格式</span>}
              </div>
            )}

            {plan.securityWarnings.map((w, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, fontSize: 12, color: '#b45309', marginBottom: 6 }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{w}</span>
              </div>
            ))}

            {/* Target Vault & Folder */}
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">目标知识库</span>
              <select className="mp-select" value={targetVaultId} onChange={(e) => setTargetVaultId(e.target.value)}>
                {state.vaults.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">目标文件夹</span>
              <select className="mp-select" value={targetFolderId} onChange={(e) => setTargetFolderId(e.target.value)}>
                <option value="">根目录</option>
                {state.folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div className="mp-setting-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
              <span className="mp-setting-row-label">重名冲突策略</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {STRATEGY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`mp-secondary-btn ${strategy === opt.id ? 'active' : ''}`}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '8px 10px',
                      border: strategy === opt.id ? '1.5px solid var(--mp-primary)' : '1px solid transparent',
                      background: strategy === opt.id ? '#edf2ff' : 'var(--mp-surface-muted)',
                    }}
                    onClick={() => {
                      setStrategy(opt.id);
                      setConfirmOverwrite(false);
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: strategy === opt.id ? 'var(--mp-primary-deep)' : 'var(--mp-text)' }}>
                      {opt.label}
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--mp-text-secondary)', fontWeight: 400 }}>
                      {opt.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {confirmOverwrite && (
              <div className="mp-info-banner" style={{ background: '#fee2e2', color: '#b91c1c', marginTop: 8 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>确认覆盖 {plan.duplicateCount} 个同名已有文档吗？此操作无法撤销（请再次点击确认按钮）。</span>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button type="button" className="mp-secondary-btn" onClick={() => { setPlan(null); setConfirmOverwrite(false); }}>
                取消
              </button>
              <button type="button" className="mp-primary-cta" onClick={handleCommit}>
                {confirmOverwrite ? '确认覆盖并导入' : `开始导入 (${plan.totalCount})`}
              </button>
            </div>
          </div>
        )}

        {/* Execution Result Card */}
        {lastResult && (
          <div className="mp-setting-group" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <CheckCircle2 size={18} color="#22c55e" />
              <strong style={{ fontSize: 14.5 }}>
                导入完成：成功 {lastResult.successCount} · 跳过 {lastResult.skippedCount} · 失败 {lastResult.failedCount}
              </strong>
            </div>
            {lastResult.errors.length > 0 && (
              <div style={{ fontSize: 12, color: '#b45309', display: 'grid', gap: 4 }}>
                {lastResult.errors.slice(0, 6).map((err, i) => (
                  <div key={i} style={{ display: 'flex', gap: 5 }}>
                    <XCircle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{err}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Import History */}
        <div className="mp-section-head" style={{ marginTop: 16 }}>
          <h3>导入历史 ({state.importHistory.length})</h3>
          {state.importHistory.length > 0 && (
            <button type="button" className="mp-link-btn" onClick={clearImportHistory}>
              <Trash2 size={13} /> 清空记录
            </button>
          )}
        </div>

        {state.importHistory.length === 0 ? (
          <div className="mp-empty" style={{ padding: '24px 12px' }}>
            <div className="mp-empty-sub">暂无导入记录，清空记录不会删除已导入文档</div>
          </div>
        ) : (
          <div className="mp-card-list">
            {state.importHistory.map((h) => (
              <div key={h.id} className="mp-row-card" style={{ padding: '11px 12px' }}>
                <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
                  {h.source === 'zip' ? <FileArchive size={18} /> : <CloudUpload size={18} />}
                </span>
                <div className="mp-row-main">
                  <div className="mp-row-title" style={{ fontSize: 13.5 }}>
                    {h.source === 'zip' ? 'ZIP 批量导入' : '多文件导入'} · 共 {h.totalCount} 项
                  </div>
                  <div className="mp-row-sub">
                    {formatRelativeTime(h.timestamp)} · 成功 {h.successCount} / 跳过 {h.skippedCount} / 失败 {h.failedCount}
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
