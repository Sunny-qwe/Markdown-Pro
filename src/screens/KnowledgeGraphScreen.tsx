import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Filter,
  ArrowUpRight,
  Search,
  EyeOff,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { parseWikiLinks, resolveWikiTarget } from '../engine/pkmEngine';

interface GraphNode {
  id: string;
  label: string;
  subLabel?: string;
  x: number;
  y: number;
  r: number;
  kind: 'center' | 'doc' | 'tag';
  docId?: string;
  color: string;
}

export const KnowledgeGraphScreen: React.FC = () => {
  const { state, activeDocId, pop, openDoc } = useApp();
  const [graphScope, setGraphScope] = useState<'global' | 'vault' | 'local'>('global');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTags, setShowTags] = useState(false);
  const [hideOrphans, setHideOrphans] = useState(false);
  const [query, setQuery] = useState('');

  const { nodes, edges } = useMemo(() => {
    const allActive = state.docs.filter((d) => !d.deletedAt);
    const centerX = 185;
    const centerY = 230;

    // Build real link edges from actual [[wiki links]] (resolves title + aliases)
    const realEdges: Array<{ from: string; to: string }> = [];
    const seenEdges = new Set<string>();
    const linkedDocIds = new Set<string>();

    for (const d of allActive) {
      const links = parseWikiLinks(d.content);
      for (const lk of links) {
        const hits = resolveWikiTarget(allActive, lk.target);
        if (hits.length === 1 && hits[0].id !== d.id) {
          const key = `${d.id}->${hits[0].id}`;
          if (!seenEdges.has(key)) {
            seenEdges.add(key);
            realEdges.push({ from: d.id, to: hits[0].id });
            linkedDocIds.add(d.id);
            linkedDocIds.add(hits[0].id);
          }
        }
      }
    }

    // Scope filtering
    let visibleDocs = allActive;
    if (graphScope === 'vault') {
      visibleDocs = allActive.filter((d) => d.vaultId === state.activeVaultId);
    } else if (graphScope === 'local') {
      const focusId = selectedId || activeDocId || allActive[0]?.id;
      const neighbors = new Set<string>([focusId]);
      realEdges.forEach((e) => {
        if (e.from === focusId) neighbors.add(e.to);
        if (e.to === focusId) neighbors.add(e.from);
      });
      visibleDocs = allActive.filter((d) => neighbors.has(d.id));
    }

    if (hideOrphans) {
      visibleDocs = visibleDocs.filter((d) => linkedDocIds.has(d.id));
    }

    // Limit max rendered nodes on phone for buttery 60fps
    visibleDocs = visibleDocs.slice(0, 48);

    const visibleIds = new Set(visibleDocs.map((d) => d.id));
    const filteredEdges = realEdges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to));

    // Place most connected node at center, others in clean concentric rings
    const degree = new Map<string, number>();
    filteredEdges.forEach((e) => {
      degree.set(e.from, (degree.get(e.from) || 0) + 1);
      degree.set(e.to, (degree.get(e.to) || 0) + 1);
    });
    const sorted = [...visibleDocs].sort((a, b) => (degree.get(b.id) || 0) - (degree.get(a.id) || 0));

    const vaultColor = (vid: string) =>
      state.vaults.find((v) => v.id === vid)?.color || '#6c5ce7';

    const list: GraphNode[] = [];
    sorted.forEach((d, idx) => {
      if (idx === 0) {
        list.push({
          id: d.id,
          label: d.title.length > 10 ? d.title.slice(0, 9) + '…' : d.title,
          subLabel: d.title,
          x: centerX,
          y: centerY,
          r: 36,
          kind: 'center',
          docId: d.id,
          color: vaultColor(d.vaultId),
        });
      } else {
        const ring = idx <= 7 ? 1 : 2;
        const ringCount = ring === 1 ? Math.min(7, sorted.length - 1) : Math.max(1, sorted.length - 8);
        const posInRing = ring === 1 ? idx - 1 : idx - 8;
        const radius = ring === 1 ? 116 : 168;
        const angle = (posInRing / ringCount) * Math.PI * 2 - Math.PI / 2 + (ring === 2 ? 0.3 : 0);
        list.push({
          id: d.id,
          label: d.title.length > 7 ? d.title.slice(0, 6) + '…' : d.title,
          subLabel: d.title,
          x: centerX + Math.cos(angle) * radius,
          y: centerY + Math.sin(angle) * radius,
          r: 25,
          kind: 'doc',
          docId: d.id,
          color: vaultColor(d.vaultId),
        });
      }
    });

    const allEdges = [...filteredEdges];

    if (showTags && visibleDocs.length > 0) {
      const tagMap = new Map<string, string[]>();
      visibleDocs.forEach((d) =>
        d.tags.slice(0, 2).forEach((t) => {
          const arr = tagMap.get(t) || [];
          arr.push(d.id);
          tagMap.set(t, arr);
        })
      );
      Array.from(tagMap.entries())
        .slice(0, 6)
        .forEach(([tag, docIds], idx, arr) => {
          const angle = (idx / arr.length) * Math.PI * 2 + 0.25;
          const tid = `tag-${tag}`;
          list.push({
            id: tid,
            label: `#${tag}`,
            x: centerX + Math.cos(angle) * 185,
            y: centerY + Math.sin(angle) * 185,
            r: 18,
            kind: 'tag',
            color: '#7c5df7',
          });
          docIds.forEach((did) => allEdges.push({ from: did, to: tid }));
        });
    }

    return { nodes: list, edges: allEdges };
  }, [state.docs, state.vaults, state.activeVaultId, graphScope, selectedId, activeDocId, showTags, hideOrphans]);

  const selectedNode = nodes.find((n) => n.id === selectedId);
  const q = query.trim().toLowerCase();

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
        <div className="mp-nav-title">知识图谱 ({nodes.filter((n) => n.kind !== 'tag').length})</div>
        <div className="mp-nav-side right">
          <button
            type="button"
            className="mp-icon-btn"
            title="隐藏/显示孤立节点"
            onClick={() => setHideOrphans((v) => !v)}
          >
            <EyeOff size={17} color={hideOrphans ? '#5b7cfa' : undefined} />
          </button>
        </div>
      </div>

      {/* Scope Switcher + Search */}
      <div style={{ padding: '4px 12px 6px', display: 'grid', gap: 6, flexShrink: 0 }}>
        <div className="mp-segmented" style={{ marginBottom: 0 }}>
          <button type="button" className={`mp-seg-btn ${graphScope === 'global' ? 'active-blue' : ''}`} onClick={() => setGraphScope('global')}>全局</button>
          <button type="button" className={`mp-seg-btn ${graphScope === 'vault' ? 'active-blue' : ''}`} onClick={() => setGraphScope('vault')}>当前空间</button>
          <button type="button" className={`mp-seg-btn ${graphScope === 'local' ? 'active-blue' : ''}`} onClick={() => setGraphScope('local')}>局部关系</button>
        </div>
        <div className="mp-search-box" style={{ height: 34, marginBottom: 0, background: 'rgba(255,255,255,0.8)' }}>
          <Search size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索并高亮节点..." style={{ fontSize: 12.5 }} />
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
          setPan({ x: dragging.px + (e.clientX - dragging.x), y: dragging.py + (e.clientY - dragging.y) });
        }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
      >
        <svg width="100%" height="100%" viewBox="0 0 370 460" style={{ display: 'block' }}>
          <g transform={`translate(${185 + pan.x}, ${230 + pan.y}) scale(${zoom}) translate(-185, -230)`}>
            <circle cx={185} cy={230} r={116} fill="none" stroke="rgba(124,93,247,0.12)" strokeDasharray="4 6" />
            <circle cx={185} cy={230} r={168} fill="none" stroke="rgba(91,124,250,0.08)" />

            {/* Edges with directional coloring when a node is selected */}
            {edges.map((edge, idx) => {
              const a = nodes.find((n) => n.id === edge.from);
              const b = nodes.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              const isOut = selectedId && edge.from === selectedId;
              const isIn = selectedId && edge.to === selectedId;
              return (
                <line
                  key={idx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={isOut ? '#5b7cfa' : isIn ? '#10b981' : 'rgba(130, 140, 210, 0.38)'}
                  strokeWidth={isOut || isIn ? 2.5 : 1.3}
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const isSelected = selectedId === node.id;
              const isSearchHit = q && (node.subLabel || node.label).toLowerCase().includes(q);
              if (node.kind === 'center') {
                return (
                  <g key={node.id} style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setSelectedId(node.id); }}>
                    <circle cx={node.x} cy={node.y} r={node.r} fill={node.color} stroke={isSelected || isSearchHit ? '#f59e0b' : 'rgba(255,255,255,0.6)'} strokeWidth={isSelected || isSearchHit ? 3.5 : 2} />
                    <text x={node.x} y={node.y + 4} textAnchor="middle" fill="#fff" fontSize="10.5" fontWeight="800">
                      {node.label}
                    </text>
                  </g>
                );
              }
              return (
                <g key={node.id} style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setSelectedId(node.id); }}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.r}
                    fill={node.kind === 'tag' ? '#efeaff' : '#ffffff'}
                    stroke={isSearchHit ? '#f59e0b' : isSelected ? '#7c5df7' : node.color}
                    strokeWidth={isSelected || isSearchHit ? 3 : 1.6}
                  />
                  <text
                    x={node.x}
                    y={node.y + 3.5}
                    textAnchor="middle"
                    fill={node.kind === 'tag' ? '#6d28d9' : '#2a2f4a'}
                    fontSize={node.kind === 'tag' ? '9' : '9.5'}
                    fontWeight="700"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Legend */}
        <div style={{ position: 'absolute', left: 12, bottom: selectedNode ? 92 : 16, display: 'flex', gap: 10, fontSize: 10.5, color: '#475569', background: 'rgba(255,255,255,0.82)', padding: '5px 9px', borderRadius: 99 }}>
          <span><b style={{ color: '#5b7cfa' }}>—</b> 出链</span>
          <span><b style={{ color: '#10b981' }}>—</b> 入链</span>
        </div>

        {/* Floating Zoom/Filter Controls */}
        <div style={{ position: 'absolute', right: 14, bottom: selectedNode ? 92 : 16, display: 'flex', flexDirection: 'column', gap: 7 }}>
          <button type="button" className="mp-icon-btn" style={{ background: showTags ? 'var(--mp-purple)' : '#fff', color: showTags ? '#fff' : '#3a405c', boxShadow: 'var(--mp-shadow-md)' }} title="标签节点" onClick={() => setShowTags((v) => !v)}>
            <Filter size={15} />
          </button>
          <button type="button" className="mp-icon-btn" style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }} onClick={() => setZoom((z) => Math.min(2, z + 0.2))}>
            <ZoomIn size={15} />
          </button>
          <button type="button" className="mp-icon-btn" style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }} onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}>
            <ZoomOut size={15} />
          </button>
          <button type="button" className="mp-icon-btn" style={{ background: '#fff', color: '#3a405c', boxShadow: 'var(--mp-shadow-md)' }} onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>
            <Maximize2 size={14} />
          </button>
        </div>

        {selectedNode && (
          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 14, background: '#fff', borderRadius: 15, padding: '11px 13px', boxShadow: 'var(--mp-shadow-lg)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#181c32', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {selectedNode.subLabel || selectedNode.label}
              </div>
              <div style={{ fontSize: 11, color: '#68708a', marginTop: 2 }}>
                出链 {edges.filter((e) => e.from === selectedNode.id).length} · 入链 {edges.filter((e) => e.to === selectedNode.id).length}
              </div>
            </div>
            {selectedNode.docId && (
              <button type="button" className="mp-secondary-btn" style={{ background: 'var(--mp-gradient-btn)', color: '#fff', flexShrink: 0 }} onClick={() => openDoc(selectedNode.docId!, 'preview')}>
                打开 <ArrowUpRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
