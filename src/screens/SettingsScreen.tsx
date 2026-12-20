import React, { useRef } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Settings,
  Cloud,
  Sun,
  Sliders,
  FolderCog,
  ArrowLeftRight,
  BarChart3,
  Cpu,
  ShieldCheck,
  Info,
  User,
  RefreshCw,
  Download,
  Upload,
  RotateCcw,
  Palette,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { exportFullBackupJson } from '../store/storage';
import { formatRelativeTime } from '../utils/format';

export const SettingsScreen: React.FC = () => {
  const { state, push } = useApp();
  const totalWords = state.docs.filter((d) => !d.deletedAt).reduce((a, b) => a + b.wordCount, 0);

  const items = [
    { key: 'ai-hub', title: 'AI 智能中心', sub: '服务商 · RAG 问答 · 隐私控制', icon: Cpu, color: '#7c5df7', bg: '#f0eaff' },
    { key: 'automation', title: '系统集成与自动化', sub: '收集箱 · URL Scheme · 规则', icon: Sliders, color: '#0ea5e9', bg: '#e6f6fe' },
    { key: 'settings-sync', title: '账户与同步', sub: '本地文件 · WebDAV', icon: Cloud, color: '#3b82f6', bg: '#e8f1ff' },
    { key: 'settings-appearance', title: '外观与显示', sub: '主题 · 字体 · 模式', icon: Sun, color: '#f59e0b', bg: '#fff4e0' },
    { key: 'settings-editor', title: '编辑器设置', sub: '自动保存 · 快捷工具栏', icon: Sliders, color: '#7c5df7', bg: '#f0eaff' },
    { key: 'settings-files', title: '文件管理', sub: '默认目录 · 回收站 · 附件', icon: FolderCog, color: '#10b981', bg: '#e6f9f0' },
    { key: 'settings-io', title: '导入与导出', sub: 'MD · HTML · PDF · ZIP', icon: ArrowLeftRight, color: '#0ea5e9', bg: '#e6f6fe' },
    { key: 'settings-writing', title: '写作设置', sub: '写作目标 · 统计趋势', icon: BarChart3, color: '#ec4899', bg: '#fce8f3' },
    { key: 'settings-advanced', title: '高级功能', sub: 'Mermaid · LaTeX · 安全', icon: Cpu, color: '#6366f1', bg: '#eceeff' },
    { key: 'settings-privacy', title: '隐私与安全', sub: '应用锁 · 备份恢复', icon: ShieldCheck, color: '#14b8a6', bg: '#e6f8f6' },
    { key: 'settings-about', title: '关于应用', sub: `版本 v${__APP_VERSION__} · 开源许可`, icon: Info, color: '#64748b', bg: '#eef1f6' },
  ] as const;

  return (
    <div className="mp-app-viewport">
      <header className="mp-large-header">
        <h2>我的</h2>
        <button type="button" className="mp-icon-btn" onClick={() => push('settings-appearance')} title="外观设置">
          <Settings size={20} />
        </button>
      </header>

      <div className="mp-scroll">
        {/* Profile Card matching Screen 9 */}
        <div className="mp-profile-card" onClick={() => push('stats')} style={{ cursor: 'pointer' }}>
          <div className="mp-avatar">
            <User size={28} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--mp-text)' }}>Markdown Pro</div>
            <div style={{ fontSize: 12.5, color: 'var(--mp-text-secondary)', marginTop: 2 }}>
              专注写作，记录生活
            </div>
            <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>
              <span className="mp-badge blue">累计 {totalWords} 字</span>
              <span className="mp-badge purple">连续 7 天</span>
            </div>
          </div>
          <ChevronRight size={17} color="var(--mp-text-tertiary)" />
        </div>

        {/* 9 Clean Category Rows matching Section 18 */}
        <div className="mp-card-list">
          {items.map(({ key, title, sub, icon: Icon, color, bg }) => (
            <button key={key} type="button" className="mp-row-card" onClick={() => push(key)}>
              <span className="mp-row-icon-box" style={{ background: bg, color }}>
                <Icon size={19} />
              </span>
              <div className="mp-row-main">
                <div className="mp-row-title">{title}</div>
                <div className="mp-row-sub">{sub}</div>
              </div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* Screen 12 — 编辑器外观 */
export const SettingsAppearanceScreen: React.FC = () => {
  const { state, pop, push, updateSettings, activeTheme } = useApp();
  const s = state.settings;

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">编辑器外观</div>
        <div className="mp-nav-side right" />
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-section-head">
          <h3>编辑器主题</h3>
        </div>
        <div className="mp-segmented" style={{ marginBottom: 16 }}>
          {[
            { id: 'light', label: '浅色' },
            { id: 'dark', label: '深色' },
            { id: 'system', label: '跟随系统' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mp-seg-btn ${s.appearance === m.id ? 'active-blue' : ''}`}
              onClick={() => updateSettings({ appearance: m.id as typeof s.appearance })}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="mp-setting-group" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className="mp-setting-row"
            style={{ width: '100%' }}
            onClick={() => push('theme-center')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Palette size={18} color="var(--mp-purple)" />
              <div style={{ textAlign: 'left' }}>
                <div className="mp-setting-row-label">主题中心</div>
                <div className="mp-setting-row-sub">内置主题 · Typora 导入 · 自定义主题</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="mp-badge blue">{activeTheme.displayName}</span>
              <ChevronRight size={16} color="var(--mp-text-tertiary)" />
            </div>
          </button>
        </div>

        <div className="mp-section-head">
          <h3>字体设置</h3>
        </div>
        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <div>
              <div className="mp-setting-row-label">编辑器字体</div>
              <div className="mp-setting-row-sub">支持等宽代码字体与衬线字体</div>
            </div>
            <select
              className="mp-select"
              value={s.editorFont}
              onChange={(e) => updateSettings({ editorFont: e.target.value as typeof s.editorFont })}
            >
              <option value="SF Mono">SF Mono</option>
              <option value="JetBrains Mono">JetBrains Mono</option>
              <option value="PingFang SC">苹方</option>
              <option value="Georgia">Georgia 衬线</option>
              <option value="System">系统默认</option>
            </select>
          </div>

          <div className="mp-setting-row">
            <span className="mp-setting-row-label">字号</span>
            <div className="mp-stepper">
              <button
                type="button"
                className="mp-stepper-btn"
                onClick={() => updateSettings({ fontSize: Math.max(12, s.fontSize - 1) })}
              >
                −
              </button>
              <span className="mp-stepper-val">{s.fontSize}pt</span>
              <button
                type="button"
                className="mp-stepper-btn"
                onClick={() => updateSettings({ fontSize: Math.min(26, s.fontSize + 1) })}
              >
                +
              </button>
            </div>
          </div>

          <div className="mp-setting-row">
            <span className="mp-setting-row-label">行间距</span>
            <div className="mp-stepper">
              <button
                type="button"
                className="mp-stepper-btn"
                onClick={() => updateSettings({ lineHeight: Number(Math.max(1.2, s.lineHeight - 0.1).toFixed(1)) })}
              >
                −
              </button>
              <span className="mp-stepper-val">{s.lineHeight.toFixed(1)}</span>
              <button
                type="button"
                className="mp-stepper-btn"
                onClick={() => updateSettings({ lineHeight: Number(Math.min(2.4, s.lineHeight + 0.1).toFixed(1)) })}
              >
                +
              </button>
            </div>
          </div>

          <div className="mp-setting-row">
            <span className="mp-setting-row-label">内容宽度</span>
            <select
              className="mp-select"
              value={s.contentWidth}
              onChange={(e) => updateSettings({ contentWidth: e.target.value as typeof s.contentWidth })}
            >
              <option value="narrow">紧凑</option>
              <option value="standard">标准</option>
              <option value="wide">宽屏</option>
            </select>
          </div>
        </div>

        <div className="mp-section-head">
          <h3>代码主题</h3>
        </div>
        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">语法高亮配色</span>
            <select
              className="mp-select"
              value={s.codeTheme}
              onChange={(e) => updateSettings({ codeTheme: e.target.value as typeof s.codeTheme })}
            >
              <option value="monokai">Monokai</option>
              <option value="one-dark">One Dark</option>
              <option value="github-dark">GitHub Dark</option>
              <option value="dracula">Dracula</option>
              <option value="atom-light">Atom Light</option>
            </select>
          </div>
        </div>

        {/* Live Typography Sample */}
        <div
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'var(--mp-surface)',
            border: '1px solid var(--mp-border)',
            fontSize: `${s.fontSize}px`,
            lineHeight: s.lineHeight,
            fontFamily:
              s.editorFont === 'SF Mono' || s.editorFont === 'JetBrains Mono'
                ? 'var(--mp-font-mono)'
                : s.editorFont === 'Georgia'
                  ? 'Georgia, serif'
                  : 'var(--mp-font-sans)',
          }}
        >
          <strong style={{ color: 'var(--mp-primary)' }}># 实时排版预览</strong>
          <div>专注写作，每一行字距与行高均实时响应设置。</div>
        </div>
      </div>
    </div>
  );
};

export const SettingsSyncScreen: React.FC = () => {
  const { state, pop, updateSettings, triggerSync } = useApp();
  const s = state.settings;

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">账户与同步</div>
        <div className="mp-nav-side right" />
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
        <div className="mp-setting-group">
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">同步方式</span>
            <select
              className="mp-select"
              value={s.syncProvider}
              onChange={(e) => updateSettings({ syncProvider: e.target.value as typeof s.syncProvider })}
            >
              <option value="local">本地文件（文件 App 可见）</option>
              <option value="webdav">WebDAV 跨端同步</option>
            </select>
          </div>
          <div className="mp-info-banner" style={{ margin: '8px 0 6px' }}>
            <span>自签安装版本已禁用受限 iCloud Entitlements 以避免签名失败；所有文档自动镜像到 iPhone「文件 → 我的 iPhone → Markdown Pro」。</span>
          </div>
          {s.syncProvider === 'webdav' && (
            <div className="mp-setting-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <span className="mp-setting-row-label" style={{ marginBottom: 6 }}>WebDAV 服务器地址</span>
              <input
                value={s.webdavUrl}
                onChange={(e) => updateSettings({ webdavUrl: e.target.value })}
                placeholder="https://dav.example.com/markdown/"
                style={{ padding: '8px 10px', borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', fontSize: 13 }}
              />
            </div>
          )}
          <div className="mp-setting-row">
            <span className="mp-setting-row-label">上次同步时间</span>
            <span style={{ fontSize: 12.5, color: 'var(--mp-text-secondary)' }}>
              {s.lastSyncedAt ? formatRelativeTime(s.lastSyncedAt) : '尚未同步'}
            </span>
          </div>
        </div>
        <button type="button" className="mp-primary-cta" onClick={triggerSync} style={{ marginBottom: 16 }}>
          <RefreshCw size={16} /> 立即同步
        </button>

        <div className="mp-section-head"><h3>同步记录</h3></div>
        <div className="mp-card-list">
          {state.syncLogs.map((log) => (
            <div key={log.id} className="mp-row-card" style={{ padding: '10px 12px' }}>
              <div className="mp-row-main">
                <div className="mp-row-title" style={{ fontSize: 13 }}>{log.message}</div>
                <div className="mp-row-sub">{formatRelativeTime(log.timestamp)} · {log.provider.toUpperCase()}</div>
              </div>
              <span className={`mp-badge ${log.status === 'success' ? 'green' : 'orange'}`}>
                {log.status === 'success' ? '成功' : '提醒'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SettingsGenericScreen: React.FC<{ section: string }> = ({ section }) => {
  const { state, pop, push, updateSettings, replaceFullState, resetAll, showToast } = useApp();
  const s = state.settings;
  const importBackupRef = useRef<HTMLInputElement>(null);

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed && Array.isArray(parsed.docs)) {
        replaceFullState(parsed);
      } else {
        showToast('备份文件格式不正确');
      }
    } catch {
      showToast('读取备份失败');
    }
    e.target.value = '';
  };

  if (section === 'editor') {
    const ALL_TB = ['H1', 'H2', 'H3', 'B', 'I', 'S', 'quote', 'code', 'codeblock', 'link', 'image', 'ul', 'ol', 'task', 'table', 'math', 'mermaid', 'wiki'];
    const TB_LABELS: Record<string, string> = {
      H1: 'H1', H2: 'H2', H3: 'H3', B: '粗体', I: '斜体', S: '删除线', quote: '引用',
      code: '行内代码', codeblock: '代码块', link: '链接', image: '图片', ul: '无序列表',
      ol: '有序列表', task: '任务', table: '表格', math: '公式', mermaid: 'Mermaid', wiki: '双链',
    };

    const toggleTb = (key: string) => {
      const hidden = s.hiddenToolbarItems || [];
      const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
      updateSettings({ hiddenToolbarItems: next });
    };

    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">编辑器设置中心</div>
          <div className="mp-nav-side right" />
        </div>
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-section-head"><h3>编辑体验</h3></div>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">自动保存</div><div className="mp-setting-row-sub">关闭后显示未保存黄点并支持手动保存</div></div>
              <button type="button" className={`mp-switch ${s.autoSave ? 'on' : ''}`} onClick={() => updateSettings({ autoSave: !s.autoSave })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">源码语法高亮</div><div className="mp-setting-row-sub">标题、加粗、公式、链接与代码着色</div></div>
              <button type="button" className={`mp-switch ${s.syntaxHighlight ? 'on' : ''}`} onClick={() => updateSettings({ syntaxHighlight: !s.syntaxHighlight })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">行号显示</div><div className="mp-setting-row-sub">左侧显示源码行号</div></div>
              <button type="button" className={`mp-switch ${s.lineNumbers ? 'on' : ''}`} onClick={() => updateSettings({ lineNumbers: !s.lineNumbers })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">当前光标行高亮</div><div className="mp-setting-row-sub">突出显示正在编辑的行</div></div>
              <button type="button" className={`mp-switch ${s.highlightActiveLine ? 'on' : ''}`} onClick={() => updateSettings({ highlightActiveLine: !s.highlightActiveLine })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">自动换行</div><div className="mp-setting-row-sub">长行自动折行适配手机屏幕</div></div>
              <button type="button" className={`mp-switch ${s.wordWrap ? 'on' : ''}`} onClick={() => updateSettings({ wordWrap: !s.wordWrap })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">括号 / 引号自动补全</div><div className="mp-setting-row-sub">中文输入法拼音组合期间自动跳过</div></div>
              <button type="button" className={`mp-switch ${s.bracketMatch ? 'on' : ''}`} onClick={() => updateSettings({ bracketMatch: !s.bracketMatch })} />
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">Tab 缩进宽度</span>
              <select className="mp-select" value={s.tabWidth} onChange={(e) => updateSettings({ tabWidth: Number(e.target.value) as 2 | 4 })}>
                <option value={2}>2 空格</option>
                <option value={4}>4 空格</option>
              </select>
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">分屏滚动同步</div><div className="mp-setting-row-sub">编辑器与实时预览按比例联动滚动</div></div>
              <button type="button" className={`mp-switch ${s.scrollSync ? 'on' : ''}`} onClick={() => updateSettings({ scrollSync: !s.scrollSync })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">Vim 编辑模式</div><div className="mp-setting-row-sub">支持 Esc / i / v / hjkl / w / b / dd / yy / p / u</div></div>
              <button type="button" className={`mp-switch ${s.vimMode ? 'on' : ''}`} onClick={() => updateSettings({ vimMode: !s.vimMode })} />
            </div>
          </div>

          <div className="mp-section-head"><h3>代码块预览</h3></div>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">代码块显示行号</span>
              <button type="button" className={`mp-switch ${s.codeLineNumbers ? 'on' : ''}`} onClick={() => updateSettings({ codeLineNumbers: !s.codeLineNumbers })} />
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">代码块自动换行</span>
              <button type="button" className={`mp-switch ${s.codeWordWrap ? 'on' : ''}`} onClick={() => updateSettings({ codeWordWrap: !s.codeWordWrap })} />
            </div>
          </div>

          <div className="mp-section-head">
            <h3>快捷工具栏自定义</h3>
            <button type="button" className="mp-link-btn" onClick={() => updateSettings({ hiddenToolbarItems: [], toolbarOrder: ALL_TB })}>
              恢复默认
            </button>
          </div>
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ALL_TB.map((key) => {
                const visible = !(s.hiddenToolbarItems || []).includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`mp-pill ${visible ? 'active' : ''}`}
                    style={{ opacity: visible ? 1 : 0.55 }}
                    onClick={() => toggleTb(key)}
                  >
                    {visible ? '✓ ' : '+ '}{TB_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mp-card-list">
            <button type="button" className="mp-row-card" onClick={() => push('snippets')}>
              <div className="mp-row-main"><div className="mp-row-title">代码片段中心</div><div className="mp-row-sub">共 {state.snippets.length} 条可复用片段</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('quick-phrases')}>
              <div className="mp-row-main"><div className="mp-row-title">快捷短语扩展</div><div className="mp-row-sub">输入 ;date / ;todo 自动展开（{state.quickPhrases.length} 条）</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('settings-appearance')}>
              <div className="mp-row-main"><div className="mp-row-title">字体与编辑器外观</div><div className="mp-row-sub">{s.editorFont} · {s.fontSize}pt · 行距 {s.lineHeight}</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'files') {
    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">文件管理设置</div>
          <div className="mp-nav-side right" />
        </div>
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">默认文件格式</span>
              <select className="mp-select" value={s.defaultFormat} onChange={(e) => updateSettings({ defaultFormat: e.target.value as typeof s.defaultFormat })}>
                <option value="md">.md</option>
                <option value="markdown">.markdown</option>
                <option value="mdown">.mdown</option>
                <option value="txt">.txt</option>
              </select>
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">回收站保留天数</span>
              <div className="mp-stepper">
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ trashRetentionDays: Math.max(7, s.trashRetentionDays - 7) })}>−</button>
                <span className="mp-stepper-val">{s.trashRetentionDays}天</span>
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ trashRetentionDays: Math.min(90, s.trashRetentionDays + 7) })}>+</button>
              </div>
            </div>
          </div>
          <div className="mp-card-list">
            <button type="button" className="mp-row-card" onClick={() => push('attachments')}>
              <div className="mp-row-main"><div className="mp-row-title">附件中心</div><div className="mp-row-sub">管理图片与引用文件 ({state.attachments.length})</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('trash')}>
              <div className="mp-row-main"><div className="mp-row-title">回收站</div><div className="mp-row-sub">{state.docs.filter((d) => d.deletedAt).length} 篇已删除文档</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'io') {
    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">导入与导出</div>
          <div className="mp-nav-side right" />
        </div>
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-card-list">
            <button type="button" className="mp-row-card" onClick={() => push('import-center')}>
              <div className="mp-row-main"><div className="mp-row-title">外部文件导入中心</div><div className="mp-row-sub">多文件 / ZIP / HTML / DOCX / PDF / 图片</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('export')}>
              <div className="mp-row-main"><div className="mp-row-title">导出文档中心</div><div className="mp-row-sub">支持 MD、TXT、HTML、PDF 打印与 ZIP 打包</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('theme-import')}>
              <div className="mp-row-main"><div className="mp-row-title">导入 Typora 主题包</div><div className="mp-row-sub">解析 .css / .zip / .typora-theme</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
            <button type="button" className="mp-row-card" onClick={() => push('templates')}>
              <div className="mp-row-main"><div className="mp-row-title">模板中心</div><div className="mp-row-sub">{state.templates.length} 套内置写作模板</div></div>
              <ChevronRight size={17} className="mp-row-chevron" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'writing') {
    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">写作设置</div>
          <div className="mp-nav-side right" />
        </div>
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">每日字数目标</span>
              <div className="mp-stepper">
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ dailyWordGoal: Math.max(200, s.dailyWordGoal - 200) })}>−</button>
                <span className="mp-stepper-val">{s.dailyWordGoal}</span>
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ dailyWordGoal: Math.min(5000, s.dailyWordGoal + 200) })}>+</button>
              </div>
            </div>
            <div className="mp-setting-row">
              <span className="mp-setting-row-label">阅读速度 (字/分)</span>
              <div className="mp-stepper">
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ readingWpm: Math.max(150, s.readingWpm - 50) })}>−</button>
                <span className="mp-stepper-val">{s.readingWpm}</span>
                <button type="button" className="mp-stepper-btn" onClick={() => updateSettings({ readingWpm: Math.min(800, s.readingWpm + 50) })}>+</button>
              </div>
            </div>
          </div>
          <button type="button" className="mp-primary-cta" onClick={() => push('stats')}>
            <BarChart3 size={16} /> 查看详细写作统计
          </button>
        </div>
      </div>
    );
  }

  if (section === 'advanced') {
    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">高级功能</div>
          <div className="mp-nav-side right" />
        </div>
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">Mermaid 图表渲染</div><div className="mp-setting-row-sub">支持流程图、时序图与甘特图</div></div>
              <button type="button" className={`mp-switch ${s.enableMermaid ? 'on' : ''}`} onClick={() => updateSettings({ enableMermaid: !s.enableMermaid })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">LaTeX 数学公式</div><div className="mp-setting-row-sub">KaTeX 高速离线公式排版</div></div>
              <button type="button" className={`mp-switch ${s.enableLatex ? 'on' : ''}`} onClick={() => updateSettings({ enableLatex: !s.enableLatex })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">HTML 安全过滤</div><div className="mp-setting-row-sub">DOMPurify 拦截潜在脚本注入</div></div>
              <button type="button" className={`mp-switch ${s.sanitizeHtml ? 'on' : ''}`} onClick={() => updateSettings({ sanitizeHtml: !s.sanitizeHtml })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">本地相关文档推荐</div><div className="mp-setting-row-sub">仅依据标签与标题本地计算，绝不上传</div></div>
              <button type="button" className={`mp-switch ${s.enableRecommendations ? 'on' : ''}`} onClick={() => updateSettings({ enableRecommendations: !s.enableRecommendations })} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'privacy') {
    return (
      <div className="mp-app-viewport">
        <div className="mp-nav-bar">
          <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
          <div className="mp-nav-title">隐私与安全</div>
          <div className="mp-nav-side right" />
        </div>
        <input ref={importBackupRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportBackup} />
        <div className="mp-scroll no-tabs" style={{ paddingTop: 14 }}>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">Face ID 应用锁（模拟）</div><div className="mp-setting-row-sub">进入隐私文档前校验身份</div></div>
              <button type="button" className={`mp-switch ${s.appLockEnabled ? 'on' : ''}`} onClick={() => updateSettings({ appLockEnabled: !s.appLockEnabled })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">自动本地备份</div><div className="mp-setting-row-sub">离线优先，变更实时持久化</div></div>
              <button type="button" className={`mp-switch ${s.autoBackup ? 'on' : ''}`} onClick={() => updateSettings({ autoBackup: !s.autoBackup })} />
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <button type="button" className="mp-primary-cta" onClick={() => push('storage-manager')}>
              <Download size={16} /> 存储管理与完整归档备份 (.zip)
            </button>
            <button
              type="button"
              className="mp-secondary-btn"
              style={{ width: '100%', padding: 12 }}
              onClick={async () => {
                try {
                  const mode = await exportFullBackupJson(state);
                  showToast(mode === 'shared' ? '已调起系统分享保存备份' : '已导出全量 JSON 备份');
                } catch {
                  showToast('导出备份失败');
                }
              }}
            >
              <Download size={16} /> 导出 JSON 备份
            </button>
            <button type="button" className="mp-secondary-btn" style={{ width: '100%', padding: 12 }} onClick={() => importBackupRef.current?.click()}>
              <Upload size={16} /> 从备份文件恢复
            </button>
            <button type="button" className="mp-secondary-btn" style={{ width: '100%', padding: 12, color: '#ef4444' }} onClick={resetAll}>
              <RotateCcw size={16} /> 重置为演示初始数据
            </button>
          </div>
        </div>
      </div>
    );
  }

  // About screen
  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">关于应用</div>
        <div className="mp-nav-side right" />
      </div>
      <div className="mp-scroll no-tabs" style={{ paddingTop: 22, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', marginBottom: 12 }}>
          <div className="mp-brand-logo mp-brand-logo-lg">
            <span style={{ color: '#fff', fontSize: 30, fontWeight: 900 }}>M/</span>
          </div>
        </div>
        <h3 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Markdown Pro</h3>
        <p style={{ margin: '4px 0 18px', fontSize: 13, color: 'var(--mp-text-secondary)' }}>
          版本 v{__APP_VERSION__} · 本地优先 · 离线可用
        </p>
        <div className="mp-setting-group" style={{ textAlign: 'left' }}>
          <div className="mp-setting-row"><span className="mp-setting-row-label">渲染内核</span><span>marked + KaTeX + Mermaid</span></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">安全沙箱</span><span>DOMPurify + CSS 作用域隔离</span></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">主题许可</span><span>12 款内置主题均为原创 MIT-Safe</span></div>
          <div className="mp-setting-row"><span className="mp-setting-row-label">开源组件</span><span>React · Vite · highlight.js · JSZip</span></div>
        </div>
      </div>
    </div>
  );
};
