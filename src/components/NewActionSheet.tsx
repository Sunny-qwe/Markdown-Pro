import React, { useRef, useState } from 'react';
import { FilePlus2, FolderPlus, LayoutGrid, FileUp, Boxes } from 'lucide-react';
import { useApp } from '../store/AppContext';

export const NewActionSheet: React.FC = () => {
  const { showNewSheet, setShowNewSheet, createDoc, openDoc, createFolder, createVault, push, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [promptType, setPromptType] = useState<null | 'folder' | 'vault'>(null);
  const [nameInput, setNameInput] = useState('');

  if (!showNewSheet) return null;

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const title = file.name.replace(/\.(md|markdown|mdown|txt)$/i, '');
      const doc = createDoc({ title, content: text });
      setShowNewSheet(false);
      showToast(`已导入「${doc.title}」`);
      openDoc(doc.id, 'preview');
    } catch {
      showToast('读取文件失败');
    }
    e.target.value = '';
  };

  const handleCreatePrompt = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    if (promptType === 'folder') {
      createFolder(trimmed, 'blue');
    } else if (promptType === 'vault') {
      createVault(trimmed, '新建本地知识库', 'layers', '#6c5ce7');
    }
    setNameInput('');
    setPromptType(null);
    setShowNewSheet(false);
  };

  return (
    <div className="mp-sheet-backdrop" onClick={() => { setPromptType(null); setShowNewSheet(false); }}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.mdown,.txt"
        style={{ display: 'none' }}
        onChange={handleImportFile}
      />
      <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mp-sheet-handle" />
        <h3 className="mp-sheet-title">{promptType === 'folder' ? '新建文件夹' : promptType === 'vault' ? '新建知识库' : '新建文档'}</h3>

        {promptType ? (
          <div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={promptType === 'folder' ? '输入文件夹名称...' : '输入知识库名称...'}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreatePrompt()}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: 12,
                border: '1.5px solid var(--mp-primary)',
                background: 'var(--mp-surface)',
                fontSize: 15,
                marginBottom: 12,
                outline: 'none',
              }}
            />
            <button type="button" className="mp-primary-cta" onClick={handleCreatePrompt}>
              确认创建
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setPromptType(null)}>
              返回
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                const doc = createDoc({
                  title: '新写作笔记',
                  content: '# 新写作笔记\n\n开始记录你的灵感与想法...\n',
                });
                setShowNewSheet(false);
                openDoc(doc.id, 'edit');
              }}
            >
              <span className="mp-row-icon-box" style={{ background: '#e7efff', color: '#3b82f6' }}>
                <FilePlus2 size={20} />
              </span>
              新建 Markdown
            </button>

            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setNameInput('');
                setPromptType('folder');
              }}
            >
              <span className="mp-row-icon-box" style={{ background: '#eaefff', color: '#4f6ef7' }}>
                <FolderPlus size={20} />
              </span>
              新建文件夹
            </button>

            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowNewSheet(false);
                push('templates');
              }}
            >
              <span className="mp-row-icon-box" style={{ background: '#f1eaff', color: '#7c5df7' }}>
                <LayoutGrid size={20} />
              </span>
              从模板创建
            </button>

            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowNewSheet(false);
                push('import-center');
              }}
            >
              <span className="mp-row-icon-box" style={{ background: '#e5f9ef', color: '#10b981' }}>
                <FileUp size={20} />
              </span>
              导入文件 / ZIP 批量导入
            </button>

            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setNameInput('');
                setPromptType('vault');
              }}
            >
              <span className="mp-row-icon-box" style={{ background: '#e6f5ff', color: '#0284c7' }}>
                <Boxes size={20} />
              </span>
              新建知识库
            </button>

            <button type="button" className="mp-sheet-cancel" onClick={() => setShowNewSheet(false)}>
              取消
            </button>
          </>
        )}
      </div>
    </div>
  );
};
