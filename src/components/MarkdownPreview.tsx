import React, { useEffect, useMemo, useRef } from 'react';
import mermaid from 'mermaid';
import { MarkdownTheme } from '../types';
import { renderMarkdownToHtml } from '../engine/markdownEngine';
import { useApp } from '../store/AppContext';

let mermaidReady = false;
function ensureMermaid(dark: boolean) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: dark ? 'dark' : 'default',
  });
  mermaidReady = true;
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

  const html = useMemo(
    () =>
      renderMarkdownToHtml(content, {
        enableLatex: state.settings.enableLatex,
        enableMermaid: state.settings.enableMermaid,
        sanitizeHtml: state.settings.sanitizeHtml,
      }),
    [content, state.settings.enableLatex, state.settings.enableMermaid, state.settings.sanitizeHtml]
  );

  // Scoped theme CSS using a unique class prefix so it never escapes the preview pane
  const scopedThemeCss = useMemo(() => {
    const scope = `.mp-theme-scope-${theme.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    return theme.css.replace(/\.mp-md-render/g, `${scope} .mp-md-render`);
  }, [theme.css, theme.id]);

  // Render Mermaid diagrams asynchronously inside container
  useEffect(() => {
    if (!state.settings.enableMermaid || !containerRef.current) return;
    const boxes = containerRef.current.querySelectorAll<HTMLElement>('.mp-mermaid-box[data-mermaid]');
    if (!boxes.length) return;

    ensureMermaid(theme.appearance === 'dark');
    if (!mermaidReady) return;

    let cancelled = false;
    boxes.forEach(async (box, idx) => {
      const code = decodeURIComponent(box.dataset.mermaid || '');
      if (!code) return;
      try {
        const id = `mp_mermaid_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) {
          box.innerHTML = svg;
          box.style.background = theme.appearance === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(248,250,252,0.95)';
        }
      } catch {
        // Keep clean fallback text on syntax error
      }
    });
    return () => {
      cancelled = true;
    };
  }, [html, theme.appearance, state.settings.enableMermaid]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const copyBtn = target.closest('.mp-code-copy-btn') as HTMLElement | null;
    if (copyBtn) {
      e.preventDefault();
      const raw = decodeURIComponent(copyBtn.dataset.copyCode || '');
      navigator.clipboard?.writeText(raw).then(() => showToast('代码已复制到剪贴板'));
      return;
    }
    const wiki = target.closest('.mp-wikilink') as HTMLElement | null;
    if (wiki) {
      e.preventDefault();
      onOpenWikiLink?.(wiki.dataset.wikilink || '');
      return;
    }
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
    </div>
  );
};
