import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  Undo2,
  Redo2,
  Eye,
  MoreHorizontal,
  Share,
  Bold,
  Italic,
  Quote,
  Link2,
  Image as ImageIcon,
  List,
  Code2,
  CheckSquare,
  Table2,
  Sigma,
  GitBranch,
  Star,
  Download,
  Trash2,
  Columns2,
  BookOpen,
  ListTree,
  Search,
  Palette,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { MarkdownPreview } from '../components/MarkdownPreview';
import {
  extractOutline,
  highlightEditorMarkdown,
  toggleTaskCheckboxInMarkdown,
} from '../engine/markdownEngine';
import { estimateReadingMinutes } from '../utils/format';

export const EditorScreen: React.FC = () => {
  const {
    state,
    activeDocId,
    editorMode,
    setEditorMode,
    activeTheme,
    pop,
    updateDoc,
    deleteDocToTrash,
    openDoc,
    push,
    showToast,
  } = useApp();

  const doc = state.docs.find((d) => d.id === activeDocId) || state.docs[0];
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showTitleSheet, setShowTitleSheet] = useState(false);
  const [showOutline, setShowOutline] = useState(false);
  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');

  const content = doc?.content || '';
  const lineCount = useMemo(() => content.split('\n').length, [content]);
  const outline = useMemo(() => extractOutline(content), [content]);
  const readingMinutes = useMemo(
    () => estimateReadingMinutes(content, state.settings.readingWpm),
    [content, state.settings.readingWpm]
  );

  const highlightedHtml = useMemo(() => highlightEditorMarkdown(content) + '\n', [content]);

  const applyContentChange = (next: string, pushUndo = true) => {
    if (!doc) return;
    if (pushUndo) {
      setHistory((h) => [...h.slice(-30), doc.content]);
      setFuture([]);
    }
    updateDoc(doc.id, { content: next });
  };

  const handleUndo = () => {
    if (!doc || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [doc.content, ...f.slice(0, 30)]);
    updateDoc(doc.id, { content: prev });
  };

  const handleRedo = () => {
    if (!doc || future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, doc.content]);
    updateDoc(doc.id, { content: next });
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el || !doc) {
      applyContentChange(content + `\n${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    applyContentChange(next);
    window.setTimeout(() => {
      el.focus();
      const pos = start + before.length + selected.length;
      el.setSelectionRange(pos, pos);
    }, 10);
  };

  const handleToggleTask = (idx: number) => {
    const next = toggleTaskCheckboxInMarkdown(content, idx);
    applyContentChange(next);
  };

  const handleWikiLink = (target: string) => {
    const match = state.docs.find(
      (d) => !d.deletedAt && d.title.toLowerCase() === target.toLowerCase()
    );
    if (match) {
      openDoc(match.id, editorMode === 'edit' ? 'preview' : editorMode);
      showToast(`已跳转至「${match.title}」`);
    } else {
      showToast(`未找到关联文档「${target}」`);
    }
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const count = content.split(findQuery).length - 1;
    if (count === 0) {
      showToast('未找到匹配内容');
      return;
    }
    applyContentChange(content.split(findQuery).join(replaceQuery));
    showToast(`已替换 ${count} 处`);
  };

  if (!doc) return null;

  const isPreview = editorMode === 'preview';
  const isRead = editorMode === 'read';
  const isSplit = editorMode === 'split';
  const showCode = editorMode === 'edit' || isSplit;
  const showPreview = isPreview || isRead || isSplit;

  const fontFamily =
    state.settings.editorFont === 'SF Mono' || state.settings.editorFont === 'JetBrains Mono'
      ? 'var(--mp-font-mono)'
      : state.settings.editorFont === 'Georgia'
        ? 'Georgia, "Songti SC", serif'
        : 'var(--mp-font-sans)';

  return (
    <div className="mp-app-viewport">
      {/* Top Editor Nav Bar */}
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop} title="返回">
            <ChevronLeft size={22} />
          </button>
        </div>

        <button
          type="button"
          className="mp-nav-title-btn"
          onClick={() => setShowTitleSheet(true)}
          title="文档信息与操作"
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{doc.title}</span>
          <ChevronDown size={14} />
        </button>

        <div className="mp-nav-side right">
          {!isPreview && !isRead ? (
            <>
              <button
                type="button"
                className="mp-icon-btn"
                onClick={handleUndo}
                disabled={history.length === 0}
                style={{ opacity: history.length === 0 ? 0.35 : 1 }}
                title="撤销"
              >
                <Undo2 size={17} />
              </button>
              <button
                type="button"
                className="mp-icon-btn"
                onClick={handleRedo}
                disabled={future.length === 0}
                style={{ opacity: future.length === 0 ? 0.35 : 1 }}
                title="重做"
              >
                <Redo2 size={17} />
              </button>
              <button
                type="button"
                className="mp-icon-btn"
                onClick={() => setEditorMode('preview')}
                title="实时预览"
              >
                <Eye size={17} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="mp-icon-btn"
              onClick={() => push('export', { docId: doc.id })}
              title="导出与分享"
            >
              <Share size={17} />
            </button>
          )}
          <button
            type="button"
            className="mp-icon-btn"
            onClick={() => setShowMoreSheet(true)}
            title="更多操作"
          >
            <MoreHorizontal size={19} />
          </button>
        </div>
      </div>

      {/* Mode Switcher: 编辑 / 预览 */}
      {!isRead && (
        <div style={{ padding: '8px 16px 4px', background: 'var(--mp-surface)', flexShrink: 0 }}>
          <div className="mp-segmented" style={{ marginBottom: 4 }}>
            <button
              type="button"
              className={`mp-seg-btn ${editorMode === 'edit' ? 'active-blue' : ''}`}
              onClick={() => setEditorMode('edit')}
            >
              编辑
            </button>
            <button
              type="button"
              className={`mp-seg-btn ${editorMode === 'preview' ? 'active-blue' : ''}`}
              onClick={() => setEditorMode('preview')}
            >
              预览
            </button>
          </div>
        </div>
      )}

      {/* Optional Find & Replace Bar */}
      {showFindBar && (
        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '7px 12px',
            background: 'var(--mp-bg)',
            borderBottom: '1px solid var(--mp-border)',
            flexShrink: 0,
          }}
        >
          <input
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="查找..."
            style={{
              flex: 1,
              minWidth: 0,
              padding: '5px 8px',
              borderRadius: 7,
              border: '1px solid var(--mp-border-strong)',
              background: 'var(--mp-surface)',
              fontSize: 12,
            }}
          />
          <input
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="替换为..."
            style={{
              flex: 1,
              minWidth: 0,
              padding: '5px 8px',
              borderRadius: 7,
              border: '1px solid var(--mp-border-strong)',
              background: 'var(--mp-surface)',
              fontSize: 12,
            }}
          />
          <button type="button" className="mp-secondary-btn" style={{ padding: '4px 9px', fontSize: 12 }} onClick={handleReplaceAll}>
            替换
          </button>
          <button type="button" className="mp-icon-btn" style={{ width: 26, height: 26 }} onClick={() => setShowFindBar(false)}>
            ×
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className={isSplit ? 'mp-editor-split' : 'mp-editor-wrap'}>
        {showCode && (
          <div className="mp-editor-code-area" style={{ borderBottom: isSplit ? '2px solid var(--mp-border-strong)' : undefined }}>
            <div
              className="mp-line-numbers"
              style={{ fontSize: `${state.settings.fontSize - 2}px`, lineHeight: state.settings.lineHeight }}
            >
              {Array.from({ length: Math.max(lineCount, 10) }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <div className="mp-editor-input-stack">
              {state.settings.syntaxHighlight && (
                <pre
                  className="mp-editor-highlight"
                  style={{
                    fontFamily,
                    fontSize: `${state.settings.fontSize}px`,
                    lineHeight: state.settings.lineHeight,
                  }}
                  dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                />
              )}
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => applyContentChange(e.target.value)}
                spellCheck={false}
                className={`mp-editor-textarea ${!state.settings.syntaxHighlight ? 'plain' : ''}`}
                style={{
                  fontFamily,
                  fontSize: `${state.settings.fontSize}px`,
                  lineHeight: state.settings.lineHeight,
                }}
              />
            </div>
          </div>
        )}

        {showPreview && (
          <div className="mp-preview-scroll" style={{ padding: 0 }}>
            <MarkdownPreview
              content={content}
              theme={activeTheme}
              onToggleTask={handleToggleTask}
              onOpenWikiLink={handleWikiLink}
            />
          </div>
        )}
      </div>

      {/* Quick Format Toolbar (Edit / Split) */}
      {showCode && (
        <>
          <div className="mp-format-bar">
            <button type="button" className="mp-fmt-btn" title="标题" onClick={() => insertSnippet('## ', '', '小标题')}>
              H
            </button>
            <button type="button" className="mp-fmt-btn" title="粗体" onClick={() => insertSnippet('**', '**', '粗体文字')}>
              <Bold size={15} strokeWidth={2.6} />
            </button>
            <button type="button" className="mp-fmt-btn" title="斜体" onClick={() => insertSnippet('*', '*', '斜体文字')}>
              <Italic size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="引用" onClick={() => insertSnippet('> ', '', '引用内容')}>
              <Quote size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="链接" onClick={() => insertSnippet('[', '](https://)', '链接文字')}>
              <Link2 size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="图片" onClick={() => insertSnippet('![配图](./images/alpine-lake.jpg)', '')}>
              <ImageIcon size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="列表" onClick={() => insertSnippet('- ', '', '列表项')}>
              <List size={16} />
            </button>
            <button type="button" className="mp-fmt-btn" title="代码" onClick={() => insertSnippet('`', '`', 'code')}>
              <Code2 size={15} />
            </button>
            <div className="mp-fmt-sep" />
            <button type="button" className="mp-fmt-btn" title="任务列表" onClick={() => insertSnippet('- [ ] ', '', '待办事项')}>
              <CheckSquare size={15} />
            </button>
            <button
              type="button"
              className="mp-fmt-btn"
              title="表格"
              onClick={() => insertSnippet('\n| 列1 | 列2 |\n| :--- | :---: |\n| 内容 | ✅ |\n')}
            >
              <Table2 size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="数学公式" onClick={() => insertSnippet('$$\n', '\n$$', 'E = mc^2')}>
              <Sigma size={15} />
            </button>
            <button
              type="button"
              className="mp-fmt-btn"
              title="Mermaid 图表"
              onClick={() => insertSnippet('\n```mermaid\nflowchart LR\n  A[开始] --> B[结束]\n```\n')}
            >
              <GitBranch size={15} />
            </button>
            <button type="button" className="mp-fmt-btn" title="双向链接" onClick={() => insertSnippet('[[', ']]', '主题使用指南')}>
              [[ ]]
            </button>
          </div>

          <div className="mp-editor-meta-bar">
            <span>{state.settings.autoSave ? '● 已自动保存' : '本地草稿'}</span>
            <span>
              {doc.wordCount} 字 · {lineCount} 行 · 约 {readingMinutes} 分钟阅读
            </span>
          </div>

          {/* Subtle prototype keyboard bar matching Screen 2 */}
          {state.settings.showKeyboardHint && !isSplit && (
            <div className="mp-sim-keyboard" aria-hidden="true">
              <div className="mp-kb-row">
                {'qwertyuiop'.split('').map((k) => (
                  <div key={k} className="mp-kb-key">{k}</div>
                ))}
              </div>
              <div className="mp-kb-row" style={{ padding: '0 14px' }}>
                {'asdfghjkl'.split('').map((k) => (
                  <div key={k} className="mp-kb-key">{k}</div>
                ))}
              </div>
              <div className="mp-kb-row">
                <div className="mp-kb-key special">⇧</div>
                {'zxcvbnm'.split('').map((k) => (
                  <div key={k} className="mp-kb-key">{k}</div>
                ))}
                <div className="mp-kb-key special">⌫</div>
              </div>
              <div className="mp-kb-row" style={{ marginBottom: 0 }}>
                <div className="mp-kb-key special" style={{ maxWidth: 48 }}>123</div>
                <div className="mp-kb-key space">空格</div>
                <div className="mp-kb-key enter">换行</div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Read mode bottom bar */}
      {isRead && (
        <div className="mp-editor-meta-bar" style={{ padding: '10px 16px' }}>
          <span>沉浸阅读模式 · 主题：{activeTheme.displayName}</span>
          <button type="button" className="mp-link-btn" style={{ color: 'var(--mp-primary)' }} onClick={() => setEditorMode('preview')}>
            退出阅读
          </button>
        </div>
      )}

      {/* Title Dropdown Sheet */}
      {showTitleSheet && (
        <div className="mp-sheet-backdrop" onClick={() => setShowTitleSheet(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">文档信息</h3>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--mp-text-secondary)', marginBottom: 6 }}>
              重命名标题
            </label>
            <input
              value={doc.title}
              onChange={(e) => updateDoc(doc.id, { title: e.target.value })}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 11,
                border: '1px solid var(--mp-border-strong)',
                background: 'var(--mp-surface)',
                fontSize: 15,
                fontWeight: 600,
                marginBottom: 12,
              }}
            />
            <div className="mp-setting-group">
              <div className="mp-setting-row">
                <span className="mp-setting-row-label">字数统计</span>
                <span>{doc.wordCount} 字</span>
              </div>
              <div className="mp-setting-row">
                <span className="mp-setting-row-label">行数 / 预计阅读</span>
                <span>{lineCount} 行 · {readingMinutes} 分钟</span>
              </div>
              <div className="mp-setting-row">
                <span className="mp-setting-row-label">当前主题</span>
                <span className="mp-badge blue">{activeTheme.displayName}</span>
              </div>
            </div>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowTitleSheet(false)}>
              完成
            </button>
          </div>
        </div>
      )}

      {/* More Actions Sheet */}
      {showMoreSheet && (
        <div className="mp-sheet-backdrop" onClick={() => setShowMoreSheet(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">编辑器操作</h3>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setEditorMode(isSplit ? 'edit' : 'split');
                setShowMoreSheet(false);
              }}
            >
              <Columns2 size={18} color="#5b7cfa" /> {isSplit ? '退出双栏模式' : '双栏编辑模式'}
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setEditorMode('read');
                setShowMoreSheet(false);
              }}
            >
              <BookOpen size={18} color="#7c5df7" /> 沉浸阅读模式
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowOutline(true);
                setShowMoreSheet(false);
              }}
            >
              <ListTree size={18} color="#10b981" /> 文档大纲 ({outline.length})
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowFindBar(true);
                setShowMoreSheet(false);
              }}
            >
              <Search size={18} color="#f59e0b" /> 查找与替换
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                updateDoc(doc.id, { starred: !doc.starred });
                showToast(doc.starred ? '已取消收藏' : '已加入收藏');
                setShowMoreSheet(false);
              }}
            >
              <Star size={18} color="#f59e0b" fill={doc.starred ? '#f59e0b' : 'none'} />
              {doc.starred ? '取消收藏' : '收藏文档'}
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowMoreSheet(false);
                push('theme-center');
              }}
            >
              <Palette size={18} color="#7c5df7" /> 切换主题 ({activeTheme.displayName})
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              onClick={() => {
                setShowMoreSheet(false);
                push('export', { docId: doc.id });
              }}
            >
              <Download size={18} color="#0284c7" /> 导出 PDF / HTML / MD
            </button>
            <button
              type="button"
              className="mp-sheet-option"
              style={{ color: '#ef4444' }}
              onClick={() => {
                setShowMoreSheet(false);
                deleteDocToTrash(doc.id);
                pop();
              }}
            >
              <Trash2 size={18} color="#ef4444" /> 移入回收站
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowMoreSheet(false)}>
              取消
            </button>
          </div>
        </div>
      )}

      {/* Outline Drawer */}
      {showOutline && (
        <div className="mp-sheet-backdrop" onClick={() => setShowOutline(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">自动目录</h3>
            {outline.length === 0 ? (
              <div className="mp-empty">暂无标题，使用 # 添加标题</div>
            ) : (
              outline.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  className="mp-sheet-option"
                  style={{ paddingLeft: 14 + (h.level - 1) * 14, fontSize: h.level === 1 ? 15 : 13.5 }}
                  onClick={() => {
                    setShowOutline(false);
                    showToast(`定位到第 ${h.line} 行：${h.text}`);
                  }}
                >
                  <span style={{ color: 'var(--mp-primary)', fontSize: 11 }}>H{h.level}</span>
                  <span>{h.text}</span>
                </button>
              ))
            )}
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowOutline(false)}>
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
