import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  ChevronLeft,
  Copy,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
  Printer,
  Archive,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { buildExportHtml, renderMarkdownToHtml } from '../engine/markdownEngine';
import { formatBytes } from '../utils/format';
import { exportBinaryBlob, exportPdfOrPrint, exportTextFile } from '../services/nativeBridge';
import { buildDocxBlob } from '../engine/docxEngine';

export const TemplatesScreen: React.FC = () => {
  const { state, pop, createDoc, openDoc, showToast } = useApp();
  const [cat, setCat] = useState('全部');

  const categories = useMemo(
    () => ['全部', ...Array.from(new Set(state.templates.map((t) => t.category)))],
    [state.templates]
  );

  const list = state.templates.filter((t) => cat === '全部' || t.category === cat);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">模板中心</div>
        <div className="mp-nav-side right" />
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-pills">
          {categories.map((c) => (
            <button key={c} type="button" className={`mp-pill ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="mp-card-grid-2">
          {list.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="mp-row-card grid-item"
              onClick={() => {
                const doc = createDoc({ title: tpl.name, content: tpl.content });
                showToast(`已从模板「${tpl.name}」创建文档`);
                openDoc(doc.id, 'edit');
              }}
            >
              <span style={{ fontSize: 24 }}>{tpl.icon}</span>
              <div className="mp-row-title">{tpl.name}</div>
              <div className="mp-row-sub" style={{ whiteSpace: 'normal', lineHeight: 1.35 }}>{tpl.description}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SnippetsScreen: React.FC = () => {
  const { state, pop, addSnippet, deleteSnippet, showToast } = useApp();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('markdown');
  const [code, setCode] = useState('');

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">代码片段中心</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" onClick={() => setAdding((v) => !v)}><Plus size={20} /></button>
        </div>
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        {adding && (
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="片段标题" style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--mp-border-strong)', marginBottom: 8 }} />
            <input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="语言（如 swift / css）" style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--mp-border-strong)', marginBottom: 8 }} />
            <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="粘贴代码片段..." style={{ width: '100%', height: 70, padding: 8, borderRadius: 8, border: '1px solid var(--mp-border-strong)', fontFamily: 'var(--mp-font-mono)', fontSize: 12, marginBottom: 8 }} />
            <button
              type="button"
              className="mp-primary-cta"
              style={{ height: 38, fontSize: 13.5 }}
              onClick={() => {
                if (!title.trim() || !code.trim()) return;
                addSnippet({ title, language, category: '自定义', code, note: '', favorite: false });
                setTitle('');
                setCode('');
                setAdding(false);
              }}
            >
              保存片段
            </button>
          </div>
        )}

        <div className="mp-card-list">
          {state.snippets.map((snp) => (
            <div key={snp.id} className="mp-setting-group" style={{ padding: 12, marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileCode2 size={16} color="var(--mp-primary)" />
                  <strong style={{ fontSize: 14 }}>{snp.title}</strong>
                  <span className="mp-badge purple">{snp.language}</span>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="mp-icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => navigator.clipboard?.writeText(snp.code).then(() => showToast('已复制片段'))}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="mp-icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => deleteSnippet(snp.id)}
                  >
                    <Trash2 size={14} color="#ef4444" />
                  </button>
                </div>
              </div>
              <pre style={{ margin: 0, padding: 9, borderRadius: 9, background: '#1e2235', color: '#e2e8f0', fontSize: 11, overflowX: 'auto' }}>
                {snp.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AttachmentsScreen: React.FC = () => {
  const { state, pop, setLightboxUrl, addAttachment, deleteAttachment, showToast } = useApp();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [onlyUnused, setOnlyUnused] = useState(false);

  const totalBytes = state.attachments.reduce((acc, a) => acc + a.sizeBytes, 0);

  const usageMap = useMemo(() => {
    const m = new Map<string, string[]>();
    state.docs.filter((d) => !d.deletedAt).forEach((d) => {
      state.attachments.forEach((a) => {
        if (d.content.includes(a.name) || (a.url && !a.url.startsWith('data:') && d.content.includes(a.url))) {
          const arr = m.get(a.id) || [];
          arr.push(d.title);
          m.set(a.id, arr);
        }
      });
    });
    return m;
  }, [state.docs, state.attachments]);

  const list = state.attachments.filter((a) => {
    if (query.trim() && !a.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (onlyUnused && (usageMap.get(a.id)?.length || 0) > 0) return false;
    return true;
  });

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      // Compress large images (> 400KB) via canvas to keep offline storage nimble
      if (file.type.startsWith('image/') && file.size > 400 * 1024) {
        const img = new Image();
        img.onload = () => {
          const maxW = 1280;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.8);
          addAttachment({
            name: file.name.replace(/\.[^.]+$/, '.jpg'),
            type: 'image',
            sizeBytes: Math.round(compressed.length * 0.75),
            url: compressed,
            width: canvas.width,
            height: canvas.height,
            linkedDocIds: [],
          });
          showToast('已自动压缩并添加图片附件');
        };
        img.src = dataUrl;
      } else {
        addAttachment({
          name: file.name,
          type: file.type.startsWith('image/') ? 'image' : 'other',
          sizeBytes: file.size,
          url: dataUrl,
          linkedDocIds: [],
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">图片与附件中心</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" title="上传图片" onClick={() => fileRef.current?.click()}><Plus size={20} /></button>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.pdf,.txt,.zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-search-box">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索附件名称..." />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 12, color: 'var(--mp-text-secondary)' }}>
            共 {state.attachments.length} 项 · {formatBytes(totalBytes)}
          </span>
          <button
            type="button"
            className={`mp-pill ${onlyUnused ? 'active' : ''}`}
            onClick={() => setOnlyUnused((v) => !v)}
          >
            仅看未引用
          </button>
        </div>

        <div className="mp-card-grid-2">
          {list.map((att) => {
            const refs = usageMap.get(att.id) || [];
            return (
              <div key={att.id} className="mp-row-card grid-item" style={{ padding: 8 }}>
                {att.type === 'image' ? (
                  <img
                    src={att.url}
                    alt={att.name}
                    style={{ width: '100%', height: 92, objectFit: 'cover', borderRadius: 9, cursor: 'zoom-in' }}
                    onClick={() => setLightboxUrl(att.url)}
                  />
                ) : (
                  <div style={{ width: '100%', height: 92, borderRadius: 9, background: 'var(--mp-surface-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ImageIcon size={28} opacity={0.4} />
                  </div>
                )}
                <div className="mp-row-title" style={{ fontSize: 12, width: '100%' }}>{att.name}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <span style={{ fontSize: 10.5, color: 'var(--mp-text-tertiary)' }}>
                    {formatBytes(att.sizeBytes)} · {refs.length > 0 ? `引用 ${refs.length}` : '未引用'}
                  </span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      className="mp-icon-btn"
                      style={{ width: 24, height: 24 }}
                      title="复制 Markdown 引用"
                      onClick={() => {
                        navigator.clipboard?.writeText(`![${att.name}](${att.url})`).then(() => showToast('已复制 Markdown 引用'));
                      }}
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      type="button"
                      className="mp-icon-btn"
                      style={{ width: 24, height: 24 }}
                      title="安全删除"
                      onClick={() => {
                        if (refs.length > 0) {
                          showToast(`该附件正被「${refs[0]}」引用，请先解除引用`);
                          return;
                        }
                        deleteAttachment(att.id);
                      }}
                    >
                      <Trash2 size={12} color={refs.length > 0 ? '#94a3b8' : '#ef4444'} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const StatsScreen: React.FC = () => {
  const { state, pop } = useApp();
  const logs = state.writingLogs;
  const maxWords = Math.max(100, ...logs.map((l) => l.words));
  const totalWords = state.docs.filter((d) => !d.deletedAt).reduce((a, b) => a + b.wordCount, 0);
  const todayWords = logs[logs.length - 1]?.words || 0;
  const goalPct = Math.min(100, Math.round((todayWords / state.settings.dailyWordGoal) * 100));

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">写作统计</div>
        <div className="mp-nav-side right" />
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-quick-grid">
          <div className="mp-quick-card">
            <div className="mp-quick-title">{todayWords}</div>
            <div className="mp-quick-count">今日字数</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">{totalWords}</div>
            <div className="mp-quick-count">文档总字数</div>
          </div>
          <div className="mp-quick-card">
            <div className="mp-quick-title">7 天</div>
            <div className="mp-quick-count">连续写作</div>
          </div>
        </div>

        <div className="mp-setting-group" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ fontSize: 13.5 }}>今日目标完成率</strong>
            <span className="mp-badge blue">{goalPct}%</span>
          </div>
          <div style={{ height: 9, borderRadius: 99, background: 'var(--mp-surface-muted)', overflow: 'hidden' }}>
            <div style={{ width: `${goalPct}%`, height: '100%', background: 'var(--mp-gradient-btn)', borderRadius: 99 }} />
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--mp-text-secondary)', marginTop: 6 }}>
            已写 {todayWords} / 目标 {state.settings.dailyWordGoal} 字
          </div>
        </div>

        <div className="mp-section-head"><h3>近 7 日写作趋势</h3></div>
        <div className="mp-setting-group" style={{ padding: '16px 12px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 130, gap: 8 }}>
            {logs.map((entry) => {
              const h = Math.max(12, Math.round((entry.words / maxWords) * 105));
              return (
                <div key={entry.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontSize: 9.5, color: 'var(--mp-text-secondary)' }}>{entry.words}</span>
                  <div style={{ width: '100%', maxWidth: 26, height: h, borderRadius: 7, background: 'var(--mp-gradient)' }} />
                  <span style={{ fontSize: 10, color: 'var(--mp-text-tertiary)' }}>{entry.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExportScreen: React.FC<{ docId?: string }> = ({ docId }) => {
  const { state, activeDocId, activeTheme, pop, showToast, updateSettings } = useApp();
  const doc =
    state.docs.find((d) => !d.deletedAt && d.id === (docId || activeDocId)) ||
    state.docs.find((d) => !d.deletedAt) ||
    state.docs[0];
  const pdf = state.settings.pdfSettings;
  const [showPreviewFrame, setShowPreviewFrame] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);

  const handleExportDocx = async () => {
    if (exportingDocx) return;
    setExportingDocx(true);
    try {
      const { blob, hasSpecialFallback } = await buildDocxBlob(doc.title, doc.content, pdf);
      const mode = await exportBinaryBlob(`${doc.title}.docx`, blob);
      if (hasSpecialFallback) {
        showToast(
          mode === 'shared'
            ? '已分享 Word 文档（公式/Mermaid 已保留为源码块）'
            : '已导出 .docx（公式/Mermaid 已保留为源码块）'
        );
      } else {
        showToast(mode === 'shared' ? '已调起系统分享保存 Word (.docx)' : '已导出标准 Word (.docx)');
      }
    } catch (err) {
      showToast(err instanceof Error ? `DOCX 导出失败：${err.message}` : 'DOCX 导出失败，请重试');
    } finally {
      setExportingDocx(false);
    }
  };

  const patchPdf = (patch: Partial<typeof pdf>) =>
    updateSettings({ pdfSettings: { ...pdf, ...patch } });

  const buildStyledHtml = () => {
    const body = renderMarkdownToHtml(doc.content, {
      enableLatex: state.settings.enableLatex,
      enableMermaid: state.settings.enableMermaid,
      sanitizeHtml: state.settings.sanitizeHtml,
      codeLineNumbers: false,
      codeWordWrap: true,
    });
    return buildExportHtml(doc.title, body, activeTheme.css, pdf, doc.content);
  };

  const handleExportMd = async () => {
    try {
      const mode = await exportTextFile(`${doc.title}.${doc.format}`, doc.content, 'text/markdown;charset=utf-8');
      showToast(mode === 'shared' ? '已调起系统分享保存 Markdown' : '已导出 Markdown 文件');
    } catch {
      showToast('导出失败，请重试');
    }
  };

  const handleExportTxt = async () => {
    try {
      const mode = await exportTextFile(`${doc.title}.txt`, doc.content.replace(/[#>*_`~]/g, ''), 'text/plain;charset=utf-8');
      showToast(mode === 'shared' ? '已调起系统分享保存 TXT' : '已导出纯文本 TXT');
    } catch {
      showToast('导出失败，请重试');
    }
  };

  const handleExportHtml = async () => {
    try {
      const mode = await exportTextFile(`${doc.title}.html`, buildStyledHtml(), 'text/html;charset=utf-8');
      showToast(
        mode === 'shared'
          ? `已调起系统分享 HTML（${activeTheme.displayName}）`
          : `已按「${activeTheme.displayName}」主题导出 HTML`
      );
    } catch {
      showToast('导出失败，请重试');
    }
  };

  const handleExportPdf = async () => {
    try {
      const mode = await exportPdfOrPrint(doc.title, buildStyledHtml());
      showToast(
        mode === 'shared-html'
          ? '请在系统菜单选择「打印 → 储存为 PDF」'
          : '已打开打印视图，可另存为 PDF'
      );
    } catch {
      showToast('生成打印视图失败');
    }
  };

  const handleExportZip = async () => {
    try {
      const zip = new JSZip();
      state.docs.filter((d) => !d.deletedAt).forEach((d) => {
        zip.file(`${d.title}.${d.format}`, d.content);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const mode = await exportBinaryBlob('markdown-pro-vault.zip', blob);
      showToast(mode === 'shared' ? '已调起系统分享保存 ZIP' : '已打包导出全部文档 ZIP');
    } catch {
      showToast('打包导出失败');
    }
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">专业导出中心</div>
        <div className="mp-nav-side right" />
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-info-banner">
          <span>当前文档：<strong>{doc.title}</strong> · 主题：<strong>{activeTheme.displayName}</strong>。</span>
        </div>

        {/* V4.0 Pro PDF Layout Settings */}
        <div className="mp-section-head">
          <h3>PDF 排版设置</h3>
          <button type="button" className="mp-link-btn" style={{ color: 'var(--mp-primary)' }} onClick={() => setShowPreviewFrame((v) => !v)}>
            {showPreviewFrame ? '收起预览' : '导出前预览'}
          </button>
        </div>

        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">纸张大小</span>
            <select className="mp-select" value={pdf.paperSize} onChange={(e) => patchPdf({ paperSize: e.target.value as typeof pdf.paperSize })}>
              <option value="A4">A4</option>
              <option value="A5">A5</option>
              <option value="Letter">Letter</option>
            </select>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">页面方向</span>
            <select className="mp-select" value={pdf.orientation} onChange={(e) => patchPdf({ orientation: e.target.value as typeof pdf.orientation })}>
              <option value="portrait">纵向</option>
              <option value="landscape">横向</option>
            </select>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">页边距</span>
            <select className="mp-select" value={pdf.margin} onChange={(e) => patchPdf({ margin: e.target.value as typeof pdf.margin })}>
              <option value="narrow">紧凑 (12mm)</option>
              <option value="normal">标准 (18mm)</option>
              <option value="wide">宽松 (26mm)</option>
            </select>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">正文字号</span>
            <div className="mp-stepper">
              <button type="button" className="mp-stepper-btn" onClick={() => patchPdf({ fontSize: Math.max(10, pdf.fontSize - 1) })}>−</button>
              <span className="mp-stepper-val">{pdf.fontSize}px</span>
              <button type="button" className="mp-stepper-btn" onClick={() => patchPdf({ fontSize: Math.min(22, pdf.fontSize + 1) })}>+</button>
            </div>
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">包含标题</span>
            <button type="button" className={`mp-switch ${pdf.showTitle ? 'on' : ''}`} onClick={() => patchPdf({ showTitle: !pdf.showTitle })} />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">自动生成目录 (TOC)</span>
            <button type="button" className={`mp-switch ${pdf.showToc ? 'on' : ''}`} onClick={() => patchPdf({ showToc: !pdf.showToc })} />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">页眉 / 页脚</span>
            <button type="button" className={`mp-switch ${pdf.showHeader ? 'on' : ''}`} onClick={() => patchPdf({ showHeader: !pdf.showHeader, showFooter: !pdf.showHeader })} />
          </div>
        </div>

        {showPreviewFrame && (
          <div style={{ marginBottom: 14, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--mp-border-strong)', background: '#fff' }}>
            <iframe
              title="PDF 排版预览"
              sandbox=""
              srcDoc={buildStyledHtml()}
              style={{ width: '100%', height: 260, border: 'none', display: 'block' }}
            />
          </div>
        )}

        <div className="mp-card-list">
          <button type="button" className="mp-row-card" onClick={handleExportPdf}>
            <span className="mp-row-icon-box" style={{ background: '#fff1f2', color: '#e11d48' }}><Printer size={20} /></span>
            <div className="mp-row-main"><div className="mp-row-title">导出 PDF（{pdf.paperSize} · {pdf.orientation === 'portrait' ? '纵向' : '横向'}）</div><div className="mp-row-sub">长代码自动换行 · 表格不裁切 · 调起系统打印</div></div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>

          <button type="button" className="mp-row-card" onClick={handleExportDocx} disabled={exportingDocx}>
            <span className="mp-row-icon-box" style={{ background: '#e0e7ff', color: '#2563eb' }}><FileText size={20} /></span>
            <div className="mp-row-main">
              <div className="mp-row-title">{exportingDocx ? '正在生成 Word (.docx)...' : '导出 Word (.docx)'}</div>
              <div className="mp-row-sub">标准 OOXML · 兼容 Word / WPS / Pages · 含图片表格与页码</div>
            </div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>

          <button type="button" className="mp-row-card" onClick={handleExportHtml}>
            <span className="mp-row-icon-box" style={{ background: '#f0eaff', color: '#7c5df7' }}><FileCode2 size={20} /></span>
            <div className="mp-row-main"><div className="mp-row-title">导出 HTML 网页</div><div className="mp-row-sub">内嵌当前主题、目录与排版样式</div></div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>

          <button type="button" className="mp-row-card" onClick={handleExportMd}>
            <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}><FileText size={20} /></span>
            <div className="mp-row-main"><div className="mp-row-title">导出 Markdown (.md)</div><div className="mp-row-sub">保留完整源码与 Front Matter</div></div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>

          <button type="button" className="mp-row-card" onClick={handleExportTxt}>
            <span className="mp-row-icon-box" style={{ background: '#f1f5f9', color: '#475569' }}><FileText size={20} /></span>
            <div className="mp-row-main"><div className="mp-row-title">导出纯文本 (.txt)</div><div className="mp-row-sub">移除排版标记便于分发</div></div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>

          <button type="button" className="mp-row-card" onClick={handleExportZip}>
            <span className="mp-row-icon-box" style={{ background: '#ecfdf5', color: '#059669' }}><Archive size={20} /></span>
            <div className="mp-row-main"><div className="mp-row-title">打包导出全部文档 (.zip)</div><div className="mp-row-sub">包含知识库内全部未删除文档</div></div>
            <Download size={17} color="var(--mp-text-tertiary)" />
          </button>
        </div>
      </div>
    </div>
  );
};
