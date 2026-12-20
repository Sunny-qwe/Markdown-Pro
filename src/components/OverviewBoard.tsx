import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Zap,
  Palette,
  FileCode2,
  BookOpen,
  Search,
  Share2,
  ShieldCheck,
  Cloud,
  Plus,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { StatusBar } from './StatusBar';
import { BottomTabBar } from './BottomTabBar';
import { useApp } from '../store/AppContext';
import { FilesScreen } from '../screens/FilesScreen';
import { FavoritesScreen } from '../screens/FavoritesScreen';
import { VaultsScreen } from '../screens/VaultsScreen';
import { KnowledgeGraphScreen } from '../screens/KnowledgeGraphScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { SettingsScreen, SettingsAppearanceScreen } from '../screens/SettingsScreen';
import { ThemeCenterScreen, ThemeImportScreen } from '../screens/ThemeCenterScreen';
import { TabId } from '../types';

const OVERVIEW_SCREENS: Array<{ key: string; label: string; tab?: TabId; fab?: boolean }> = [
  { key: 'files', label: '1. 文件首页', tab: 'files', fab: true },
  { key: 'editor', label: '2. Markdown 编辑器' },
  { key: 'preview', label: '3. 实时预览' },
  { key: 'new-sheet', label: '4. 新建文档', tab: 'files' },
  { key: 'favorites', label: '5. 收藏', tab: 'favorites' },
  { key: 'vaults', label: '6. 知识库', tab: 'vaults' },
  { key: 'knowledge-graph', label: '7. 知识图谱' },
  { key: 'search', label: '8. 全局搜索', tab: 'search' },
  { key: 'settings', label: '9. 设置中心', tab: 'settings' },
  { key: 'theme-center', label: '10. 主题中心 (内置 + Typora)' },
  { key: 'theme-import', label: '11. 导入 Typora 主题' },
  { key: 'settings-appearance', label: '12. 编辑器设置' },
];

const MiniScaledFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / 371);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={hostRef} className="mp-mini-iphone-inner">
      <div className="mp-mini-scale" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
};

const MiniEditorSnapshot: React.FC = () => (
  <div className="mp-app-viewport" style={{ height: '100%' }}>
    <StatusBar white />
    <div className="mp-nav-bar">
      <div className="mp-nav-side"><span style={{ fontSize: 18 }}>‹</span></div>
      <div className="mp-nav-title" style={{ fontSize: 14 }}>Markdown 使用指南 ⌄</div>
      <div className="mp-nav-side right" style={{ fontSize: 12, color: '#68708a' }}>↺ ↻ ◉</div>
    </div>
    <div style={{ padding: '8px 16px 4px', background: '#fff' }}>
      <div className="mp-segmented" style={{ marginBottom: 4 }}>
        <div className="mp-seg-btn active-blue">编辑</div>
        <div className="mp-seg-btn">预览</div>
      </div>
    </div>
    <div style={{ flex: 1, display: 'flex', background: '#fff', fontFamily: 'var(--mp-font-mono)', fontSize: 15, lineHeight: 1.75, padding: '8px 12px' }}>
      <div style={{ width: 26, color: '#9ca3af', textAlign: 'right', paddingRight: 10 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <div key={n}>{n}</div>)}
      </div>
      <div style={{ flex: 1, color: '#1f2937' }}>
        <div style={{ fontWeight: 800 }}><span style={{ color: '#5b7cfa' }}>#</span> Markdown Pro</div>
        <div>&nbsp;</div>
        <div>让写作更简单！</div>
        <div>&nbsp;</div>
        <div style={{ fontWeight: 800 }}><span style={{ color: '#5b7cfa' }}>##</span> 核心功能</div>
        <div><span style={{ color: '#7c5df7' }}>-</span> 实时预览</div>
        <div><span style={{ color: '#7c5df7' }}>-</span> 多种主题</div>
        <div><span style={{ color: '#7c5df7' }}>-</span> 知识库管理</div>
      </div>
    </div>
    <div className="mp-format-bar" style={{ justifyContent: 'space-around' }}>
      {['H', 'B', 'I', '“”', '🔗', '🖼', '≡', '</>'].map((t) => (
        <span key={t} style={{ fontWeight: 700, fontSize: 13 }}>{t}</span>
      ))}
    </div>
    <div className="mp-sim-keyboard" style={{ paddingBottom: 18 }}>
      <div className="mp-kb-row">{'qwertyuiop'.split('').map((k) => <div key={k} className="mp-kb-key">{k}</div>)}</div>
      <div className="mp-kb-row" style={{ padding: '0 14px' }}>{'asdfghjkl'.split('').map((k) => <div key={k} className="mp-kb-key">{k}</div>)}</div>
      <div className="mp-kb-row"><div className="mp-kb-key special">⇧</div>{'zxcvbnm'.split('').map((k) => <div key={k} className="mp-kb-key">{k}</div>)}<div className="mp-kb-key special">⌫</div></div>
      <div className="mp-kb-row" style={{ marginBottom: 0 }}><div className="mp-kb-key special">123</div><div className="mp-kb-key space">空格</div><div className="mp-kb-key enter">换行</div></div>
    </div>
  </div>
);

const MiniPreviewSnapshot: React.FC = () => (
  <div className="mp-app-viewport" style={{ height: '100%', background: '#fff' }}>
    <StatusBar white />
    <div className="mp-nav-bar">
      <div className="mp-nav-side"><span style={{ fontSize: 18 }}>‹</span></div>
      <div className="mp-nav-title" style={{ fontSize: 14 }}>Markdown 使用指南 ⌄</div>
      <div className="mp-nav-side right" style={{ fontSize: 12, color: '#68708a' }}>◉ →</div>
    </div>
    <div style={{ padding: '8px 16px 4px', background: '#fff' }}>
      <div className="mp-segmented" style={{ marginBottom: 4 }}>
        <div className="mp-seg-btn">编辑</div>
        <div className="mp-seg-btn active-blue">预览</div>
      </div>
    </div>
    <div style={{ padding: '12px 18px', background: '#fff', flex: 1 }}>
      <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800, color: '#14182b' }}>Markdown Pro</h1>
      <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#1f2937' }}>让写作更简单！🚀</div>
      <img src="./images/alpine-lake.jpg" alt="alpine" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 12, marginBottom: 14 }} />
      <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800 }}>核心功能</h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 14 }}>
        <input type="checkbox" checked readOnly style={{ accentColor: '#3b82f6', width: 16, height: 16 }} /> 实时预览
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: 14 }}>
        <input type="checkbox" checked readOnly style={{ accentColor: '#3b82f6', width: 16, height: 16 }} /> 多种主题
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, border: '1px solid #e5e7eb', borderRadius: 8 }}>
        <thead><tr style={{ background: '#f4f6fc' }}><th style={{ padding: 8, textAlign: 'left' }}>功能</th><th style={{ padding: 8, textAlign: 'center' }}>支持</th></tr></thead>
        <tbody><tr><td style={{ padding: 8 }}>Markdown</td><td style={{ padding: 8, textAlign: 'center' }}>✅</td></tr></tbody>
      </table>
    </div>
  </div>
);

const MiniNewSheetSnapshot: React.FC = () => (
  <div className="mp-app-viewport" style={{ height: '100%', position: 'relative' }}>
    <StatusBar />
    <div style={{ opacity: 0.45, flex: 1 }}>
      <FilesScreen />
    </div>
    <div className="mp-sheet-backdrop">
      <div className="mp-sheet">
        <div className="mp-sheet-handle" />
        <h3 className="mp-sheet-title">新建文档</h3>
        {[
          { label: '新建 Markdown', bg: '#e7efff', color: '#3b82f6', icon: 'M+' },
          { label: '新建文件夹', bg: '#eaefff', color: '#4f6ef7', icon: '📁' },
          { label: '从模板创建', bg: '#f1eaff', color: '#7c5df7', icon: '⊞' },
          { label: '导入文件', bg: '#e5f9ef', color: '#10b981', icon: '⇩' },
          { label: '新建知识库', bg: '#e6f5ff', color: '#0284c7', icon: '◈' },
        ].map((item) => (
          <div key={item.label} className="mp-sheet-option">
            <span className="mp-row-icon-box" style={{ background: item.bg, color: item.color, width: 34, height: 34, fontWeight: 800, fontSize: 14 }}>
              {item.icon}
            </span>
            {item.label}
          </div>
        ))}
        <div className="mp-sheet-cancel" style={{ textAlign: 'center' }}>取消</div>
      </div>
    </div>
  </div>
);

export const OverviewBoard: React.FC = () => {
  const { jumpToOverviewScreen } = useApp();

  const renderScreen = (key: string) => {
    switch (key) {
      case 'files':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <FilesScreen />
            <div className="mp-fab"><Plus size={24} strokeWidth={2.5} /></div>
            <BottomTabBar active="files" onSelect={() => {}} />
          </div>
        );
      case 'editor':
        return <MiniEditorSnapshot />;
      case 'preview':
        return <MiniPreviewSnapshot />;
      case 'new-sheet':
        return <MiniNewSheetSnapshot />;
      case 'favorites':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <FavoritesScreen />
            <BottomTabBar active="favorites" onSelect={() => {}} />
          </div>
        );
      case 'vaults':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <VaultsScreen />
            <BottomTabBar active="vaults" onSelect={() => {}} />
          </div>
        );
      case 'knowledge-graph':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <KnowledgeGraphScreen />
          </div>
        );
      case 'search':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <SearchScreen initialQuery="主题" />
            <BottomTabBar active="search" onSelect={() => {}} />
          </div>
        );
      case 'settings':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar />
            <SettingsScreen />
            <BottomTabBar active="settings" onSelect={() => {}} />
          </div>
        );
      case 'theme-center':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar white />
            <ThemeCenterScreen />
          </div>
        );
      case 'theme-import':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar white />
            <ThemeImportScreen />
          </div>
        );
      case 'settings-appearance':
        return (
          <div className="mp-app-viewport" style={{ height: '100%' }}>
            <StatusBar white />
            <SettingsAppearanceScreen />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="mp-overview-wrap">
      {/* Brand Hero matching uploaded image header */}
      <div className="mp-overview-hero">
        <div className="mp-overview-hero-left">
          <BrandLogo size="lg" />
          <div>
            <h1>Markdown Pro</h1>
            <p>专注于 Markdown 写作与知识管理 · 点击任意手机屏立即体验真实交互</p>
          </div>
        </div>
        <div className="mp-overview-pill">
          <Sparkles size={16} color="#7c5df7" />
          简洁 · 强大 · 专业的 Markdown 编辑器
        </div>
      </div>

      {/* 12-Screen Grid */}
      <div className="mp-overview-grid">
        {OVERVIEW_SCREENS.map((item) => (
          <div
            key={item.key}
            className="mp-overview-card"
            onClick={() => jumpToOverviewScreen(item.key)}
            title={`点击进入「${item.label}」`}
          >
            <div className="mp-mini-iphone">
              <MiniScaledFrame>{renderScreen(item.key)}</MiniScaledFrame>
            </div>
            <div className="mp-overview-label">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Bottom Feature Bar */}
      <div className="mp-overview-feature-bar">
        <div className="mp-overview-feature"><Zap size={16} color="#5b7cfa" /> 实时预览</div>
        <div className="mp-overview-feature"><Palette size={16} color="#7c5df7" /> 主题中心</div>
        <div className="mp-overview-feature"><FileCode2 size={16} color="#5b7cfa" /> Typora CSS 导入</div>
        <div className="mp-overview-feature"><BookOpen size={16} color="#6366f1" /> 知识库</div>
        <div className="mp-overview-feature"><Search size={16} color="#5b7cfa" /> 全文搜索</div>
        <div className="mp-overview-feature"><Share2 size={16} color="#7c5df7" /> 导出分享</div>
        <div className="mp-overview-feature"><ShieldCheck size={16} color="#6366f1" /> 离线优先</div>
        <div className="mp-overview-feature"><Cloud size={16} color="#5b7cfa" /> iCloud / WebDAV</div>
      </div>
    </div>
  );
};
