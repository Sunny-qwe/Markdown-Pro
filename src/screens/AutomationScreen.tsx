import React, { useState } from 'react';
import {
  ChevronLeft,
  Inbox,
  Zap,
  History,
  Smartphone,
  Play,
  Copy,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Plus,
  FileText,
  Keyboard,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatRelativeTime } from '../utils/format';

const URL_EXAMPLES = [
  { label: '新建笔记', url: 'markdownpro://new?title=灵感速记' },
  { label: '今日每日笔记', url: 'markdownpro://today' },
  { label: '快速捕获到收集箱', url: 'markdownpro://capture?text=一条快捷指令捕获的想法&title=速记' },
  { label: '打开全局搜索', url: 'markdownpro://search?query=主题' },
  { label: '打开收集箱', url: 'markdownpro://inbox' },
  { label: '打开 AI 助手', url: 'markdownpro://ai' },
];

const SHORTCUTS_LIST = [
  { keys: '⌘ + N', desc: '新建 Markdown 文档' },
  { keys: '⌘ + K', desc: '打开全局命令面板' },
  { keys: '⌘ + P', desc: '切换编辑 / 实时预览' },
  { keys: '⌘ + S', desc: '立即保存当前文档' },
  { keys: '⌘ + F', desc: '文档内查找与替换' },
  { keys: '⌘ + Shift + D', desc: '打开今日每日笔记' },
];

export const AutomationScreen: React.FC<{ initialTab?: string }> = ({ initialTab }) => {
  const {
    state,
    pop,
    openDoc,
    updateDoc,
    deleteDocToTrash,
    updateSettings,
    captureToInbox,
    handleDeepLinkUrl,
    addAutomationRule,
    updateAutomationRule,
    deleteAutomationRule,
    runAutomationRuleNow,
    clearAutomationTasks,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'inbox' | 'rules' | 'tasks' | 'system'>(
    initialTab === 'rules' || initialTab === 'tasks' || initialTab === 'system' ? initialTab : 'inbox'
  );

  // Quick capture form
  const [capTitle, setCapTitle] = useState('');
  const [capUrl, setCapUrl] = useState('');
  const [capText, setCapText] = useState('');

  // New rule form
  const [showAddRule, setShowAddRule] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleTag, setRuleTag] = useState('待整理');

  const inboxDocs = state.docs.filter((d) => !d.deletedAt && (d.status === 'inbox' || d.tags.includes('收集箱')));

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side"><button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button></div>
        <div className="mp-nav-title">系统集成与自动化</div>
        <div className="mp-nav-side right" />
      </div>

      <div style={{ padding: '8px 12px 4px', background: 'var(--mp-surface)', flexShrink: 0 }}>
        <div className="mp-segmented" style={{ marginBottom: 4 }}>
          <button type="button" className={`mp-seg-btn ${tab === 'inbox' ? 'active-blue' : ''}`} onClick={() => setTab('inbox')}>
            <Inbox size={13} /> 收集箱
          </button>
          <button type="button" className={`mp-seg-btn ${tab === 'rules' ? 'active-blue' : ''}`} onClick={() => setTab('rules')}>
            <Zap size={13} /> 规则
          </button>
          <button type="button" className={`mp-seg-btn ${tab === 'tasks' ? 'active-blue' : ''}`} onClick={() => setTab('tasks')}>
            <History size={13} /> 任务
          </button>
          <button type="button" className={`mp-seg-btn ${tab === 'system' ? 'active-blue' : ''}`} onClick={() => setTab('system')}>
            <Smartphone size={13} /> iOS 集成
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        {tab === 'inbox' && (
          <>
            <div className="mp-setting-group" style={{ padding: 12 }}>
              <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>快速捕获到收集箱</strong>
              <input value={capTitle} onChange={(e) => setCapTitle(e.target.value)} placeholder="标题（可选）" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 7, fontSize: 13 }} />
              <input value={capUrl} onChange={(e) => setCapUrl(e.target.value)} placeholder="来源网址 URL（可选）" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 7, fontSize: 13 }} />
              <textarea value={capText} onChange={(e) => setCapText(e.target.value)} placeholder="输入灵感、摘录或待整理文本..." style={{ width: '100%', height: 68, padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8, fontSize: 13 }} />
              <button
                type="button"
                className="mp-primary-cta"
                style={{ height: 38, fontSize: 13.5 }}
                onClick={() => {
                  if (!capText.trim() && !capUrl.trim()) {
                    showToast('请输入内容或网址');
                    return;
                  }
                  captureToInbox({ title: capTitle, url: capUrl, text: capText, source: '应用内快速捕获' });
                  setCapTitle('');
                  setCapUrl('');
                  setCapText('');
                }}
              >
                保存到收集箱
              </button>
            </div>

            <div className="mp-section-head">
              <h3>待整理项目 ({inboxDocs.length})</h3>
            </div>
            {inboxDocs.length === 0 ? (
              <div className="mp-empty" style={{ padding: 24 }}>
                <Inbox size={36} opacity={0.32} />
                <div className="mp-empty-title">收集箱已清空</div>
                <div className="mp-empty-sub">通过快捷指令或 markdownpro://capture 收集的内容会出现在这里</div>
              </div>
            ) : (
              <div className="mp-card-list">
                {inboxDocs.map((d) => (
                  <div key={d.id} className="mp-row-card">
                    <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}><FileText size={18} /></span>
                    <div className="mp-row-main" style={{ cursor: 'pointer' }} onClick={() => openDoc(d.id, 'edit')}>
                      <div className="mp-row-title">{d.title}</div>
                      <div className="mp-row-sub">{formatRelativeTime(d.createdAt)} · {d.wordCount} 字</div>
                    </div>
                    <button type="button" className="mp-secondary-btn" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => { updateDoc(d.id, { status: 'done', tags: d.tags.filter((t) => t !== '收集箱') }); showToast('已移出收集箱'); }}>
                      完成
                    </button>
                    <button type="button" className="mp-icon-btn" style={{ width: 28, height: 28 }} onClick={() => deleteDocToTrash(d.id)}>
                      <Trash2 size={14} color="#ef4444" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'rules' && (
          <>
            <div className="mp-setting-group">
              <div className="mp-setting-row">
                <div>
                  <div className="mp-setting-row-label">自动化规则总开关</div>
                  <div className="mp-setting-row-sub">默认关闭；开启后仍遵循隐私与确认机制</div>
                </div>
                <button type="button" className={`mp-switch ${state.settings.automationEnabled ? 'on' : ''}`} onClick={() => updateSettings({ automationEnabled: !state.settings.automationEnabled })} />
              </div>
            </div>

            <button type="button" className="mp-primary-cta" style={{ height: 38, fontSize: 13.5, marginBottom: 12 }} onClick={() => setShowAddRule((v) => !v)}>
              <Plus size={15} /> {showAddRule ? '收起表单' : '新建标签规则'}
            </button>

            {showAddRule && (
              <div className="mp-setting-group" style={{ padding: 12 }}>
                <input value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="规则名称" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
                <input value={ruleTag} onChange={(e) => setRuleTag(e.target.value)} placeholder="要自动追加的标签" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
                <button
                  type="button"
                  className="mp-primary-cta"
                  style={{ height: 36, fontSize: 13 }}
                  onClick={() => {
                    if (!ruleName.trim()) return;
                    addAutomationRule({ name: ruleName.trim(), trigger: 'manual', action: 'add-tag', targetTag: ruleTag.trim() || '收集箱', enabled: false, requireConfirm: true });
                    setRuleName('');
                    setShowAddRule(false);
                  }}
                >
                  保存规则（默认关闭）
                </button>
              </div>
            )}

            <div className="mp-card-list">
              {state.automationRules.map((rule) => (
                <div key={rule.id} className="mp-setting-group" style={{ padding: 12, marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ fontSize: 13.5 }}>{rule.name}</strong>
                    <button type="button" className={`mp-switch ${rule.enabled ? 'on' : ''}`} onClick={() => updateAutomationRule(rule.id, { enabled: !rule.enabled })} />
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--mp-text-secondary)', marginBottom: 8 }}>
                    触发：{rule.trigger} · 动作：{rule.action}
                    {rule.lastRunAt ? ` · 上次：${formatRelativeTime(rule.lastRunAt)}` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="mp-secondary-btn" style={{ fontSize: 11.5, padding: '5px 10px' }} onClick={() => runAutomationRuleNow(rule.id)}>
                      <Play size={12} /> 立即运行
                    </button>
                    <button type="button" className="mp-icon-btn" style={{ width: 28, height: 28 }} onClick={() => deleteAutomationRule(rule.id)}>
                      <Trash2 size={13} color="#ef4444" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'tasks' && (
          <>
            <div className="mp-section-head">
              <h3>执行记录 ({state.automationTasks.length})</h3>
              {state.automationTasks.length > 0 && (
                <button type="button" className="mp-link-btn" onClick={clearAutomationTasks}>
                  <Trash2 size={13} /> 清空记录
                </button>
              )}
            </div>
            {state.automationTasks.length === 0 ? (
              <div className="mp-empty" style={{ padding: 24 }}>暂无任务执行记录，清理记录不影响笔记</div>
            ) : (
              <div className="mp-card-list">
                {state.automationTasks.map((t) => (
                  <div key={t.id} className="mp-row-card" style={{ padding: '10px 12px' }}>
                    {t.status === 'success' ? <CheckCircle2 size={18} color="#22c55e" /> : <AlertTriangle size={18} color="#f59e0b" />}
                    <div className="mp-row-main">
                      <div className="mp-row-title" style={{ fontSize: 13 }}>{t.name}</div>
                      <div className="mp-row-sub">{formatRelativeTime(t.createdAt)} · {t.source} · {t.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'system' && (
          <>
            <div className="mp-section-head"><h3>URL Scheme（可直接用于快捷指令）</h3></div>
            <div className="mp-card-list">
              {URL_EXAMPLES.map((ex) => (
                <div key={ex.url} className="mp-setting-group" style={{ padding: 11, marginBottom: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>{ex.label}</div>
                  <code style={{ fontSize: 11, color: 'var(--mp-primary)', wordBreak: 'break-all', display: 'block', marginBottom: 7 }}>
                    {ex.url}
                  </code>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="mp-secondary-btn" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => navigator.clipboard?.writeText(ex.url).then(() => showToast('已复制 URL Scheme'))}>
                      <Copy size={11} /> 复制
                    </button>
                    <button type="button" className="mp-secondary-btn" style={{ fontSize: 11, padding: '4px 8px', background: '#edf2ff', color: 'var(--mp-primary-deep)' }} onClick={() => handleDeepLinkUrl(ex.url)}>
                      <Play size={11} /> 立即测试
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mp-section-head" style={{ marginTop: 14 }}><h3><Keyboard size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />外接键盘快捷键</h3></div>
            <div className="mp-setting-group">
              {SHORTCUTS_LIST.map((sc) => (
                <div key={sc.keys} className="mp-setting-row">
                  <span className="mp-setting-row-label" style={{ fontSize: 13 }}>{sc.desc}</span>
                  <code className="mp-badge gray">{sc.keys}</code>
                </div>
              ))}
            </div>

            <div className="mp-section-head" style={{ marginTop: 14 }}><h3>自签环境能力状态</h3></div>
            <div className="mp-setting-group">
              <div className="mp-setting-row"><span className="mp-setting-row-label">markdownpro:// Deep Link</span><span className="mp-badge green">已支持</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">快捷指令「打开 URL」调用</span><span className="mp-badge green">已支持</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">文件 App 访问 (UIFileSharing)</span><span className="mp-badge green">已支持</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">Widget / Share Extension / App Groups</span><span className="mp-badge orange">受自签证书限制</span></div>
              <div className="mp-setting-row"><span className="mp-setting-row-label">Core Spotlight / Universal Links</span><span className="mp-badge orange">受签名/域名限制</span></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
