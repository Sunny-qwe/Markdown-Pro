import React, { useMemo, useState } from 'react';
import { ChevronLeft, MoreHorizontal, ZoomIn, ZoomOut, Maximize2, Filter, ArrowUpRight } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { extractWikiLinks } from '../utils/format';

interface GraphNode {
  id: string;
  label: string;
  subLabel?: string;
  x: number;
  y: number;
  r: number;
  kind: 'center' | 'doc' | 'tag';
  docId?: string;
}

export const KnowledgeGraphScreen: React.FC = () => {
  const { state, pop, openDoc } = useApp();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTags, setShowTags] = useState(false);

  const { nodes, edges } = useMemo(() => {
    const activeDocs = state.docs.filter((d) => !d.deletedAt);
    const centerX = 185;
    const centerY = 230;
    const radius = 122;

    const list: GraphNode[] = [
      {
        id: 'center-mp',
        label: 'Markdown Pro',
        x: centerX,
        y: centerY,
        r: 44,
        kind: 'center',
        docId: 'doc-guide',
      },
    ];

    const satLabels = [
      { key: 'doc-theme-guide', label: '主题', matchTitle: '主题使用指南' },
      { key: 'doc-typora-import', label: 'Typora', matchTitle: 'Typora 主题导入' },
      { key: 'doc-advanced', label: '知识库', matchTitle: 'Markdown 进阶指南' },
      { key: 'doc-ios-dev', label: '开发', matchTitle: 'iOS 开发笔记' },
      { key: 'doc-travel', label: '随笔', matchTitle: '旅行计划' },
      { key: 'doc-custom-theme', label: '写作', matchTitle: '自定义主题教程' },
    ];

    const links: Array<{ from: string; to: string }> = [];

    satLabels.forEach((sat, idx) => {
      const angle = (idx / satLabels.length) * Math.PI * 2 - Math.PI / 2;
      const doc = activeDocs.find((d) => d.id === sat.key || d.title === sat.matchTitle);
      const id = doc ? doc.id : sat.key;
      list.push({
        id,
        label: sat.label,
        subLabel: doc?.title,
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        r: 28,
        kind: 'doc',
        docId: doc?.id,
      });
      links.push({ from: 'center-mp', to: id });
    });

    // Extra doc cross-links from actual [[wiki links]]
    activeDocs.forEach((d) => {
      const targets = extractWikiLinks(d.content);
      targets.forEach((t) => {
        const targetDoc = activeDocs.find((x) => x.title === t);
        if (targetDoc && targetDoc.id !== d.id) {
          const fromExists = list.some((n) => n.id === d.id);
          const toExists = list.some((n) => n.id === targetDoc.id);
          if (fromExists && toExists) {
            links.push({ from: d.id, to: targetDoc.id });
          }
        }
      });
    });

    if (showTags) {
      const tagSet = new Set<string>();
      activeDocs.forEach((d) => d.tags.slice(0, 1).forEach((t) => tagSet.add(t)));
      Array.from(tagSet).slice(0, 4).forEach((tag, idx) => {
        const angle = (idx / 4) * Math.PI * 2 + 0.4;
        const tid = `tag-${tag}`;
        list.push({
          id: tid,
          label: `#${tag}`,
          x: centerX + Math.cos(angle) * 168,
          y: centerY + Math.sin(angle) * 168,
          r: 20,
          kind: 'tag',
        });
        links.push({ from: list[1 + (idx % 5)].id, to: tid });
      });
    }

    return { nodes: list, edges: links };
  }, [state.docs, showTags]);

  const selectedNode = nodes.find((n) => n.id === selectedId);

  return (
    <div
      className="mp-app-viewport"
      style={{
        background: 'radial-gradient(circle at 50% 45%, #eef0ff 0%, #f7f8fe 55%, #eceffd 100%)',
      }}
    >
      <div className="mp-nav-bar transparent">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">知识图谱</div>
        <div className="mp-nav-side right">
          <button
            type="button"
            className="mp-icon-btn"
            title="显示/隐藏标签节点"
            onClick={() => setShowTags((v) => !v)}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          cursor: dragging ? 'grabbing' : 'grab',
          touchAction: 'none',
        }}
        onPointerDown={(e) => {
          setDragging({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y });
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setPan({
            x: dragging.px + (e.clientX - dragging.x),
            y: dragging.py + (e.clientY - dragging.y),
          });
        }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 370 500"
          style={{ display: 'block' }}
        >
          <defs>
            <linearGradient id="mpCenterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6c85ff" />
              <stop offset="100%" stopColor="#9462ff" />
            </linearGradient>
            <filter id="mpGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#7c5df7" floodOpacity="0.34" />
            </filter>
            <filter id="mpSoft" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor="#5b7cfa" floodOpacity="0.16" />
            </filter>
          </defs>

          <g transform={`translate(${185 + pan.x}, ${230 + pan.y}) scale(${zoom}) translate(-185, -230)`}>
            {/* Subtle concentric rings */}
            <circle cx={185} cy={230} r={122} fill="none" stroke="rgba(124,93,247,0.12)" strokeDasharray="4 6" />
            <circle cx={185} cy={230} r={168} fill="none" stroke="rgba(91,124,250,0.08)" />

            {/* Edges */}
            {edges.map((edge, idx) => {
              const a = nodes.find((n) => n.id === edge.from);
              const b = nodes.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              const isHighlighted =
                selectedId && (edge.from === selectedId || edge.to === selectedId);
              return (
                <line
                  key={idx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={isHighlighted ? '#7c5df7' : 'rgba(130, 140, 210, 0.42)'}
                  strokeWidth={isHighlighted ? 2.4 : 1.4}
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const isSelected = selectedId === node.id;
              if (node.kind === 'center') {
                return (
                  <g
                    key={node.id}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node.id);
                    }}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.r}
                      fill="url(#mpCenterGrad)"
                      filter="url(#mpGlow)"
                    />
                    <text
                      x={node.x}
                      y={node.y - 4}
                      textAnchor="middle"
                      fill="#fff"
                      fontSize="12"
                      fontWeight="800"
                    >
                      Markdown
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 12}
                      textAnchor="middle"
                      fill="#fff"
                      fontSize="12"
                      fontWeight="800"
                    >
                      Pro
                    </text>
                  </g>
                );
              }
              return (
                <g
                  key={node.id}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(node.id);
                  }}
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.r}
                    fill={node.kind === 'tag' ? '#efeaff' : '#ffffff'}
                    stroke={isSelected ? '#7c5df7' : 'rgba(116,98,252,0.22)'}
                    strokeWidth={isSelected ? 2.5 : 1.4}
                    filter="url(#mpSoft)"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill={node.kind === 'tag' ? '#6d28d9' : '#2a2f4a'}
                    fontSize={node.kind === 'tag' ? '10' : '11.5'}
                    fontWeight="700"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom-right Floating Controls */}
        <div
          style={{
            position: 'absolute',
            right: 14,
            bottom: selectedNode ? 92 : 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            transition: 'bottom 0.2s ease',
          }}
        >
          <button
            type="button"
            className="mp-icon-btn"
            style={{
              background: showTags ? 'var(--mp-purple)' : '#fff',
              color: showTags ? '#fff' : '#3a405c',
              boxShadow: 'var(--mp-shadow-md)',
            }}
            title="按标签筛选"
            onClick={() => setShowTags((v) => !v)}
          >
            <Filter size={16} />
          </button>
          <button
            type="button"
            className="mp-icon-btn"
            style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }}
            title="放大"
            onClick={() => setZoom((z) => Math.min(1.9, z + 0.18))}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="mp-icon-btn"
            style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }}
            title="缩小"
            onClick={() => setZoom((z) => Math.max(0.65, z - 0.18))}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            className="mp-icon-btn"
            style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }}
            title="重置视图"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <Maximize2 size={15} />
          </button>
        </div>

        {/* Selected Node Detail Card */}
        {selectedNode && (
          <div
            style={{
              position: 'absolute',
              left: 14,
              right: 14,
              bottom: 16,
              background: '#fff',
              borderRadius: 16,
              padding: '12px 14px',
              boxShadow: 'var(--mp-shadow-lg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#181c32' }}>
                {selectedNode.subLabel || selectedNode.label}
              </div>
              <div style={{ fontSize: 11.5, color: '#68708a', marginTop: 2 }}>
                {selectedNode.kind === 'tag' ? '标签节点' : '点击跳转到对应 Markdown 文档'}
              </div>
            </div>
            {selectedNode.docId && (
              <button
                type="button"
                className="mp-secondary-btn"
                style={{ background: 'var(--mp-gradient-btn)', color: '#fff' }}
                onClick={() => openDoc(selectedNode.docId!, 'preview')}
              >
                打开 <ArrowUpRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
