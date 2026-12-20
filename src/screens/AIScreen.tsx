import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Sparkles,
  Send,
  Square,
  Plus,
  Trash2,
  Copy,
  FilePlus2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Database,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  buildRagMessages,
  callOpenAICompatibleChat,
  fetchProviderModels,
  getProviderApiKey,
  isValidBaseUrl,
  maskApiKey,
  PROVIDER_PRESETS,
  retrieveRelevantChunks,
  setProviderApiKey,
  testProviderConnection,
} from '../engine/aiEngine';
import { formatRelativeTime } from '../utils/format';

export const AIScreen: React.FC = () => {
  const {
    state,
    pop,
    openDoc,
    createDoc,
    updateSettings,
    addAIProvider,
    updateAIProvider,
    deleteAIProvider,
    addAIMessage,
    clearAIMessages,
    addAIUsageLog,
    clearAIUsageLogs,
    addAIPromptTemplate,
    deleteAIPromptTemplate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'chat' | 'providers' | 'templates' | 'privacy'>('chat');

  // Chat / RAG state
  const [input, setInput] = useState('');
  const [ragScope, setRagScope] = useState<'off' | 'vault' | 'all'>('all');
  const [streamingText, setStreamingText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [chatError, setChatError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  // Provider form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formVendor, setFormVendor] = useState('OpenAI Compatible');
  const [formBaseUrl, setFormBaseUrl] = useState('https://api.deepseek.com/v1');
  const [formModel, setFormModel] = useState('deepseek-chat');
  const [formKey, setFormKey] = useState('');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, { ok: boolean; message: string }>>({});

  // Custom prompt template form
  const [tplName, setTplName] = useState('');
  const [tplPrompt, setTplPrompt] = useState('');

  const activeProvider = useMemo(
    () =>
      state.aiProviders.find((p) => p.id === state.settings.activeAIProviderId && p.enabled) ||
      state.aiProviders.find((p) => p.enabled) ||
      null,
    [state.aiProviders, state.settings.activeAIProviderId]
  );

  const handleSend = async () => {
    const q = input.trim();
    if (!q || generating) return;
    setChatError('');

    if (!state.settings.allowRemoteAI) {
      setChatError('已关闭「允许使用远程 AI」，请先在「历史与隐私」中开启。');
      return;
    }
    if (!activeProvider) {
      setChatError('尚未配置 AI 服务商，请先前往「服务商」标签页添加。');
      setTab('providers');
      return;
    }

    const useRag = ragScope !== 'off' && state.settings.allowSendRagChunks;
    const chunks = useRag
      ? retrieveRelevantChunks(q, state.docs, {
          scope: ragScope === 'vault' ? 'vault' : 'all',
          vaultId: state.activeVaultId,
          topK: 5,
        })
      : [];

    const messages = useRag
      ? buildRagMessages(q, chunks)
      : [
          { role: 'system' as const, content: '你是 Markdown Pro 的专业写作与知识管理助手，请使用清晰简洁的 Markdown 回答。' },
          { role: 'user' as const, content: q },
        ];

    const sources = chunks.map((c) => ({
      docId: c.docId,
      docTitle: c.docTitle,
      heading: c.heading,
      snippet: c.text.slice(0, 90),
    }));

    addAIMessage({ role: 'user', content: q });
    setInput('');
    setStreamingText('');
    setGenerating(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await callOpenAICompatibleChat({
        provider: activeProvider,
        messages,
        stream: true,
        signal: ctrl.signal,
        onToken: (acc) => setStreamingText(acc),
      });
      addAIMessage({
        role: 'assistant',
        content: res.text,
        sources: sources.length > 0 ? sources : undefined,
      });
      addAIUsageLog({
        providerName: activeProvider.name,
        model: activeProvider.defaultModel,
        feature: useRag ? `知识库问答(${ragScope})` : 'AI 对话',
        durationMs: res.durationMs,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
        totalTokens: res.totalTokens,
        status: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '请求失败';
      setChatError(msg);
      addAIUsageLog({
        providerName: activeProvider.name,
        model: activeProvider.defaultModel,
        feature: useRag ? '知识库问答' : 'AI 对话',
        durationMs: 0,
        status: ctrl.signal.aborted ? 'cancelled' : 'error',
        errorMessage: msg,
      });
    } finally {
      setGenerating(false);
      setStreamingText('');
      abortRef.current = null;
    }
  };

  const handleSaveProvider = () => {
    if (!formName.trim() || !isValidBaseUrl(formBaseUrl) || !formModel.trim()) {
      showToast('请填写有效名称、Base URL 与模型 ID');
      return;
    }
    const created = addAIProvider({
      name: formName.trim(),
      vendor: formVendor.trim() || 'Custom',
      baseUrl: formBaseUrl.trim(),
      protocol: 'openai-compatible',
      defaultModel: formModel.trim(),
      models: [formModel.trim()],
      timeoutSec: 45,
      maxTokens: 2048,
      enabled: true,
    });
    if (formKey.trim()) setProviderApiKey(created.id, formKey.trim());
    setFormName('');
    setFormKey('');
    setShowAddForm(false);
  };

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}><ChevronLeft size={22} /></button>
        </div>
        <div className="mp-nav-title"><Sparkles size={16} color="#7c5df7" /> AI 智能中心</div>
        <div className="mp-nav-side right" />
      </div>

      <div style={{ padding: '8px 12px 4px', background: 'var(--mp-surface)', flexShrink: 0 }}>
        <div className="mp-segmented" style={{ marginBottom: 4 }}>
          <button type="button" className={`mp-seg-btn ${tab === 'chat' ? 'active-blue' : ''}`} onClick={() => setTab('chat')}>问答</button>
          <button type="button" className={`mp-seg-btn ${tab === 'providers' ? 'active-blue' : ''}`} onClick={() => setTab('providers')}>服务商</button>
          <button type="button" className={`mp-seg-btn ${tab === 'templates' ? 'active-blue' : ''}`} onClick={() => setTab('templates')}>提示词</button>
          <button type="button" className={`mp-seg-btn ${tab === 'privacy' ? 'active-blue' : ''}`} onClick={() => setTab('privacy')}>历史与隐私</button>
        </div>
      </div>

      {tab === 'chat' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {/* Pre-send Privacy & RAG Scope Bar */}
          <div style={{ padding: '7px 12px', background: 'var(--mp-bg)', borderBottom: '1px solid var(--mp-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexShrink: 0 }}>
            <div style={{ fontSize: 11, color: 'var(--mp-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeProvider ? `${activeProvider.name} · ${activeProvider.defaultModel}` : '未配置服务商'}
            </div>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              {[
                { id: 'off', label: '纯对话' },
                { id: 'vault', label: '当前空间' },
                { id: 'all', label: '全库RAG' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`mp-pill ${ragScope === s.id ? 'active' : ''}`}
                  style={{ fontSize: 10.5, padding: '3px 8px' }}
                  onClick={() => setRagScope(s.id as typeof ragScope)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mp-scroll no-tabs" style={{ paddingTop: 12, paddingBottom: 16 }}>
            {!state.settings.allowRemoteAI && (
              <div className="mp-info-banner" style={{ background: '#fff4e0', color: '#92400e' }}>
                <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                <span>
                  默认保护隐私：远程 AI 当前已关闭。前往「<strong>历史与隐私</strong>」主动开启，并在「<strong>服务商</strong>」配置你的 API Key 后即可使用。
                </span>
              </div>
            )}

            {state.aiMessages.length === 0 && !streamingText && (
              <div className="mp-empty" style={{ padding: '26px 16px' }}>
                <Database size={34} opacity={0.32} />
                <div className="mp-empty-title">向你的个人知识库提问</div>
                <div className="mp-empty-sub">基于本地标题与关键词 RAG 召回片段，引用来源可一键跳转原文</div>
              </div>
            )}

            {state.aiMessages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  marginBottom: 10,
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: msg.role === 'user' ? 'var(--mp-gradient-btn)' : 'var(--mp-surface)',
                  color: msg.role === 'user' ? '#fff' : 'var(--mp-text)',
                  border: msg.role === 'assistant' ? '1px solid var(--mp-border)' : 'none',
                  marginLeft: msg.role === 'user' ? 36 : 0,
                  marginRight: msg.role === 'assistant' ? 20 : 0,
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                }}
              >
                <div>{msg.content}</div>
                {msg.sources && msg.sources.length > 0 && (
                  <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {msg.sources.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        className="mp-badge purple"
                        onClick={() => openDoc(src.docId, 'preview')}
                      >
                        来源：{src.docTitle}
                      </button>
                    ))}
                  </div>
                )}
                {msg.role === 'assistant' && (
                  <div style={{ marginTop: 7, display: 'flex', gap: 8 }}>
                    <button type="button" className="mp-link-btn" style={{ fontSize: 11 }} onClick={() => navigator.clipboard?.writeText(msg.content).then(() => showToast('已复制回答'))}>
                      <Copy size={11} /> 复制
                    </button>
                    <button
                      type="button"
                      className="mp-link-btn"
                      style={{ fontSize: 11 }}
                      onClick={() => {
                        const d = createDoc({ title: 'AI 问答笔记', content: msg.content });
                        openDoc(d.id, 'edit');
                      }}
                    >
                      <FilePlus2 size={11} /> 保存为新笔记
                    </button>
                  </div>
                )}
              </div>
            ))}

            {streamingText && (
              <div style={{ marginBottom: 10, padding: '10px 12px', borderRadius: 14, background: 'var(--mp-surface)', border: '1px solid var(--mp-primary)', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                {streamingText}
                <span style={{ display: 'inline-block', width: 7, height: 14, background: 'var(--mp-primary)', marginLeft: 3, verticalAlign: 'middle' }} />
              </div>
            )}

            {chatError && (
              <div className="mp-info-banner" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>{chatError}</span>
              </div>
            )}
          </div>

          {/* Chat Input Footer */}
          <div style={{ padding: '8px 12px calc(8px + env(safe-area-inset-bottom))', background: 'var(--mp-surface)', borderTop: '1px solid var(--mp-border)', display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !generating && void handleSend()}
              placeholder={ragScope === 'off' ? '输入问题...' : '向知识库提问（仅发送召回片段）...'}
              style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', fontSize: 13.5 }}
            />
            {generating ? (
              <button type="button" className="mp-icon-btn" style={{ background: '#ef4444', color: '#fff', width: 38, height: 38 }} onClick={() => abortRef.current?.abort()} title="停止生成">
                <Square size={15} fill="currentColor" />
              </button>
            ) : (
              <button type="button" className="mp-icon-btn primary-circle" style={{ width: 38, height: 38 }} onClick={() => void handleSend()} title="发送">
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'providers' && (
        <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
          <div className="mp-info-banner">
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>API Key 独立隔离保存在本机沙箱（<strong>不会</strong>写入导出文件、Markdown 文档或备份 JSON）。</span>
          </div>

          <div className="mp-pills" style={{ marginBottom: 12 }}>
            {PROVIDER_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                className="mp-pill"
                onClick={() => {
                  setFormName(preset.name);
                  setFormVendor(preset.vendor);
                  setFormBaseUrl(preset.baseUrl);
                  setFormModel(preset.defaultModel);
                  setShowAddForm(true);
                }}
              >
                + {preset.name}
              </button>
            ))}
          </div>

          <button type="button" className="mp-primary-cta" style={{ marginBottom: 14, height: 40, fontSize: 14 }} onClick={() => setShowAddForm((v) => !v)}>
            <Plus size={16} /> {showAddForm ? '收起表单' : '新增自定义服务商'}
          </button>

          {showAddForm && (
            <div className="mp-setting-group" style={{ padding: 12 }}>
              <input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="服务名称（如 DeepSeek）" style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
              <input value={formBaseUrl} onChange={(e) => setFormBaseUrl(e.target.value)} placeholder="API Base URL（https://.../v1）" style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
              <input value={formModel} onChange={(e) => setFormModel(e.target.value)} placeholder="模型 ID（如 deepseek-chat / gpt-4o-mini）" style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
              <input type="password" value={formKey} onChange={(e) => setFormKey(e.target.value)} placeholder="API Key（本地局域网 Ollama 可留空）" style={{ width: '100%', padding: 9, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 10 }} />
              <button type="button" className="mp-primary-cta" style={{ height: 38, fontSize: 13.5 }} onClick={handleSaveProvider}>保存配置</button>
            </div>
          )}

          <div className="mp-card-list">
            {state.aiProviders.map((p) => {
              const isActive = activeProvider?.id === p.id;
              const tr = testResult[p.id];
              return (
                <div key={p.id} className="mp-setting-group" style={{ padding: 12, marginBottom: 0, borderColor: isActive ? 'var(--mp-primary)' : undefined }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div>
                      <strong style={{ fontSize: 14.5 }}>{p.name}</strong>{' '}
                      {isActive && <span className="mp-badge blue">当前使用</span>}
                      <div style={{ fontSize: 11.5, color: 'var(--mp-text-secondary)', marginTop: 2 }}>
                        {p.defaultModel} · 密钥：{maskApiKey(getProviderApiKey(p.id))}
                      </div>
                    </div>
                    <button type="button" className="mp-icon-btn" onClick={() => deleteAIProvider(p.id, true)}><Trash2 size={15} color="#ef4444" /></button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {!isActive && (
                      <button type="button" className="mp-secondary-btn" style={{ fontSize: 11.5, padding: '5px 9px' }} onClick={() => updateSettings({ activeAIProviderId: p.id })}>设为默认</button>
                    )}
                    <button
                      type="button"
                      className="mp-secondary-btn"
                      style={{ fontSize: 11.5, padding: '5px 9px' }}
                      disabled={testingId === p.id}
                      onClick={async () => {
                        setTestingId(p.id);
                        const res = await testProviderConnection(p);
                        setTestResult((prev) => ({ ...prev, [p.id]: res }));
                        setTestingId(null);
                      }}
                    >
                      {testingId === p.id ? '测试中...' : '测试连接'}
                    </button>
                    <button
                      type="button"
                      className="mp-secondary-btn"
                      style={{ fontSize: 11.5, padding: '5px 9px' }}
                      onClick={async () => {
                        try {
                          const list = await fetchProviderModels(p);
                          if (list.length > 0) {
                            updateAIProvider(p.id, { models: list });
                            showToast(`已拉取 ${list.length} 个可用模型`);
                          }
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : '拉取模型失败');
                        }
                      }}
                    >
                      <RefreshCw size={12} /> 刷新模型
                    </button>
                  </div>
                  {tr && (
                    <div style={{ marginTop: 8, fontSize: 11.5, color: tr.ok ? '#15803d' : '#b91c1c', display: 'flex', alignItems: 'center', gap: 5 }}>
                      {tr.ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                      <span>{tr.message}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
          <div className="mp-setting-group" style={{ padding: 12 }}>
            <input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="新模板名称" style={{ width: '100%', padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8 }} />
            <textarea value={tplPrompt} onChange={(e) => setTplPrompt(e.target.value)} placeholder="提示词内容（支持 {{text}} 变量）" style={{ width: '100%', height: 64, padding: 8, borderRadius: 9, border: '1px solid var(--mp-border-strong)', background: 'var(--mp-bg)', marginBottom: 8, fontSize: 12.5 }} />
            <button
              type="button"
              className="mp-primary-cta"
              style={{ height: 38, fontSize: 13.5 }}
              onClick={() => {
                if (!tplName.trim() || !tplPrompt.trim()) return;
                addAIPromptTemplate({ name: tplName.trim(), category: '自定义', prompt: tplPrompt.trim(), favorite: false });
                setTplName('');
                setTplPrompt('');
              }}
            >
              保存提示词模板
            </button>
          </div>

          <div className="mp-card-list">
            {state.aiPromptTemplates.map((t) => (
              <div key={t.id} className="mp-row-card">
                <div className="mp-row-main">
                  <div className="mp-row-title">{t.name} <span className="mp-badge gray">{t.category}</span></div>
                  <div className="mp-row-sub">{t.prompt.replace(/\n/g, ' ')}</div>
                </div>
                {!t.isBuiltin && (
                  <button type="button" className="mp-icon-btn" onClick={() => deleteAIPromptTemplate(t.id)}><Trash2 size={14} color="#ef4444" /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
          <div className="mp-section-head"><h3>远程 AI 隐私开关</h3></div>
          <div className="mp-setting-group">
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">允许使用远程 AI</div><div className="mp-setting-row-sub">关闭后拦截一切外部模型请求</div></div>
              <button type="button" className={`mp-switch ${state.settings.allowRemoteAI ? 'on' : ''}`} onClick={() => updateSettings({ allowRemoteAI: !state.settings.allowRemoteAI })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">允许发送知识库 RAG 片段</div><div className="mp-setting-row-sub">仅发送命中的少量相关段落</div></div>
              <button type="button" className={`mp-switch ${state.settings.allowSendRagChunks ? 'on' : ''}`} onClick={() => updateSettings({ allowSendRagChunks: !state.settings.allowSendRagChunks })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">允许发送整篇文档</div><div className="mp-setting-row-sub">用于整篇总结与分析</div></div>
              <button type="button" className={`mp-switch ${state.settings.allowSendFullDoc ? 'on' : ''}`} onClick={() => updateSettings({ allowSendFullDoc: !state.settings.allowSendFullDoc })} />
            </div>
            <div className="mp-setting-row">
              <div><div className="mp-setting-row-label">允许发送选中文本</div><div className="mp-setting-row-sub">用于编辑器润色 / 改写 / 翻译</div></div>
              <button type="button" className={`mp-switch ${state.settings.allowSendSelection ? 'on' : ''}`} onClick={() => updateSettings({ allowSendSelection: !state.settings.allowSendSelection })} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button type="button" className="mp-secondary-btn" style={{ flex: 1 }} onClick={clearAIMessages}>清空对话 ({state.aiMessages.length})</button>
            <button type="button" className="mp-secondary-btn" style={{ flex: 1 }} onClick={clearAIUsageLogs}>清空用量记录 ({state.aiUsageLogs.length})</button>
          </div>

          <div className="mp-section-head"><h3>请求与用量记录</h3></div>
          {state.aiUsageLogs.length === 0 ? (
            <div className="mp-empty" style={{ padding: 20 }}>暂无调用记录</div>
          ) : (
            <div className="mp-card-list">
              {state.aiUsageLogs.map((u) => (
                <div key={u.id} className="mp-row-card" style={{ padding: '10px 12px' }}>
                  <div className="mp-row-main">
                    <div className="mp-row-title" style={{ fontSize: 13 }}>{u.feature} · {u.model}</div>
                    <div className="mp-row-sub">
                      {formatRelativeTime(u.timestamp)} · {u.durationMs}ms · Tokens: {u.totalTokens ?? '未知'}
                    </div>
                  </div>
                  <span className={`mp-badge ${u.status === 'success' ? 'green' : 'orange'}`}>
                    {u.status === 'success' ? '成功' : u.status === 'cancelled' ? '取消' : '失败'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
