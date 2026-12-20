import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Search,
  Plus,
  CloudUpload,
  CheckCircle2,
  Info,
  AlertTriangle,
  Sparkles,
  Download,
  Trash2,
  Palette,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { MarkdownTheme } from '../types';
import { analyzeAndConvertTyporaCss, parseThemeFile } from '../engine/typoraEngine';
import { SAMPLE_TYPORA_CSS } from '../data/themes';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { uid } from '../utils/format';
import { exportTextFile } from '../services/nativeBridge';

const UNIFIED_TEST_DOC = `# 主题预览测试文档

用于检验 **标题、段落、表格、代码块、公式与引用** 的视觉一致性。

## 排版示例

> 引用块样式与左侧强调线效果预览。

- [x] 已完成任务
- [ ] 待办事项

| 项目 | 配色 |
| :--- | :---: |
| 主标题 | ✅ 清晰 |
| 代码块 | ✅ 高亮 |

\`\`\`swift
let theme = "Markdown Pro"
print("Hello, \\(theme)!")
\`\`\`

行内公式：$E = mc^2$
`;

export const ThemeCenterScreen: React.FC = () => {
  const { state, pop, push, applyTheme } = useApp();
  const [tab, setTab] = useState<'builtin' | 'typora' | 'custom'>('builtin');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  const themes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.themes.filter((t) => {
      if (t.source !== tab) return false;
      if (!q) return true;
      return t.displayName.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    });
  }, [state.themes, tab, query]);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">主题中心</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" onClick={() => setSearching((v) => !v)}>
            <Search size={18} />
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 10 }}>
        {searching && (
          <div className="mp-search-box">
            <Search size={15} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索主题名称..." autoFocus />
          </div>
        )}

        <div className="mp-segmented">
          {[
            { id: 'builtin', label: '内置主题' },
            { id: 'typora', label: 'Typora 主题' },
            { id: 'custom', label: '自定义主题' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mp-seg-btn ${tab === item.id ? 'active-blue' : ''}`}
              onClick={() => setTab(item.id as typeof tab)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className="mp-primary-cta"
            style={{ height: 38, fontSize: 13 }}
            onClick={() => push('theme-import')}
          >
            <CloudUpload size={15} /> 导入 Typora 主题
          </button>
          <button
            type="button"
            className="mp-secondary-btn"
            style={{ height: 38, fontSize: 13, flexShrink: 0 }}
            onClick={() => push('theme-custom')}
          >
            <Palette size={15} /> 新建
          </button>
        </div>

        {themes.length === 0 ? (
          <div className="mp-empty">
            <Sparkles size={38} opacity={0.35} />
            <div className="mp-empty-title">
              {tab === 'typora' ? '尚未导入 Typora 主题' : '暂无自定义主题'}
            </div>
            <div className="mp-empty-sub">点击上方按钮导入 .css / .zip 或创建专属主题</div>
          </div>
        ) : (
          <div className="mp-theme-grid">
            {themes.map((t) => {
              const active = state.settings.activeThemeId === t.id;
              const pc = t.previewColors;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`mp-theme-card ${active ? 'active' : ''}`}
                  onClick={() => push('theme-detail', { themeId: t.id })}
                >
                  {/* Realistic Mini Document Preview */}
                  <div className="mp-theme-mini-preview" style={{ background: pc.bg, borderColor: pc.border }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ width: '58%', height: 7, borderRadius: 4, background: pc.heading }} />
                      <span style={{ width: 10, height: 10, borderRadius: 5, background: pc.accent, opacity: 0.85 }} />
                    </div>
                    <span style={{ width: '88%', height: 4, borderRadius: 2, background: pc.muted, opacity: 0.5 }} />
                    <span style={{ width: '74%', height: 4, borderRadius: 2, background: pc.muted, opacity: 0.35 }} />
                    <div
                      style={{
                        marginTop: 4,
                        padding: '5px 6px',
                        borderRadius: 6,
                        background: pc.codeBg,
                        borderLeft: `3px solid ${pc.accent}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <span style={{ width: '70%', height: 3.5, borderRadius: 2, background: pc.accent, opacity: 0.7 }} />
                      <span style={{ width: '50%', height: 3.5, borderRadius: 2, background: pc.text, opacity: 0.4 }} />
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 'auto' }}>
                      <span style={{ width: '32%', height: 16, borderRadius: 4, background: pc.cardBg, border: `1px solid ${pc.border}` }} />
                      <span style={{ width: '64%', height: 16, borderRadius: 4, background: pc.cardBg, border: `1px solid ${pc.border}` }} />
                    </div>
                  </div>

                  <div className="mp-theme-card-foot">
                    <div>
                      <div className="mp-theme-name">{t.displayName}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--mp-text-tertiary)', marginTop: 1 }}>
                        {t.appearance === 'dark' ? '深色' : '浅色'} · v{t.version}
                      </div>
                    </div>
                    {active ? (
                      <span className="mp-badge blue">已应用</span>
                    ) : (
                      <span
                        className="mp-badge gray"
                        onClick={(e) => {
                          e.stopPropagation();
                          applyTheme(t.id);
                        }}
                      >
                        应用
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const ThemeImportScreen: React.FC = () => {
  const { pop, addTheme, applyTheme, showToast } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parsedTheme, setParsedTheme] = useState<MarkdownTheme | null>(() =>
    analyzeAndConvertTyporaCss(SAMPLE_TYPORA_CSS, 'aurora-paper.css', 'css', ['aurora-paper.css'])
  );

  const handleFile = async (file: File) => {
    setParsing(true);
    try {
      const theme = await parseThemeFile(file);
      setParsedTheme(theme);
      showToast(`已解析「${file.name}」`);
    } catch {
      showToast('解析主题包失败，请检查文件格式');
    } finally {
      setParsing(false);
    }
  };

  const handleApplyImported = () => {
    if (!parsedTheme) return;
    addTheme(parsedTheme);
    applyTheme(parsedTheme.id);
    pop();
  };

  const report = parsedTheme?.compatibilityReport;

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">导入 Typora 主题</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" title="选择主题文件" onClick={() => fileRef.current?.click()}>
            <Plus size={20} />
          </button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".css,.zip,.typora-theme,.toml"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div
          className={`mp-dropzone ${dragOver ? 'dragover' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: 'rgba(91, 124, 250, 0.14)',
              color: 'var(--mp-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 10,
            }}
          >
            <CloudUpload size={26} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--mp-text)' }}>
            导入 .css / .typora-theme
          </div>
          <div style={{ fontSize: 12, color: 'var(--mp-text-secondary)', marginTop: 4 }}>
            支持 Typora 旧版主题、ZIP 压缩包与 theme.toml
          </div>
        </div>

        <div className="mp-info-banner">
          <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            部分桌面端 CSS 选择器在 iOS 上可能不生效，兼容引擎将自动映射至标准 DOM 并执行安全审查（禁止执行脚本与外部追踪）。
          </span>
        </div>

        {report && (
          <div className="mp-setting-group" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                {parsing ? '正在解析...' : report.sourceName}
              </span>
              <span className="mp-badge green">兼容度 {report.score}%</span>
            </div>

            <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} color="#22c55e" />
                <span>已解析主题文件（识别 {report.parsedVariables.length} 个 CSS 变量）</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} color="#22c55e" />
                <span>已检查兼容性（映射 {report.mappedSelectors.length} 组 Typora 选择器）</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} color="#22c55e" />
                <span>已通过安全审查{report.securityFlags.length ? `（拦截 ${report.securityFlags.length} 项）` : '（无风险规则）'}</span>
              </div>
              {report.warnings.map((w, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, color: '#b45309', fontSize: 12 }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {parsedTheme && (
          <div
            style={{
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid var(--mp-border-strong)',
              marginBottom: 16,
              maxHeight: 160,
            }}
          >
            <MarkdownPreview
              compact
              content={'# 预览标题\n> 引用与 **强调文字** 效果\n```css\n--primary: #6c5ce7;\n```'}
              theme={parsedTheme}
              fontSize={12.5}
              lineHeight={1.45}
            />
          </div>
        )}

        <button
          type="button"
          className="mp-primary-cta"
          disabled={!parsedTheme || parsing}
          onClick={handleApplyImported}
        >
          应用主题
        </button>
      </div>
    </div>
  );
};

export const ThemeDetailScreen: React.FC<{ themeId: string }> = ({ themeId }) => {
  const { state, pop, applyTheme, deleteTheme, showToast } = useApp();
  const theme = state.themes.find((t) => t.id === themeId) || state.themes[0];
  const isApplied = state.settings.activeThemeId === theme.id;

  const handleExportCss = async () => {
    try {
      const mode = await exportTextFile(
        `${theme.name || 'theme'}.css`,
        theme.rawCss || theme.css,
        'text/css;charset=utf-8'
      );
      showToast(mode === 'shared' ? '已调起系统分享保存 CSS 主题' : '已导出主题 CSS 文件');
    } catch {
      showToast('导出主题失败');
    }
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">{theme.displayName}</div>
        <div className="mp-nav-side right">
          <button type="button" className="mp-icon-btn" title="导出 CSS" onClick={handleExportCss}>
            <Download size={18} />
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-setting-group" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>{theme.displayName}</span>
            <span className="mp-badge purple">
              {theme.source === 'builtin' ? '内置' : theme.source === 'typora' ? 'Typora 导入' : '自定义'}
            </span>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--mp-text-secondary)', margin: '6px 0 0' }}>
            {theme.description} · v{theme.version} · {theme.author}
          </p>
        </div>

        <div
          style={{
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid var(--mp-border-strong)',
            marginBottom: 14,
            boxShadow: 'var(--mp-shadow-sm)',
          }}
        >
          <MarkdownPreview compact content={UNIFIED_TEST_DOC} theme={theme} fontSize={13.5} lineHeight={1.55} />
        </div>

        <button
          type="button"
          className="mp-primary-cta"
          onClick={() => applyTheme(theme.id)}
          style={{ marginBottom: 10 }}
        >
          {isApplied ? '当前已应用' : '应用主题'}
        </button>

        {theme.source !== 'builtin' && (
          <button
            type="button"
            className="mp-sheet-cancel"
            style={{ color: '#ef4444' }}
            onClick={() => {
              deleteTheme(theme.id);
              pop();
            }}
          >
            <Trash2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} /> 删除此主题
          </button>
        )}
      </div>
    </div>
  );
};

export const CustomThemeScreen: React.FC = () => {
  const { pop, addTheme, applyTheme } = useApp();
  const [name, setName] = useState('晨曦蓝主题');
  const [bg, setBg] = useState('#f7faff');
  const [text, setText] = useState('#1f2937');
  const [accent, setAccent] = useState('#5b7cfa');
  const [extraCss, setExtraCss] = useState('');

  const previewTheme: MarkdownTheme = useMemo(
    () => ({
      id: 'preview-draft',
      name: 'draft',
      displayName: name || '自定义主题',
      description: '用户可视化定制主题',
      source: 'custom',
      appearance: 'light',
      version: '1.0.0',
      author: '我',
      favorite: false,
      css: `.mp-md-render { background:${bg}; color:${text}; } .mp-md-render h1, .mp-md-render h2 { color:${accent}; } .mp-md-render blockquote { border-left:4px solid ${accent}; background:rgba(91,124,250,0.08); } ${extraCss}`,
      previewColors: {
        bg,
        cardBg: '#eef2ff',
        text,
        muted: '#6b7280',
        heading: accent,
        accent,
        border: '#dbe4f5',
        codeBg: '#1e293b',
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
    [name, bg, text, accent, extraCss]
  );

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">自定义主题</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">主题名称</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ textAlign: 'right', border: 'none', background: 'transparent', fontWeight: 600, fontSize: 13.5 }}
            />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">背景颜色</span>
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">文字颜色</span>
            <input type="color" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">强调色</span>
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />
          </div>
        </div>

        <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--mp-text-secondary)', display: 'block', marginBottom: 6 }}>
          自定义 CSS（可选）
        </label>
        <textarea
          value={extraCss}
          onChange={(e) => setExtraCss(e.target.value)}
          placeholder=".mp-md-render h1 { letter-spacing: 0.02em; }"
          style={{
            width: '100%',
            height: 76,
            borderRadius: 12,
            border: '1px solid var(--mp-border-strong)',
            background: 'var(--mp-surface)',
            padding: 10,
            fontFamily: 'var(--mp-font-mono)',
            fontSize: 12,
            marginBottom: 12,
          }}
        />

        <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--mp-border)', marginBottom: 14 }}>
          <MarkdownPreview compact content={'# 实时预览标题\n> 自定义色彩即时生效\n正文支持 **粗体** 与 `行内代码`。'} theme={previewTheme} fontSize={13} />
        </div>

        <button
          type="button"
          className="mp-primary-cta"
          onClick={() => {
            const finalTheme = { ...previewTheme, id: uid('custom_theme') };
            addTheme(finalTheme);
            applyTheme(finalTheme.id);
            pop();
          }}
        >
          保存并应用主题
        </button>
      </div>
    </div>
  );
};
