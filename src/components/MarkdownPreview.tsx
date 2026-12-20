import React, { useEffect, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { X, Copy } from 'lucide-react';
import { MarkdownTheme } from '../types';
import { renderMarkdownToHtml } from '../engine/markdownEngine';
import { useApp } from '../store/AppContext';
import { exportBinaryBlob, exportTextFile } from '../services/nativeBridge';

function initMermaid(dark: boolean) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: dark ? 'dark' : 'default',
  });
}

async function svgStringToPngBlob(svgStr: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(400, img.width * scale);
      canvas.height = Math.max(240, img.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG 转换失败'));
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('SVG 渲染失败'));
    };
    img.src = url;
  });
}

interface MarkdownPreviewProps {
  content: string;
  theme: MarkdownTheme;
  onToggleTask?: (taskIndex: number) => void;
  onOpenWikiLink?: (target: string) => void;
  fontSize?: number;
  lineHeight?: number;
  compact?: boolean;
}

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  content,
  theme,
  onToggleTask,
  onOpenWikiLink,
  fontSize,
  lineHeight,
  compact = false,
}) => {
  const { state, setLightboxUrl, showToast } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgCacheRef = useRef<Map<string, string>>(new Map());

  const [zoomSvg, setZoomSvg] = useState<string | null>(null);
  const [fullCode, setFullCode] = useState<{ code: string; lang: string } | null>(null);

  const html = useMemo(
    () =>
      renderMarkdownToHtml(content, {
        enableLatex: state.settings.enableLatex,
        enableMermaid: state.settings.enableMermaid,
        sanitizeHtml: state.settings.sanitizeHtml,
        codeLineNumbers: compact ? false : state.settings.codeLineNumbers,
        codeWordWrap: state.settings.codeWordWrap,
      }),
    [
      content,
      compact,
      state.settings.enableLatex,
      state.settings.enableMermaid,
      state.settings.sanitizeHtml,
      state.settings.codeLineNumbers,
      state.settings.codeWordWrap,
    ]
  );

  const scopedThemeCss = useMemo(() => {
    const scope = `.mp-theme-scope-${theme.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    return theme.css.replace(/\.mp-md-render/g, `${scope} .mp-md-render`);
  }, [theme.css, theme.id]);

  // Render Mermaid diagrams asynchronously inside container
  useEffect(() => {
    if (!state.settings.enableMermaid || !containerRef.current) return;
    const boxes = containerRef.current.querySelectorAll<HTMLElement>('.mp-mermaid-box[data-mermaid]');
    if (!boxes.length) return;

    initMermaid(theme.appearance === 'dark');
    let cancelled = false;

    boxes.forEach(async (box, idx) => {
      const encoded = box.dataset.mermaid || '';
      const code = decodeURIComponent(encoded);
      if (!code) return;
      try {
        const id = `mp_mermaid_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) {
          svgCacheRef.current.set(encoded, svg);
          box.innerHTML = svg;
          box.style.background = theme.appearance === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(248,250,252,0.95)';
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Mermaid 语法错误';
          box.innerHTML = `<div class="mp-mermaid-error">Mermaid 渲染失败：${msg}</div>`;
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [html, theme.appearance, state.settings.enableMermaid]);

  const handleClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    // Code copy (pure code without line numbers)
    const copyBtn = target.closest('[data-copy-code]') as HTMLElement | null;
    if (copyBtn) {
      e.preventDefault();
      const raw = decodeURIComponent(copyBtn.dataset.copyCode || '');
      navigator.clipboard?.writeText(raw).then(() => showToast('已复制纯净代码（不含行号）'));
      return;
    }

    // Code fold / unfold toggle
    const toggleBtn = target.closest('[data-code-toggle]') as HTMLElement | null;
    if (toggleBtn) {
      e.preventDefault();
      const card = toggleBtn.closest('.mp-code-card');
      const body = card?.querySelector('.mp-code-body') as HTMLElement | null;
      if (body) {
        const collapsed = body.style.display === 'none';
        body.style.display = collapsed ? 'flex' : 'none';
        toggleBtn.textContent = collapsed ? '折叠' : '展开';
      }
      return;
    }

    // Fullscreen code modal
    const fullBtn = target.closest('[data-code-full]') as HTMLElement | null;
    if (fullBtn) {
      e.preventDefault();
      setFullCode({
        code: decodeURIComponent(fullBtn.dataset.codeFull || ''),
        lang: fullBtn.dataset.codeFullLang || 'text',
      });
      return;
    }

    // Mermaid Zoom
    const mzBtn = target.closest('[data-mermaid-zoom]') as HTMLElement | null;
    if (mzBtn) {
      e.preventDefault();
      const svg = svgCacheRef.current.get(mzBtn.dataset.mermaidZoom || '');
      if (svg) setZoomSvg(svg);
      else showToast('图表尚未完成渲染');
      return;
    }

    // Mermaid Export SVG
    const msBtn = target.closest('[data-mermaid-svg]') as HTMLElement | null;
    if (msBtn) {
      e.preventDefault();
      const svg = svgCacheRef.current.get(msBtn.dataset.mermaidSvg || '');
      if (!svg) return showToast('图表尚未完成渲染');
      await exportTextFile('diagram.svg', svg, 'image/svg+xml;charset=utf-8');
      showToast('已导出 Mermaid SVG');
      return;
    }

    // Mermaid Export PNG
    const mpBtn = target.closest('[data-mermaid-png]') as HTMLElement | null;
    if (mpBtn) {
      e.preventDefault();
      const svg = svgCacheRef.current.get(mpBtn.dataset.mermaidPng || '');
      if (!svg) return showToast('图表尚未完成渲染');
      try {
        const blob = await svgStringToPngBlob(svg);
        await exportBinaryBlob('diagram.png', blob);
        showToast('已导出 Mermaid PNG');
      } catch {
        showToast('PNG 导出失败');
      }
      return;
    }

    // Wiki link click
    const wiki = target.closest('.mp-wikilink') as HTMLElement | null;
    if (wiki) {
      e.preventDefault();
      onOpenWikiLink?.(wiki.dataset.wikilink || '');
      return;
    }

    // Image lightbox zoom
    if (target.tagName === 'IMG') {
      const img = target as HTMLImageElement;
      setLightboxUrl(img.src);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLDivElement>) => {
    const target = e.target as HTMLInputElement;
    if (target.type === 'checkbox' && target.dataset.taskIndex !== undefined) {
      onToggleTask?.(Number(target.dataset.taskIndex));
    }
  };

  const scopeClass = `mp-theme-scope-${theme.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const custom = state.settings.customColors || {};

  return (
    <div
      className={scopeClass}
      style={{
        background: custom.bg || theme.previewColors.bg,
        color: custom.text || theme.previewColors.text,
        minHeight: '100%',
        padding: compact ? '10px 12px' : '14px 18px 42px',
      }}
    >
      <style>{scopedThemeCss}</style>
      <div
        ref={containerRef}
        className="mp-md-render"
        style={{
          fontSize: `${fontSize ?? state.settings.fontSize}px`,
          lineHeight: lineHeight ?? state.settings.lineHeight,
          background: 'transparent',
          maxWidth:
            state.settings.contentWidth === 'narrow'
              ? 620
              : state.settings.contentWidth === 'wide'
                ? '100%'
                : 780,
          margin: '0 auto',
        }}
        onClick={handleClick}
        onChange={handleChange}
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {/* Fullscreen Code Modal */}
      {fullCode && (
        <div className="mp-lightbox" onClick={() => setFullCode(null)} style={{ cursor: 'default', flexDirection: 'column' }}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '94vw',
              maxHeight: '84vh',
              background: '#1e2235',
              borderRadius: 16,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0' }}>
              <strong>{fullCode.lang} 全屏查看</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="mp-mini-action"
                  onClick={() => navigator.clipboard?.writeText(fullCode.code).then(() => showToast('已复制代码'))}
                >
                  <Copy size={12} /> 复制
                </button>
                <button type="button" onClick={() => setFullCode(null)} style={{ color: '#e2e8f0' }}><X size={18} /></button>
              </div>
            </div>
            <pre style={{ margin: 0, padding: 14, color: '#e2e8f0', overflow: 'auto', fontSize: 12.5, lineHeight: 1.6, fontFamily: 'var(--mp-font-mono)' }}>
              {fullCode.code}
            </pre>
          </div>
        </div>
      )}

      {/* Mermaid Zoom Modal */}
      {zoomSvg && (
        <div className="mp-lightbox" onClick={() => setZoomSvg(null)} style={{ cursor: 'zoom-out' }}>
          <div
            style={{
              maxWidth: '94vw',
              maxHeight: '88vh',
              overflow: 'auto',
              background: '#fff',
              padding: 18,
              borderRadius: 16,
              boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
            }}
            dangerouslySetInnerHTML={{ __html: zoomSvg }}
          />
        </div>
      )}
    </div>
  );
};
