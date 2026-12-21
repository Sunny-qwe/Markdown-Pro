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
  Strikethrough,
  Quote,
  Link2,
  Image as ImageIcon,
  List,
  ListOrdered,
  Code2,
  FileCode2,
  CheckSquare,
  Table2,
  Sigma,
  GitBranch,
  Star,
  Download,
  Trash2,
  Columns2,
  Rows2,
  BookOpen,
  ListTree,
  Search,
  Palette,
  Command,
  History,
  Bookmark,
  Volume2,
  VolumeX,
  MessageSquarePlus,
  X,
  ChevronUp,
  Save,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { CommandPaletteModal } from '../components/CommandPaletteModal';
import { AIWritingSheet } from '../components/AIWritingSheet';
import {
  extractOutline,
  highlightEditorMarkdown,
  toggleTaskCheckboxInMarkdown,
} from '../engine/markdownEngine';
import {
  formatMarkdownTables,
  parseFrontMatter,
  serializeFrontMatter,
} from '../engine/diffEngine';
import {
  computeBacklinks,
  computeRelatedDocs,
  resolveWikiTarget,
} from '../engine/pkmEngine';
import { htmlToMarkdown } from '../engine/importEngine';
import { estimateReadingMinutes } from '../utils/format';

type VimMode = 'NORMAL' | 'INSERT' | 'VISUAL';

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
    createVersionSnapshot,
    addAnnotation,
    deleteAnnotation,
    closeTab,
    closeOtherTabs,
    closeAllTabs,
    reorderTabs,
    markDocSaved,
    updateSettings,
    renameDocWithLinkUpdate,
    createDoc,
  } = useApp();

  const doc = state.docs.find((d) => d.id === activeDocId) || state.docs[0];
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const codeScrollRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef(false);
  const composingRef = useRef(false);
  const dragTabIdxRef = useRef<number | null>(null);
  const vimPendingRef = useRef<string>('');
  const vimRegisterRef = useRef<string>('');

  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showTitleSheet, setShowTitleSheet] = useState(false);
  const [showOutline, setShowOutline] = useState(false);
  const [outlineQuery, setOutlineQuery] = useState('');
  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [matchCursor, setMatchCursor] = useState(0);
  const [showPalette, setShowPalette] = useState(false);
  const [showFrontMatter, setShowFrontMatter] = useState(false);
  const [fmDraft, setFmDraft] = useState({ title: '', tags: '', status: '', created: '' });
  const [speaking, setSpeaking] = useState(false);
  const [showAnnSheet, setShowAnnSheet] = useState(false);
  const [annAnchor, setAnnAnchor] = useState('');
  const [annNote, setAnnNote] = useState('');
  const [activeLine, setActiveLine] = useState(0);
  const [tabMenuId, setTabMenuId] = useState<string | null>(null);
  const [vimMode, setVimMode] = useState<VimMode>('INSERT');
  const [showBacklinksSheet, setShowBacklinksSheet] = useState(false);
  const [showWikiPicker, setShowWikiPicker] = useState(false);
  const [wikiQuery, setWikiQuery] = useState('');
  const [missingWikiTarget, setMissingWikiTarget] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showAIWriting, setShowAIWriting] = useState(false);
  const [aiSelectedText, setAiSelectedText] = useState('');
  const [aiSelectionRange, setAiSelectionRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });

  const backlinks = useMemo(() => (doc ? computeBacklinks(doc, state.docs) : []), [doc, state.docs]);
  const relatedRecs = useMemo(
    () => (doc && state.settings.enableRecommendations ? computeRelatedDocs(doc, state.docs) : []),
    [doc, state.docs, state.settings.enableRecommendations]
  );

  const content = doc?.content || '';
  const lineCount = useMemo(() => content.split('\n').length, [content]);
  const outline = useMemo(() => extractOutline(content), [content]);
  const readingMinutes = useMemo(
    () => estimateReadingMinutes(content, state.settings.readingWpm),
    [content, state.settings.readingWpm]
  );
  const highlightedHtml = useMemo(() => highlightEditorMarkdown(content) + '\n', [content]);
  const docAnnotations = state.annotations.filter((a) => a.docId === doc?.id);

  // Build regex for Pro Find & Replace
  const findResult = useMemo(() => {
    if (!findQuery) return { matches: [] as Array<{ start: number; end: number }>, error: '' };
    try {
      const escaped = useRegex ? findQuery : findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = wholeWord ? `\\b${escaped}\\b` : escaped;
      const flags = caseSensitive ? 'g' : 'gi';
      const re = new RegExp(pattern, flags);
      const matches: Array<{ start: number; end: number }> = [];
      let m: RegExpExecArray | null;
      while ((m = re.exec(content)) !== null) {
        matches.push({ start: m.index, end: m.index + m[0].length });
        if (m[0].length === 0) re.lastIndex++;
        if (matches.length >= 500) break;
      }
      return { matches, error: '' };
    } catch (err) {
      return { matches: [], error: err instanceof Error ? err.message : '正则表达式语法错误' };
    }
  }, [content, findQuery, caseSensitive, wholeWord, useRegex]);

  const applyContentChange = (next: string, pushUndo = true) => {
    if (!doc) return;
    if (pushUndo && next !== doc.content) {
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

  const updateActiveLineFromCursor = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart || 0;
    const lineIdx = content.slice(0, pos).split('\n').length - 1;
    setActiveLine(lineIdx);
  };

  const jumpToLine = (lineNumber: number) => {
    const el = textareaRef.current;
    const lines = content.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(lines.length, Math.max(0, lineNumber - 1)); i++) {
      offset += lines[i].length + 1;
    }
    setActiveLine(Math.max(0, lineNumber - 1));
    if (el) {
      el.focus();
      el.setSelectionRange(offset, offset);
      const linePx = state.settings.fontSize * state.settings.lineHeight;
      if (codeScrollRef.current) {
        codeScrollRef.current.scrollTop = Math.max(0, (lineNumber - 3) * linePx);
      }
    }
  };

  const jumpToMatch = (idx: number) => {
    if (!findResult.matches.length) return;
    const safeIdx = ((idx % findResult.matches.length) + findResult.matches.length) % findResult.matches.length;
    setMatchCursor(safeIdx);
    const m = findResult.matches[safeIdx];
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(m.start, m.end);
      const lineNum = content.slice(0, m.start).split('\n').length;
      const linePx = state.settings.fontSize * state.settings.lineHeight;
      if (codeScrollRef.current) codeScrollRef.current.scrollTop = Math.max(0, (lineNum - 3) * linePx);
    }
  };

  const handleReplaceSingle = () => {
    if (!findResult.matches.length) return;
    const safeIdx = matchCursor % findResult.matches.length;
    const m = findResult.matches[safeIdx];
    const next = content.slice(0, m.start) + replaceQuery + content.slice(m.end);
    applyContentChange(next);
    showToast('已替换 1 处');
  };

  const handleReplaceAll = () => {
    if (findResult.error || findResult.matches.length === 0) {
      showToast(findResult.error || '未找到匹配内容');
      return;
    }
    const escaped = useRegex ? findQuery : findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = wholeWord ? `\\b${escaped}\\b` : escaped;
    const flags = caseSensitive ? 'g' : 'gi';
    const re = new RegExp(pattern, flags);
    applyContentChange(content.replace(re, replaceQuery));
    showToast(`已替换全部 ${findResult.matches.length} 处`);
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
      updateActiveLineFromCursor();
    }, 10);
  };

  const handleToggleTask = (idx: number) => {
    applyContentChange(toggleTaskCheckboxInMarkdown(content, idx));
  };

  const handleWikiLink = (rawTarget: string) => {
    const [targetName, headingName] = rawTarget.split('#');
    const cleanTarget = (targetName || '').trim();
    const hits = resolveWikiTarget(state.docs, cleanTarget);
    if (hits.length === 1) {
      openDoc(hits[0].id, editorMode === 'edit' ? 'preview' : editorMode);
      showToast(headingName ? `已跳转至「${hits[0].title} # ${headingName}」` : `已跳转至「${hits[0].title}」`);
    } else if (hits.length > 1) {
      showToast(`发现 ${hits.length} 篇同名文档，请通过搜索消歧`);
      push('search', { q: cleanTarget });
    } else {
      setMissingWikiTarget(cleanTarget);
    }
  };

  const openFrontMatterEditor = () => {
    if (!doc) return;
    const parsed = parseFrontMatter(doc.content);
    setFmDraft({
      title: parsed.known.title || doc.title,
      tags: (parsed.known.tags || doc.tags).join(', '),
      status: parsed.known.status || '',
      created: parsed.known.created || new Date(doc.createdAt).toISOString().slice(0, 10),
    });
    setShowFrontMatter(true);
  };

  const saveFrontMatter = () => {
    if (!doc) return;
    const parsed = parseFrontMatter(doc.content);
    const next = serializeFrontMatter({
      hasFrontMatter: true,
      known: {
        title: fmDraft.title.trim() || undefined,
        tags: fmDraft.tags.split(',').map((s) => s.trim()).filter(Boolean),
        status: fmDraft.status.trim() || undefined,
        created: fmDraft.created.trim() || undefined,
      },
      extraLines: parsed.extraLines,
      body: parsed.body,
    });
    applyContentChange(next);
    setShowFrontMatter(false);
    showToast('已更新 Front Matter（未知字段已保留）');
  };

  const toggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('当前环境不支持系统朗读');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const cleanText = content.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`~\[\]()]/g, ' ');
    const utter = new SpeechSynthesisUtterance(cleanText.slice(0, 3000));
    utter.lang = 'zh-CN';
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
    showToast('开始系统朗读');
  };

  const expandQuickPhrases = (text: string): string => {
    const nowDate = new Date();
    const dateStr = nowDate.toISOString().slice(0, 10);
    const timeStr = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;
    let out = text;
    for (const p of state.quickPhrases) {
      if (!p.enabled || !p.trigger) continue;
      if (out.includes(p.trigger)) {
        const exp = p.expansion
          .replace(/\{\{date\}\}/g, dateStr)
          .replace(/\{\{time\}\}/g, timeStr)
          .replace(/\{\{datetime\}\}/g, `${dateStr} ${timeStr}`);
        out = out.split(p.trigger).join(exp);
      }
    }
    return out;
  };

  // Bidirectional Scroll Sync
  const handleCodeScroll = () => {
    if (!state.settings.scrollSync || isSyncingRef.current) return;
    const src = codeScrollRef.current;
    const dst = previewScrollRef.current;
    if (!src || !dst) return;
    const ratio = src.scrollTop / Math.max(1, src.scrollHeight - src.clientHeight);
    isSyncingRef.current = true;
    dst.scrollTop = ratio * Math.max(0, dst.scrollHeight - dst.clientHeight);
    window.requestAnimationFrame(() => { isSyncingRef.current = false; });
  };

  const handlePreviewScroll = () => {
    if (!state.settings.scrollSync || isSyncingRef.current) return;
    const src = previewScrollRef.current;
    const dst = codeScrollRef.current;
    if (!src || !dst) return;
    const ratio = src.scrollTop / Math.max(1, src.scrollHeight - src.clientHeight);
    isSyncingRef.current = true;
    dst.scrollTop = ratio * Math.max(0, dst.scrollHeight - dst.clientHeight);
    window.requestAnimationFrame(() => { isSyncingRef.current = false; });
  };

  // Resizable Split Divider drag
  const handleDividerPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const isHoriz = editorMode === 'split-h';
    const rect = container.getBoundingClientRect();

    const onMove = (ev: PointerEvent) => {
      const rawRatio = isHoriz
        ? (ev.clientX - rect.left) / Math.max(1, rect.width)
        : (ev.clientY - rect.top) / Math.max(1, rect.height);
      const clamped = Math.max(0.25, Math.min(0.75, rawRatio));
      updateSettings({ splitRatio: Number(clamped.toFixed(2)) });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Vim Mode Key Handler (completely bypassed during Chinese IME composing!)
  const handleVimNormalKey = (e: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!state.settings.vimMode || composingRef.current) return false;
    if (e.key === 'Escape') {
      e.preventDefault();
      setVimMode('NORMAL');
      vimPendingRef.current = '';
      return true;
    }
    if (vimMode === 'INSERT') return false;

    const el = textareaRef.current;
    if (!el) return false;
    const pos = el.selectionStart || 0;
    const lines = content.split('\n');

    const getLineInfo = (idx: number) => {
      const before = content.slice(0, idx);
      const row = before.split('\n').length - 1;
      const lineStart = before.lastIndexOf('\n') + 1;
      const col = idx - lineStart;
      return { row, lineStart, col };
    };

    const moveTo = (nextPos: number) => {
      const clamped = Math.max(0, Math.min(content.length, nextPos));
      el.setSelectionRange(clamped, vimMode === 'VISUAL' ? Math.max(clamped, el.selectionEnd) : clamped);
      updateActiveLineFromCursor();
    };

    if (e.key === 'i') { e.preventDefault(); setVimMode('INSERT'); return true; }
    if (e.key === 'a') { e.preventDefault(); setVimMode('INSERT'); el.setSelectionRange(pos + 1, pos + 1); return true; }
    if (e.key === 'v') { e.preventDefault(); setVimMode(vimMode === 'VISUAL' ? 'NORMAL' : 'VISUAL'); return true; }
    if (e.key === 'u') { e.preventDefault(); handleUndo(); return true; }
    if (e.key === 'h') { e.preventDefault(); moveTo(pos - 1); return true; }
    if (e.key === 'l') { e.preventDefault(); moveTo(pos + 1); return true; }
    if (e.key === 'w') {
      e.preventDefault();
      const rest = content.slice(pos + 1);
      const jump = rest.search(/\S/);
      moveTo(jump >= 0 ? pos + 1 + jump : content.length);
      return true;
    }
    if (e.key === 'b') {
      e.preventDefault();
      const before = content.slice(0, Math.max(0, pos - 1));
      const sp = Math.max(before.lastIndexOf(' '), before.lastIndexOf('\n'));
      moveTo(sp >= 0 ? sp + 1 : 0);
      return true;
    }
    if (e.key === 'j' || e.key === 'k') {
      e.preventDefault();
      const { row, col } = getLineInfo(pos);
      const targetRow = e.key === 'j' ? Math.min(lines.length - 1, row + 1) : Math.max(0, row - 1);
      let off = 0;
      for (let r = 0; r < targetRow; r++) off += lines[r].length + 1;
      moveTo(off + Math.min(col, lines[targetRow].length));
      return true;
    }
    if (e.key === 'd') {
      e.preventDefault();
      if (vimPendingRef.current === 'd') {
        const { row } = getLineInfo(pos);
        vimRegisterRef.current = lines[row] + '\n';
        lines.splice(row, 1);
        applyContentChange(lines.join('\n'));
        vimPendingRef.current = '';
        showToast('Vim: 已删除当前行 (dd)');
      } else {
        vimPendingRef.current = 'd';
      }
      return true;
    }
    if (e.key === 'y') {
      e.preventDefault();
      if (vimPendingRef.current === 'y') {
        const { row } = getLineInfo(pos);
        vimRegisterRef.current = lines[row] + '\n';
        navigator.clipboard?.writeText(lines[row]).catch(() => {});
        vimPendingRef.current = '';
        showToast('Vim: 已复制当前行 (yy)');
      } else {
        vimPendingRef.current = 'y';
      }
      return true;
    }
    if (e.key === 'p') {
      e.preventDefault();
      if (vimRegisterRef.current) {
        const { row } = getLineInfo(pos);
        lines.splice(row + 1, 0, vimRegisterRef.current.replace(/\n$/, ''));
        applyContentChange(lines.join('\n'));
        showToast('Vim: 已粘贴 (p)');
      }
      return true;
    }
    vimPendingRef.current = '';
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      return true;
    }
    return false;
  };

  // Customizable Quick Toolbar Renderer
  const toolbarDefs: Record<string, { label: React.ReactNode; title: string; run: () => void }> = {
    H1: { label: 'H1', title: '一级标题', run: () => insertSnippet('# ', '', '标题') },
    H2: { label: 'H2', title: '二级标题', run: () => insertSnippet('## ', '', '小标题') },
    H3: { label: 'H3', title: '三级标题', run: () => insertSnippet('### ', '', '子标题') },
    B: { label: <Bold size={15} strokeWidth={2.6} />, title: '粗体', run: () => insertSnippet('**', '**', '粗体文字') },
    I: { label: <Italic size={15} />, title: '斜体', run: () => insertSnippet('*', '*', '斜体文字') },
    S: { label: <Strikethrough size={15} />, title: '删除线', run: () => insertSnippet('~~', '~~', '删除文字') },
    quote: { label: <Quote size={15} />, title: '引用', run: () => insertSnippet('> ', '', '引用内容') },
    code: { label: <Code2 size={15} />, title: '行内代码', run: () => insertSnippet('`', '`', 'code') },
    codeblock: { label: <FileCode2 size={15} />, title: '代码块', run: () => insertSnippet('\n```swift\n', '\n```\n', '// code') },
    link: { label: <Link2 size={15} />, title: '链接', run: () => insertSnippet('[', '](https://)', '链接文字') },
    image: { label: <ImageIcon size={15} />, title: '图片', run: () => insertSnippet('![配图](./images/alpine-lake.jpg)', '') },
    ul: { label: <List size={16} />, title: '无序列表', run: () => insertSnippet('- ', '', '列表项') },
    ol: { label: <ListOrdered size={16} />, title: '有序列表', run: () => insertSnippet('1. ', '', '列表项') },
    task: { label: <CheckSquare size={15} />, title: '任务列表', run: () => insertSnippet('- [ ] ', '', '待办事项') },
    table: { label: <Table2 size={15} />, title: '表格', run: () => insertSnippet('\n| 列1 | 列2 |\n| :--- | :---: |\n| 内容 | ✅ |\n') },
    math: { label: <Sigma size={15} />, title: '数学公式', run: () => insertSnippet('$$\n', '\n$$', 'E = mc^2') },
    mermaid: { label: <GitBranch size={15} />, title: 'Mermaid', run: () => insertSnippet('\n```mermaid\nflowchart LR\n  A[开始] --> B[结束]\n```\n') },
    wiki: { label: '[[ ]]', title: '双向链接', run: () => insertSnippet('[[', ']]', '主题使用指南') },
  };

  if (!doc) return null;

  const isPreview = editorMode === 'preview';
  const isRead = editorMode === 'read';
  const isSplitH = editorMode === 'split-h';
  const isSplitV = editorMode === 'split' || editorMode === 'split-v';
  const isAnySplit = isSplitH || isSplitV;
  const showCode = editorMode === 'edit' || isAnySplit;
  const showPreview = isPreview || isRead || isAnySplit;

  const fontFamily =
    state.settings.editorFont === 'SF Mono' || state.settings.editorFont === 'JetBrains Mono'
      ? 'var(--mp-font-mono)'
      : state.settings.editorFont === 'Georgia'
        ? 'Georgia, "Songti SC", serif'
        : 'var(--mp-font-sans)';

  const openTabDocs = state.openTabs
    .map((id) => state.docs.find((d) => d.id === id && !d.deletedAt))
    .filter((d): d is NonNullable<typeof d> => !!d);

  const visibleToolbarKeys = state.settings.toolbarOrder.filter(
    (k) => toolbarDefs[k] && !state.settings.hiddenToolbarItems.includes(k)
  );

  const filteredOutline = outline.filter(
    (h) => !outlineQuery.trim() || h.text.toLowerCase().includes(outlineQuery.trim().toLowerCase())
  );

  const lineHeightPx = state.settings.fontSize * state.settings.lineHeight;
  const splitPct = `${Math.round(state.settings.splitRatio * 100)}%`;

  const editorPane = (
    <div
      ref={codeScrollRef}
      onScroll={handleCodeScroll}
      className="mp-editor-code-area"
    >
      {state.settings.lineNumbers && (
        <div
          className="mp-line-numbers"
          style={{ fontSize: `${state.settings.fontSize - 2}px`, lineHeight: state.settings.lineHeight }}
        >
          {Array.from({ length: Math.max(lineCount, 12) }, (_, i) => (
            <div
              key={i}
              style={{
                color: state.settings.highlightActiveLine && i === activeLine ? 'var(--mp-primary)' : undefined,
                fontWeight: state.settings.highlightActiveLine && i === activeLine ? 700 : 400,
              }}
            >
              {i + 1}
            </div>
          ))}
        </div>
      )}
      <div className="mp-editor-input-stack">
        {state.settings.highlightActiveLine && (
          <div
            className="mp-active-line-band"
            style={{
              top: 12 + activeLine * lineHeightPx,
              height: lineHeightPx,
            }}
          />
        )}
        {state.settings.syntaxHighlight && (
          <pre
            className="mp-editor-highlight"
            style={{
              fontFamily,
              fontSize: `${state.settings.fontSize}px`,
              lineHeight: state.settings.lineHeight,
              whiteSpace: state.settings.wordWrap ? 'pre-wrap' : 'pre',
            }}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        )}
        <textarea
          ref={textareaRef}
          value={content}
          onCompositionStart={() => { composingRef.current = true; }}
          onCompositionEnd={() => { composingRef.current = false; }}
          onClick={updateActiveLineFromCursor}
          onKeyUp={updateActiveLineFromCursor}
          onChange={(e) => {
            const rawVal = e.target.value;
            const val = composingRef.current ? rawVal : expandQuickPhrases(rawVal);
            applyContentChange(val);
            updateActiveLineFromCursor();
            // Trigger live [[ autocomplete picker
            const pos = e.target.selectionStart || 0;
            if (!composingRef.current && val.slice(Math.max(0, pos - 2), pos) === '[[') {
              setWikiQuery('');
              setShowWikiPicker(true);
            }
          }}
          onPaste={(e) => {
            if (composingRef.current) return;
            const html = e.clipboardData.getData('text/html');
            const plain = e.clipboardData.getData('text/plain');
            if (html && !plain.startsWith('#')) {
              const md = htmlToMarkdown(html);
              if (md && md !== plain.trim()) {
                e.preventDefault();
                insertSnippet(md);
                showToast('已智能清理剪贴板 HTML → Markdown');
              }
            }
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
              e.preventDefault();
              setShowPalette(true);
              return;
            }
            if (handleVimNormalKey(e)) return;
            if (composingRef.current) return;

            if (e.key === 'Tab') {
              e.preventDefault();
              const pad = ' '.repeat(state.settings.tabWidth || 2);
              insertSnippet(pad);
              return;
            }
            // Bracket / quote auto-pair (skipped during Chinese IME!)
            if (state.settings.bracketMatch && ['(', '[', '{', '"', "'", '`'].includes(e.key)) {
              const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
              const el = textareaRef.current;
              if (el && el.selectionStart === el.selectionEnd) {
                e.preventDefault();
                const start = el.selectionStart;
                const next = content.slice(0, start) + e.key + pairs[e.key] + content.slice(start);
                applyContentChange(next);
                window.setTimeout(() => {
                  el.focus();
                  el.setSelectionRange(start + 1, start + 1);
                }, 0);
                return;
              }
            }
            if (e.key === 'Enter' && state.settings.autoIndent) {
              const el = textareaRef.current;
              if (el) {
                const pos = el.selectionStart;
                const lineStart = content.lastIndexOf('\n', pos - 1) + 1;
                const line = content.slice(lineStart, pos);
                const listMatch = line.match(/^(\s*(?:[-*+]\s(?:\[[ xX]\]\s)?|\d+\.\s|>\s?))/);
                if (listMatch) {
                  if (line.trim() === listMatch[1].trim()) {
                    e.preventDefault();
                    applyContentChange(content.slice(0, lineStart) + '\n' + content.slice(pos));
                  } else {
                    e.preventDefault();
                    insertSnippet(`\n${listMatch[1].replace(/\[[xX]\]/, '[ ]')}`);
                  }
                }
              }
            }
          }}
          spellCheck={false}
          className={`mp-editor-textarea ${!state.settings.syntaxHighlight ? 'plain' : ''}`}
          style={{
            fontFamily,
            fontSize: `${state.settings.fontSize}px`,
            lineHeight: state.settings.lineHeight,
            whiteSpace: state.settings.wordWrap ? 'pre-wrap' : 'pre',
          }}
        />
      </div>
    </div>
  );

  const previewPane = (
    <div
      ref={previewScrollRef}
      onScroll={handlePreviewScroll}
      className="mp-preview-scroll"
      style={{ padding: 0 }}
    >
      <MarkdownPreview
        content={content}
        theme={activeTheme}
        onToggleTask={handleToggleTask}
        onOpenWikiLink={handleWikiLink}
      />
    </div>
  );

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
          onClick={() => { setRenameDraft(doc.title); setShowTitleSheet(true); }}
          title="文档信息与操作"
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{doc.title}</span>
          <ChevronDown size={14} />
        </button>

        <div className="mp-nav-side right">
          {!isPreview && !isRead ? (
            <>
              {!state.settings.autoSave && (
                <button type="button" className="mp-icon-btn" onClick={() => markDocSaved(doc.id)} title="保存">
                  <Save size={16} />
                </button>
              )}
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
              <button type="button" className="mp-icon-btn" onClick={() => setEditorMode('preview')} title="预览">
                <Eye size={17} />
              </button>
            </>
          ) : (
            <button type="button" className="mp-icon-btn" onClick={() => push('export', { docId: doc.id })} title="导出">
              <Share size={17} />
            </button>
          )}
          <button type="button" className="mp-icon-btn" onClick={() => setShowMoreSheet(true)} title="更多操作">
            <MoreHorizontal size={19} />
          </button>
        </div>
      </div>

      {/* V4.0 Multi-Tab Bar */}
      {!isRead && openTabDocs.length > 0 && (
        <div className="mp-tabstrip" role="tablist">
          {openTabDocs.map((tabDoc, idx) => {
            const active = tabDoc.id === doc.id;
            const dirty = state.dirtyDocIds.includes(tabDoc.id);
            return (
              <div
                key={tabDoc.id}
                role="tab"
                draggable
                onDragStart={() => { dragTabIdxRef.current = idx; }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragTabIdxRef.current !== null && dragTabIdxRef.current !== idx) {
                    reorderTabs(dragTabIdxRef.current, idx);
                  }
                  dragTabIdxRef.current = null;
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setTabMenuId(tabDoc.id);
                }}
                className={`mp-doc-tab ${active ? 'active' : ''}`}
                onClick={() => openDoc(tabDoc.id, editorMode)}
              >
                {dirty && <span className="mp-doc-tab-dirty" title="未保存" />}
                <span className="mp-doc-tab-title">{tabDoc.title}</span>
                <button
                  type="button"
                  className="mp-doc-tab-close"
                  aria-label="关闭标签"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (dirty) setTabMenuId(tabDoc.id);
                    else closeTab(tabDoc.id);
                  }}
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Mode Switcher: 编辑 / 预览 / 上下分屏 / 左右分屏 */}
      {!isRead && (
        <div style={{ padding: '6px 12px 4px', background: 'var(--mp-surface)', flexShrink: 0 }}>
          <div className="mp-segmented" style={{ marginBottom: 2 }}>
            <button type="button" className={`mp-seg-btn ${editorMode === 'edit' ? 'active-blue' : ''}`} onClick={() => setEditorMode('edit')}>
              编辑
            </button>
            <button type="button" className={`mp-seg-btn ${editorMode === 'preview' ? 'active-blue' : ''}`} onClick={() => setEditorMode('preview')}>
              预览
            </button>
            <button type="button" className={`mp-seg-btn ${isSplitV ? 'active-blue' : ''}`} onClick={() => setEditorMode('split-v')} title="上下分屏">
              <Rows2 size={14} /> 上下
            </button>
            <button type="button" className={`mp-seg-btn ${isSplitH ? 'active-blue' : ''}`} onClick={() => setEditorMode('split-h')} title="左右分屏">
              <Columns2 size={14} /> 左右
            </button>
          </div>
        </div>
      )}

      {/* V4.0 Pro Find & Replace Bar */}
      {showFindBar && (
        <div style={{ padding: '7px 10px', background: 'var(--mp-bg)', borderBottom: '1px solid var(--mp-border)', flexShrink: 0, display: 'grid', gap: 5 }}>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <input
              value={findQuery}
              onChange={(e) => { setFindQuery(e.target.value); setMatchCursor(0); }}
              placeholder="查找..."
              style={{ flex: 1, minWidth: 0, padding: '5px 8px', borderRadius: 7, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', fontSize: 12 }}
            />
            <button type="button" className={`mp-pill ${caseSensitive ? 'active' : ''}`} style={{ padding: '4px 7px', fontSize: 11 }} title="区分大小写" onClick={() => setCaseSensitive((v) => !v)}>Aa</button>
            <button type="button" className={`mp-pill ${wholeWord ? 'active' : ''}`} style={{ padding: '4px 7px', fontSize: 11 }} title="全字匹配" onClick={() => setWholeWord((v) => !v)}>ab</button>
            <button type="button" className={`mp-pill ${useRegex ? 'active' : ''}`} style={{ padding: '4px 7px', fontSize: 11 }} title="正则表达式" onClick={() => setUseRegex((v) => !v)}>.*</button>
            <button type="button" className="mp-icon-btn" style={{ width: 24, height: 24 }} onClick={() => setShowFindBar(false)}>×</button>
          </div>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <input
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="替换为..."
              style={{ flex: 1, minWidth: 0, padding: '5px 8px', borderRadius: 7, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', fontSize: 12 }}
            />
            <span style={{ fontSize: 11, color: findResult.error ? '#ef4444' : 'var(--mp-text-secondary)', minWidth: 36, textAlign: 'center' }}>
              {findResult.error ? '错误' : findResult.matches.length ? `${(matchCursor % findResult.matches.length) + 1}/${findResult.matches.length}` : '0'}
            </span>
            <button type="button" className="mp-icon-btn" style={{ width: 24, height: 24 }} title="上一个" onClick={() => jumpToMatch(matchCursor - 1)}><ChevronUp size={14} /></button>
            <button type="button" className="mp-icon-btn" style={{ width: 24, height: 24 }} title="下一个" onClick={() => jumpToMatch(matchCursor + 1)}><ChevronDown size={14} /></button>
            <button type="button" className="mp-secondary-btn" style={{ padding: '4px 7px', fontSize: 11 }} onClick={handleReplaceSingle}>替换</button>
            <button type="button" className="mp-secondary-btn" style={{ padding: '4px 7px', fontSize: 11 }} onClick={handleReplaceAll}>全部</button>
          </div>
          {findResult.error && <div style={{ fontSize: 11, color: '#ef4444' }}>{findResult.error}</div>}
        </div>
      )}

      {/* Main Content Area (Single or Resizable Split) */}
      {isAnySplit ? (
        <div
          ref={splitContainerRef}
          className={`mp-split-container ${isSplitH ? 'horizontal' : 'vertical'}`}
        >
          <div
            className="mp-split-pane"
            style={isSplitH ? { width: splitPct } : { height: splitPct }}
          >
            {editorPane}
          </div>
          <div
            className="mp-split-divider"
            onPointerDown={handleDividerPointerDown}
            title="拖动调整分屏比例"
          >
            <div className="mp-split-grip" />
          </div>
          <div className="mp-split-pane" style={{ flex: 1 }}>
            {previewPane}
          </div>
        </div>
      ) : (
        <div className="mp-editor-wrap">
          {showCode && editorPane}
          {showPreview && previewPane}
        </div>
      )}

      {/* Customizable Quick Format Toolbar */}
      {showCode && (
        <>
          <div className="mp-format-bar">
            {visibleToolbarKeys.map((key) => {
              const def = toolbarDefs[key];
              return (
                <button key={key} type="button" className="mp-fmt-btn" title={def.title} onClick={def.run}>
                  {def.label}
                </button>
              );
            })}
          </div>

          <div className="mp-editor-meta-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              {state.settings.vimMode && (
                <span className={`mp-vim-pill ${vimMode.toLowerCase()}`}>{vimMode}</span>
              )}
              <span>{state.settings.autoSave ? '● 已自动保存' : state.dirtyDocIds.includes(doc.id) ? '● 未保存' : '● 已保存'}</span>
            </div>
            <span>
              {doc.wordCount} 字 · {lineCount} 行 · 约 {readingMinutes} 分钟
            </span>
          </div>
        </>
      )}

      {/* Read Mode Bottom Bar */}
      {isRead && (
        <div className="mp-editor-meta-bar" style={{ padding: '10px 14px', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="mp-icon-btn"
              style={{ width: 30, height: 30 }}
              title="书签"
              onClick={() => {
                updateDoc(doc.id, { bookmarked: !doc.bookmarked });
                showToast(doc.bookmarked ? '已取消书签' : '已加入阅读书签');
              }}
            >
              <Bookmark size={16} color={doc.bookmarked ? '#f59e0b' : undefined} fill={doc.bookmarked ? '#f59e0b' : 'none'} />
            </button>
            <button type="button" className="mp-icon-btn" style={{ width: 30, height: 30 }} title="系统朗读" onClick={toggleSpeech}>
              {speaking ? <VolumeX size={16} color="#ef4444" /> : <Volume2 size={16} />}
            </button>
            <button type="button" className="mp-icon-btn" style={{ width: 30, height: 30 }} title="阅读批注" onClick={() => setShowAnnSheet(true)}>
              <MessageSquarePlus size={16} />
            </button>
            <button type="button" className="mp-icon-btn" style={{ width: 30, height: 30 }} title="大纲" onClick={() => setShowOutline(true)}>
              <ListTree size={16} />
            </button>
          </div>
          <button type="button" className="mp-link-btn" style={{ color: 'var(--mp-primary)' }} onClick={() => setEditorMode('preview')}>
            退出阅读
          </button>
        </div>
      )}

      {/* Tab Context Menu Sheet */}
      {tabMenuId && (
        <div className="mp-sheet-backdrop" onClick={() => setTabMenuId(null)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">标签页操作</h3>
            {state.dirtyDocIds.includes(tabMenuId) && (
              <button
                type="button"
                className="mp-sheet-option"
                onClick={() => {
                  markDocSaved(tabMenuId);
                  setTabMenuId(null);
                }}
              >
                <Save size={18} color="#10b981" /> 先保存此文档
              </button>
            )}
            <button type="button" className="mp-sheet-option" onClick={() => { closeTab(tabMenuId); setTabMenuId(null); }}>
              关闭此标签页
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { closeOtherTabs(tabMenuId); setTabMenuId(null); }}>
              关闭其他标签页
            </button>
            <button type="button" className="mp-sheet-option" style={{ color: '#ef4444' }} onClick={() => { closeAllTabs(); setTabMenuId(null); }}>
              关闭全部标签页
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setTabMenuId(null)}>取消</button>
          </div>
        </div>
      )}

      {/* Title Dropdown Sheet */}
      {showTitleSheet && (
        <div className="mp-sheet-backdrop" onClick={() => setShowTitleSheet(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">文档信息与安全重命名</h3>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--mp-text-secondary)', marginBottom: 6 }}>重命名标题（自动同步其他文档的 [[引用]]）</label>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <input
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 11, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', fontSize: 14.5, fontWeight: 600 }}
              />
              <button
                type="button"
                className="mp-secondary-btn"
                style={{ background: 'var(--mp-gradient-btn)', color: '#fff', flexShrink: 0 }}
                onClick={() => {
                  const nextTitle = (renameDraft || doc.title).trim();
                  if (nextTitle && nextTitle !== doc.title) {
                    renameDocWithLinkUpdate(doc.id, nextTitle);
                    setRenameDraft('');
                  }
                  setShowTitleSheet(false);
                }}
              >
                应用
              </button>
            </div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--mp-text-secondary)', marginBottom: 4 }}>文档别名（逗号分隔，支持通过别名搜索和 [[双链]]）</label>
            <input
              value={(doc.aliases || []).join(', ')}
              onChange={(e) =>
                updateDoc(doc.id, {
                  aliases: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              placeholder="如：Quick Start, 入门手册"
              style={{ width: '100%', padding: '9px 12px', borderRadius: 11, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', fontSize: 13, marginBottom: 12 }}
            />
            <div className="mp-setting-group">
              <div className="mp-setting-row"><span className="mp-setting-row-label">字数统计</span><span>{doc.wordCount} 字</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">反向引用数</span><span>{backlinks.length} 篇</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">当前主题</span><span className="mp-badge blue">{activeTheme.displayName}</span></div>
            </div>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowTitleSheet(false)}>完成</button>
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
                const el = textareaRef.current;
                const start = el?.selectionStart || 0;
                const end = el?.selectionEnd || 0;
                setAiSelectionRange({ start, end });
                setAiSelectedText(end > start ? content.slice(start, end) : '');
                setShowMoreSheet(false);
                setShowAIWriting(true);
              }}
            >
              <Sparkles size={18} color="#7c5df7" /> AI 写作工具箱（润色/总结/翻译）
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setShowBacklinksSheet(true); }}>
              <Link2 size={18} color="#7c5df7" /> 反向引用 ({backlinks.length}) 与相关推荐
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setShowPalette(true); }}>
              <Command size={18} color="#5b7cfa" /> 全局命令面板 (⌘K)
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setEditorMode(isSplitH ? 'edit' : 'split-h'); }}>
              <Columns2 size={18} color="#5b7cfa" /> {isSplitH ? '退出左右分屏' : '左右分屏编辑'}
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setEditorMode('read'); }}>
              <BookOpen size={18} color="#7c5df7" /> 沉浸阅读模式
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setShowOutline(true); }}>
              <ListTree size={18} color="#10b981" /> 文档大纲 ({outline.length})
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); setShowFindBar(true); }}>
              <Search size={18} color="#f59e0b" /> 专业查找替换（正则 / 全字）
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); push('version-history', { docId: doc.id }); }}>
              <History size={18} color="#7c5df7" /> 版本历史与 Diff 对比
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); openFrontMatterEditor(); }}>
              <FileCode2 size={18} color="#6366f1" /> 文档属性 (Front Matter)
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { applyContentChange(formatMarkdownTables(content)); setShowMoreSheet(false); showToast('已对齐 Markdown 表格'); }}>
              <Table2 size={18} color="#0ea5e9" /> 格式化对齐表格
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { updateDoc(doc.id, { starred: !doc.starred }); showToast(doc.starred ? '已取消收藏' : '已加入收藏'); setShowMoreSheet(false); }}>
              <Star size={18} color="#f59e0b" fill={doc.starred ? '#f59e0b' : 'none'} /> {doc.starred ? '取消收藏' : '收藏文档'}
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); push('theme-center'); }}>
              <Palette size={18} color="#7c5df7" /> 切换主题 ({activeTheme.displayName})
            </button>
            <button type="button" className="mp-sheet-option" onClick={() => { setShowMoreSheet(false); push('export', { docId: doc.id }); }}>
              <Download size={18} color="#0284c7" /> 专业 PDF / HTML / MD 导出
            </button>
            <button type="button" className="mp-sheet-option" style={{ color: '#ef4444' }} onClick={() => { setShowMoreSheet(false); deleteDocToTrash(doc.id); pop(); }}>
              <Trash2 size={18} color="#ef4444" /> 移入回收站
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowMoreSheet(false)}>取消</button>
          </div>
        </div>
      )}

      {/* Enhanced Searchable Outline Drawer */}
      {showOutline && (
        <div className="mp-sheet-backdrop" onClick={() => setShowOutline(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">文档大纲与导航</h3>
            <div className="mp-search-box" style={{ marginBottom: 10 }}>
              <Search size={15} />
              <input value={outlineQuery} onChange={(e) => setOutlineQuery(e.target.value)} placeholder="搜索标题..." />
            </div>
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ width: '100%', marginBottom: 10 }}
              onClick={() => { jumpToLine(1); setShowOutline(false); }}
            >
              ↑ 快速返回顶部
            </button>
            {filteredOutline.length === 0 ? (
              <div className="mp-empty" style={{ padding: 18 }}>未找到匹配标题</div>
            ) : (
              filteredOutline.map((h, i) => {
                const isNear = Math.abs(h.line - 1 - activeLine) <= 2;
                return (
                  <button
                    key={i}
                    type="button"
                    className="mp-sheet-option"
                    style={{
                      paddingLeft: 14 + (h.level - 1) * 14,
                      fontSize: h.level === 1 ? 14.5 : 13,
                      borderColor: isNear ? 'var(--mp-primary)' : undefined,
                      background: isNear ? '#edf2ff' : undefined,
                    }}
                    onClick={() => {
                      jumpToLine(h.line);
                      setShowOutline(false);
                      showToast(`已跳转至第 ${h.line} 行`);
                    }}
                  >
                    <span style={{ color: 'var(--mp-primary)', fontSize: 11, fontWeight: 700 }}>H{h.level}</span>
                    <span style={{ flex: 1, textAlign: 'left' }}>{h.text}</span>
                    <span style={{ fontSize: 10.5, color: 'var(--mp-text-tertiary)' }}>L{h.line}</span>
                  </button>
                );
              })
            )}
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowOutline(false)}>关闭</button>
          </div>
        </div>
      )}

      {/* V6.0 AI Writing Toolbox Sheet */}
      <AIWritingSheet
        open={showAIWriting}
        onClose={() => setShowAIWriting(false)}
        selectedText={aiSelectedText}
        fullDocText={content}
        docTitle={doc.title}
        onReplaceSelection={(text) => {
          const { start, end } = aiSelectionRange;
          applyContentChange(content.slice(0, start) + text + content.slice(end));
        }}
        onInsertAtCursor={(text) => insertSnippet(text)}
        onAppendEnd={(text) => applyContentChange(`${content.trimEnd()}\n\n${text}\n`)}
      />

      {/* Command Palette */}
      <CommandPaletteModal
        open={showPalette}
        onClose={() => setShowPalette(false)}
        onInsert={(s) => insertSnippet(s)}
        onFormatTables={() => {
          applyContentChange(formatMarkdownTables(content));
          showToast('已对齐 Markdown 表格');
        }}
        onOpenFrontMatter={openFrontMatterEditor}
      />

      {/* Front Matter Sheet */}
      {showFrontMatter && (
        <div className="mp-sheet-backdrop" onClick={() => setShowFrontMatter(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">文档属性（YAML Front Matter）</h3>
            <div className="mp-setting-group" style={{ padding: 12 }}>
              <label style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>标题</label>
              <input value={fmDraft.title} onChange={(e) => setFmDraft({ ...fmDraft, title: e.target.value })} style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', margin: '4px 0 8px' }} />
              <label style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>标签（逗号分隔）</label>
              <input value={fmDraft.tags} onChange={(e) => setFmDraft({ ...fmDraft, tags: e.target.value })} style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', margin: '4px 0 8px' }} />
              <label style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>状态</label>
              <input value={fmDraft.status} onChange={(e) => setFmDraft({ ...fmDraft, status: e.target.value })} placeholder="draft / learning / done" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', margin: '4px 0 8px' }} />
              <label style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>创建日期</label>
              <input value={fmDraft.created} onChange={(e) => setFmDraft({ ...fmDraft, created: e.target.value })} style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', margin: '4px 0 4px' }} />
            </div>
            <button type="button" className="mp-primary-cta" onClick={saveFrontMatter}>保存属性</button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowFrontMatter(false)}>取消</button>
          </div>
        </div>
      )}

      {/* Annotations Sheet */}
      {showAnnSheet && (
        <div className="mp-sheet-backdrop" onClick={() => setShowAnnSheet(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">阅读批注</h3>
            <input value={annAnchor} onChange={(e) => setAnnAnchor(e.target.value)} placeholder="引用原文片段" style={{ width: '100%', padding: 9, borderRadius: 10, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', marginBottom: 8, fontSize: 13 }} />
            <input value={annNote} onChange={(e) => setAnnNote(e.target.value)} placeholder="写下你的批注..." style={{ width: '100%', padding: 9, borderRadius: 10, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-surface)', marginBottom: 8, fontSize: 13 }} />
            <button
              type="button"
              className="mp-primary-cta"
              style={{ height: 38, fontSize: 13.5, marginBottom: 12 }}
              onClick={() => {
                if (!annAnchor.trim() || !annNote.trim()) return;
                addAnnotation(doc.id, annAnchor, annNote);
                setAnnAnchor('');
                setAnnNote('');
              }}
            >
              添加批注
            </button>
            {docAnnotations.map((a) => (
              <div key={a.id} className="mp-row-card" style={{ marginBottom: 8 }}>
                <div className="mp-row-main">
                  <div style={{ fontSize: 12, color: 'var(--mp-text-secondary)', fontStyle: 'italic' }}>“{a.anchorText}”</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>{a.note}</div>
                  {a.orphaned && <span className="mp-badge orange" style={{ marginTop: 4 }}>原文已改动，待重新关联</span>}
                </div>
                <button type="button" className="mp-icon-btn" onClick={() => deleteAnnotation(a.id)}><Trash2 size={14} color="#ef4444" /></button>
              </div>
            ))}
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowAnnSheet(false)}>关闭</button>
          </div>
        </div>
      )}

      {/* V5.0 Live [[ Wiki Link Autocomplete Picker */}
      {showWikiPicker && (
        <div className="mp-sheet-backdrop" onClick={() => setShowWikiPicker(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">插入双向链接 [[ ]]</h3>
            <div className="mp-search-box" style={{ marginBottom: 10 }}>
              <Search size={15} />
              <input value={wikiQuery} onChange={(e) => setWikiQuery(e.target.value)} placeholder="按标题或别名搜索..." autoFocus />
            </div>
            {state.docs
              .filter((d) => !d.deletedAt && d.id !== doc.id)
              .filter((d) => {
                const kw = wikiQuery.trim().toLowerCase();
                if (!kw) return true;
                return d.title.toLowerCase().includes(kw) || (d.aliases || []).some((a) => a.toLowerCase().includes(kw));
              })
              .slice(0, 8)
              .map((target) => (
                <button
                  key={target.id}
                  type="button"
                  className="mp-sheet-option"
                  onClick={() => {
                    insertSnippet(`${target.title}]]`);
                    setShowWikiPicker(false);
                    showToast(`已插入 [[${target.title}]]`);
                  }}
                >
                  <Link2 size={16} color="#7c5df7" />
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div>{target.title}</div>
                    {target.aliases && target.aliases.length > 0 && (
                      <div style={{ fontSize: 11, color: 'var(--mp-text-tertiary)' }}>别名：{target.aliases.join(', ')}</div>
                    )}
                  </div>
                </button>
              ))}
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowWikiPicker(false)}>取消</button>
          </div>
        </div>
      )}

      {/* V5.0 Backlinks & Local Recommendations Sheet */}
      {showBacklinksSheet && (
        <div className="mp-sheet-backdrop" onClick={() => setShowBacklinksSheet(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">反向引用与相关推荐</h3>

            <div className="mp-section-head"><h3>反向引用 ({backlinks.length})</h3></div>
            {backlinks.length === 0 ? (
              <div className="mp-empty" style={{ padding: '12px 0' }}>暂无其他文档链接到当前文档</div>
            ) : (
              <div className="mp-card-list">
                {backlinks.map((bl) => (
                  <button key={bl.sourceDocId} type="button" className="mp-row-card" onClick={() => { setShowBacklinksSheet(false); openDoc(bl.sourceDocId, 'preview'); }}>
                    <div className="mp-row-main">
                      <div className="mp-row-title">{bl.sourceTitle} <span className="mp-badge purple">×{bl.count}</span></div>
                      <div className="mp-row-sub">{bl.snippet}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="mp-section-head" style={{ marginTop: 12 }}>
              <h3>相关文档（系统建议）</h3>
            </div>
            {relatedRecs.length === 0 ? (
              <div className="mp-empty" style={{ padding: '12px 0' }}>暂无新的关联建议</div>
            ) : (
              <div className="mp-card-list">
                {relatedRecs.map((rec) => (
                  <div key={rec.docId} className="mp-row-card">
                    <div className="mp-row-main">
                      <div className="mp-row-title">{rec.title}</div>
                      <div className="mp-row-sub">{rec.reason}</div>
                    </div>
                    <button
                      type="button"
                      className="mp-secondary-btn"
                      style={{ fontSize: 11.5, padding: '5px 8px' }}
                      onClick={() => {
                        insertSnippet(`[[${rec.title}]]`);
                        setShowBacklinksSheet(false);
                        showToast(`已建立双链 [[${rec.title}]]`);
                      }}
                    >
                      + 链接
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="mp-sheet-cancel" onClick={() => setShowBacklinksSheet(false)}>关闭</button>
          </div>
        </div>
      )}

      {/* V5.0 Create Missing WikiLink Target Prompt */}
      {missingWikiTarget && (
        <div className="mp-sheet-backdrop" onClick={() => setMissingWikiTarget(null)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-handle" />
            <h3 className="mp-sheet-title">文档不存在</h3>
            <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--mp-text-secondary)', margin: '0 0 14px' }}>
              目标文档「<strong>{missingWikiTarget}</strong>」尚未创建，是否立即新建并打开？
            </p>
            <button
              type="button"
              className="mp-primary-cta"
              onClick={() => {
                const newDoc = createDoc({
                  title: missingWikiTarget,
                  content: `# ${missingWikiTarget}\n\n关联文档：[[${doc.title}]]\n`,
                });
                setMissingWikiTarget(null);
                openDoc(newDoc.id, 'edit');
              }}
            >
              立即创建「{missingWikiTarget}」
            </button>
            <button type="button" className="mp-sheet-cancel" onClick={() => setMissingWikiTarget(null)}>取消</button>
          </div>
        </div>
      )}
    </div>
  );
};
