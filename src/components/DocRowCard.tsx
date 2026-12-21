import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Star,
  MoreHorizontal,
  Eye,
  Edit3,
  FolderInput,
  Download,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { DocumentItem } from '../types';
import { useApp } from '../store/AppContext';

interface DocRowCardProps {
  doc: DocumentItem;
  subtitle: string;
  isGrid?: boolean;
  onOpen?: () => void;
}

const SWIPE_REVEAL_WIDTH = 128;

export const DocRowCard: React.FC<DocRowCardProps> = ({ doc, subtitle, isGrid = false, onOpen }) => {
  const {
    state,
    openDoc,
    updateDoc,
    renameDocWithLinkUpdate,
    deleteDocToTrash,
    push,
    showToast,
  } = useApp();

  const [showSheet, setShowSheet] = useState(false);
  const [sheetMode, setSheetMode] = useState<'actions' | 'rename' | 'move'>('actions');
  const [renameDraft, setRenameDraft] = useState(doc.title);

  // Left-swipe quick action reveal state
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; startOffset: number; locked: 'h' | 'v' | null } | null>(null);

  const closeSwipe = () => setOffsetX(0);

  const openActions = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) e.stopPropagation();
    closeSwipe();
    setRenameDraft(doc.title);
    setSheetMode('actions');
    setShowSheet(true);
  };

  const handleRowClick = () => {
    if (offsetX < -10) {
      closeSwipe();
      return;
    }
    if (onOpen) onOpen();
    else openDoc(doc.id, 'edit');
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isGrid) return;
    const t = e.touches[0];
    // Leave left-edge 32px completely free for global edge-swipe-back gesture!
    if (t.clientX <= 32) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, startOffset: offsetX, locked: null };
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const st = touchStartRef.current;
    if (!st || isGrid) return;
    const t = e.touches[0];
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;
    if (!st.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      st.locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    }
    if (st.locked !== 'h') return;
    const next = Math.max(-SWIPE_REVEAL_WIDTH, Math.min(0, st.startOffset + dx));
    setOffsetX(next);
  };

  const handleTouchEnd = () => {
    const st = touchStartRef.current;
    touchStartRef.current = null;
    setDragging(false);
    if (!st || st.locked !== 'h') return;
    setOffsetX((cur) => (cur < -50 ? -SWIPE_REVEAL_WIDTH : 0));
  };

  const commitRename = () => {
    const next = renameDraft.trim();
    if (!next) {
      showToast('标题不能为空');
      return;
    }
    if (next !== doc.title) {
      renameDocWithLinkUpdate(doc.id, next);
    }
    setShowSheet(false);
  };

  const moveDocToFolder = (folderId: string | null, folderName: string) => {
    updateDoc(doc.id, { folderId });
    showToast(`已移动到「${folderName}」`);
    setShowSheet(false);
  };

  const toggleStar = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    updateDoc(doc.id, { starred: !doc.starred });
    showToast(doc.starred ? '已取消收藏' : '已加入收藏');
    closeSwipe();
    setShowSheet(false);
  };

  const trashDoc = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    closeSwipe();
    setShowSheet(false);
    deleteDocToTrash(doc.id);
  };

  return (
    <>
      {isGrid ? (
        <div
          role="button"
          tabIndex={0}
          className="mp-row-card grid-item"
          style={{ position: 'relative' }}
          onClick={handleRowClick}
        >
          <button
            type="button"
            className="mp-row-more-btn grid"
            aria-label="更多操作"
            title="更多操作"
            onClick={openActions}
          >
            <MoreHorizontal size={17} />
          </button>
          <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
            <FileText size={20} />
          </span>
          <div className="mp-row-main" style={{ width: '100%' }}>
            <div className="mp-row-title">{doc.title}</div>
            <div className="mp-row-sub">{subtitle}</div>
          </div>
          {doc.starred && (
            <Star size={14} fill="#f59e0b" color="#f59e0b" style={{ position: 'absolute', left: 13, top: 13 }} />
          )}
        </div>
      ) : (
        <div className="mp-swipe-wrap">
          <div className="mp-swipe-actions" aria-hidden={offsetX === 0}>
            <button
              type="button"
              className="mp-swipe-btn star"
              onClick={toggleStar}
              title={doc.starred ? '取消收藏' : '收藏'}
            >
              <Star size={16} fill={doc.starred ? '#fff' : 'none'} />
              <span>{doc.starred ? '取消' : '收藏'}</span>
            </button>
            <button
              type="button"
              className="mp-swipe-btn trash"
              onClick={trashDoc}
              title="移入回收站"
            >
              <Trash2 size={16} />
              <span>删除</span>
            </button>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="mp-row-card mp-swipe-foreground"
            style={{
              transform: `translateX(${offsetX}px)`,
              transition: dragging ? 'none' : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            onClick={handleRowClick}
          >
            <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
              <FileText size={20} />
            </span>
            <div className="mp-row-main">
              <div className="mp-row-title">{doc.title}</div>
              <div className="mp-row-sub">{subtitle}</div>
            </div>
            {doc.starred && <Star size={14} fill="#f59e0b" color="#f59e0b" style={{ flexShrink: 0 }} />}
            <button
              type="button"
              className="mp-row-more-btn"
              aria-label="更多操作"
              title="更多操作（预览/收藏/重命名/移动/导出/删除）"
              onClick={openActions}
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      )}

      {showSheet &&
        createPortal(
          <div
            className={`mp-sheet-backdrop ${sheetMode === 'rename' ? 'dialog-top' : ''}`}
            onClick={() => setShowSheet(false)}
          >
            <div
              className={`mp-sheet ${sheetMode === 'rename' ? 'dialog-card' : ''}`}
              onClick={(e) => e.stopPropagation()}
            >
              {sheetMode !== 'rename' && <div className="mp-sheet-handle" />}
              <h3 className="mp-sheet-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {sheetMode === 'rename' ? '重命名文档' : sheetMode === 'move' ? '移动到文件夹' : doc.title}
              </h3>

              {sheetMode === 'actions' && (
                <>
                  <button type="button" className="mp-sheet-option" onClick={() => { setShowSheet(false); openDoc(doc.id, 'preview'); }}>
                    <Eye size={18} color="#4f6ef7" /> 预览模式打开
                  </button>
                  <button type="button" className="mp-sheet-option" onClick={() => { setShowSheet(false); openDoc(doc.id, 'edit'); }}>
                    <Edit3 size={18} color="#7c5df7" /> 编辑模式打开
                  </button>
                  <button type="button" className="mp-sheet-option" onClick={toggleStar}>
                    <Star size={18} color="#f59e0b" fill={doc.starred ? '#f59e0b' : 'none'} />
                    {doc.starred ? '取消收藏' : '加入收藏'}
                  </button>
                  <button type="button" className="mp-sheet-option" onClick={() => { setRenameDraft(doc.title); setSheetMode('rename'); }}>
                    <Pencil size={18} color="#0ea5e9" /> 重命名（同步更新双链）
                  </button>
                  <button type="button" className="mp-sheet-option" onClick={() => setSheetMode('move')}>
                    <FolderInput size={18} color="#10b981" /> 移动到文件夹
                  </button>
                  <button type="button" className="mp-sheet-option" onClick={() => { setShowSheet(false); push('export', { docId: doc.id }); }}>
                    <Download size={18} color="#0284c7" /> 导出 / 分享（MD · PDF · DOCX）
                  </button>
                  <button type="button" className="mp-sheet-option" style={{ color: '#ef4444' }} onClick={trashDoc}>
                    <Trash2 size={18} color="#ef4444" /> 移入回收站
                  </button>
                  <button type="button" className="mp-sheet-cancel" onClick={() => setShowSheet(false)}>取消</button>
                </>
              )}

              {sheetMode === 'rename' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); }}
                    placeholder="输入新文档标题"
                    style={{
                      width: '100%',
                      padding: '12px 13px',
                      borderRadius: 12,
                      border: '1px solid var(--mp-border)',
                      background: 'var(--mp-surface)',
                      color: 'var(--mp-text)',
                      fontSize: 15.5,
                    }}
                  />
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="mp-secondary-btn" style={{ flex: 1, justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => setSheetMode('actions')}>
                      <X size={15} /> 返回
                    </button>
                    <button type="button" className="mp-primary-btn" style={{ flex: 1, justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={commitRename}>
                      <Check size={15} /> 保存
                    </button>
                  </div>
                </div>
              )}

              {sheetMode === 'move' && (
                <>
                  <button
                    type="button"
                    className="mp-sheet-option"
                    onClick={() => moveDocToFolder(null, '未分类')}
                  >
                    未分类{doc.folderId === null ? '（当前）' : ''}
                  </button>
                  {state.folders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="mp-sheet-option"
                      onClick={() => moveDocToFolder(f.id, f.name)}
                    >
                      {f.name}{doc.folderId === f.id ? '（当前）' : ''}
                    </button>
                  ))}
                  <button type="button" className="mp-sheet-cancel" onClick={() => setSheetMode('actions')}>返回</button>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
