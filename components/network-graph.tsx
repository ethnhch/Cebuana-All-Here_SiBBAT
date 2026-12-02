'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ForceGraphMethods } from 'react-force-graph-2d';
import type { GraphLink, GraphNode } from '@/lib/detect/graph';
import type { Tier } from '@/lib/detect/types';
// Canvas library: browser only.
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });
// Soft Notion-style fills, a little brighter. Green = Low, yellow = Watch, red = Review.
const TIER_STYLE: Record<Tier, { fill: string; border: string; text: string }> = {
  Low: { fill: '#86efac', border: '#16a34a', text: '#14532d' },
  Watch: { fill: '#fde047', border: '#ca8a04', text: '#713f12' },
  Review: { fill: '#fca5a5', border: '#dc2626', text: '#7f1d1d' },
};
const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const HEIGHT = 640;
/** Names appear once you zoom in past this level. */
const LABEL_ZOOM = 1.5;
type Node = GraphNode & { x?: number; y?: number };
const radiusOf = (txns: number) => 7 + Math.sqrt(txns) * 1.8;
const dpr = () => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);

/** Canvas shadows ignore zoom, so these are screen pixels. */
function dropShadow(ctx: CanvasRenderingContext2D, strength = 1) {
  ctx.shadowColor = `rgba(15, 23, 42, ${0.3 * strength})`;
  ctx.shadowBlur = 10 * dpr();
  ctx.shadowOffsetY = 3 * dpr();
}

interface Line { text: string; px: number; weight: number; color: string }

/** A white tag with text that stays the same size on screen at any zoom. */
function tag(ctx: CanvasRenderingContext2D, cx: number, top: number, lines: Line[], scale: number, fill = '#ffffff') {
  const pad = 6 / scale;
  const widths = lines.map((l) => {
    ctx.font = `${l.weight} ${l.px / scale}px ${FONT}`;
    return ctx.measureText(l.text).width;
  });
  const w = Math.max(...widths) + pad * 2;
  const h = lines.reduce((sum, l) => sum + (l.px * 1.3) / scale, 0) + pad * 1.4;
  ctx.save();
  dropShadow(ctx, 0.6);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, top, w, h, 5 / scale);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#d4d9e1';
  ctx.lineWidth = 1 / scale;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, top, w, h, 5 / scale);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = top + pad * 0.7;
  for (const l of lines) {
    const line = (l.px * 1.3) / scale;
    ctx.font = `${l.weight} ${l.px / scale}px ${FONT}`;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, cx, y + line / 2);
    y += line;
  }
}

/**
 * Click area, in graph units. Never smaller than a comfortable size on screen, whatever the zoom,
 * and a little bigger than the drawn node when zoomed in. Clusters paint last, so they win any overlap.
 */
const MIN_HIT_PX = { cluster: 16, branch: 14, sender: 10 } as const;
function hitRadius(node: Node, scale: number) {
  const drawn = node.kind === 'cluster' ? radiusOf(node.txns) : node.kind === 'branch' ? 7 : 2.4;
  return Math.max(drawn + 4 / scale, MIN_HIT_PX[node.kind] / scale);
}

/**
 * The node under a graph point, found from node positions rather than the library's hover state,
 * so clicks work even when hover detection lags or misses. The nearest node wins any overlap.
 */
function nodeAt(nodes: Node[], gx: number, gy: number, scale: number): Node | null {
  let best: Node | null = null;
  let bestFit = Infinity;
  for (const n of nodes) {
    if (n.x === undefined || n.y === undefined) continue;
    const reach = hitRadius(n, scale);
    let d = Math.hypot(gx - n.x, gy - n.y);
    if (n.kind === 'cluster' && scale >= LABEL_ZOOM) {
      // The name tag under the circle counts as part of the node.
      const top = n.y + radiusOf(n.txns) + 3 / scale;
      if (Math.abs(gx - n.x) <= 45 / scale && gy >= top && gy <= top + 38 / scale) d = Math.min(d, reach * 0.5);
    }
    const fit = d / reach;
    if (fit <= 1 && fit < bestFit) { best = n; bestFit = fit; }
  }
  return best;
}

/** Room each big node needs, including its name tag below it. */
const spaceFor = (n: Node) => (n.kind === 'cluster' ? radiusOf(n.txns) + 26 : n.kind === 'branch' ? 22 : 0);

/** Pushes clusters and branches apart until their circles and tags no longer overlap. */
function collide() {
  let big: (Node & { vx?: number; vy?: number })[] = [];
  const force = (alpha: number) => {
    for (let i = 0; i < big.length; i++) {
      for (let j = i + 1; j < big.length; j++) {
        const a = big[i], b = big[j];
        let dx = (b.x ?? 0) - (a.x ?? 0), dy = (b.y ?? 0) - (a.y ?? 0);
        let dist = Math.hypot(dx, dy);
        const min = spaceFor(a) + spaceFor(b);
        if (dist >= min) continue;
        if (dist === 0) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; dist = Math.hypot(dx, dy); }
        const push = ((min - dist) / dist) * 0.5 * Math.max(alpha, 0.1);
        a.vx = (a.vx ?? 0) - dx * push; a.vy = (a.vy ?? 0) - dy * push;
        b.vx = (b.vx ?? 0) + dx * push; b.vy = (b.vy ?? 0) + dy * push;
      }
    }
  };
  force.initialize = (nodes: object[]) => { big = (nodes as Node[]).filter((n) => n.kind !== 'sender'); };
  return force;
}

/** Blue ring around the selected node. */
function ring(ctx: CanvasRenderingContext2D, node: Node, scale: number) {
  const { x = 0, y = 0 } = node;
  const r = node.kind === 'cluster' ? radiusOf(node.txns) : node.kind === 'branch' ? 7 : 3;
  ctx.beginPath();
  ctx.arc(x, y, r + 5 / scale + 2, 0, 2 * Math.PI);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3 / scale;
  ctx.stroke();
}

/** True when a graph point is inside the visible canvas (with a margin so tags are not cut off). */
function onScreen(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const t = ctx.getTransform();
  const sx = t.a * x + t.c * y + t.e;
  const sy = t.b * x + t.d * y + t.f;
  const margin = 80 * dpr();
  return sx > -margin && sy > -margin && sx < ctx.canvas.width + margin && sy < ctx.canvas.height + margin;
}

function draw(node: Node, ctx: CanvasRenderingContext2D, scale: number) {
  const { x = 0, y = 0 } = node;
  const showNames = scale >= LABEL_ZOOM && onScreen(ctx, x, y);
  if (node.kind === 'sender') {
    ctx.beginPath();
    ctx.fillStyle = '#cbd5e1';
    ctx.arc(x, y, 2.4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  } else if (node.kind === 'cluster') {
    const r = radiusOf(node.txns);
    const s = TIER_STYLE[node.tier];
    ctx.save();
    dropShadow(ctx);
    ctx.beginPath();
    ctx.fillStyle = s.fill;
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.strokeStyle = s.border;
    ctx.lineWidth = 1.6 / scale;
    ctx.stroke();
    if (showNames) {
      tag(ctx, x, y + r + 5 / scale, [
        { text: node.id, px: 13, weight: 700, color: '#0f172a' },
        { text: `${node.tier} · ${node.score}`, px: 12, weight: 600, color: s.text },
      ], scale);
    }
  } else if (showNames) {
    tag(ctx, x, y - 11 / scale, [{ text: node.label, px: 13, weight: 700, color: '#334155' }], scale, '#f1f5f9');
  } else {
    // Zoomed out: a small square instead of a text tag.
    ctx.save();
    dropShadow(ctx, 0.6);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(x - 4.5, y - 4.5, 9, 9, 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(x - 4.5, y - 4.5, 9, 9, 2);
    ctx.stroke();
  }
}

export function NetworkGraph({ nodes, links, days, selectedId = null, onNodeClick }: {
  nodes: GraphNode[];
  links: GraphLink[];
  days: number;
  selectedId?: string | null;
  onNodeClick: (node: GraphNode) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The library only accepts a ref object. It is filled in once the graph has loaded.
  const graph = useRef<ForceGraphMethods>(null as unknown as ForceGraphMethods);
  const spreadDone = useRef(false);
  const fitted = useRef(false);
  const [width, setWidth] = useState(0);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [hovering, setHovering] = useState(false);
  const down = useRef<{ x: number; y: number } | null>(null);
  // Keep the same node objects while the data is unchanged, so opening a case does not reshuffle the layout.
  const dataKey = nodes.map((n) => (n.kind === 'cluster' ? `${n.id}:${n.tier}:${n.score}:${n.txns}` : n.id)).join('|') + `#${links.length}#${days}`;
  const data = useMemo(() => {
    // Later nodes paint on top, on screen and in the hidden click map. Clusters go last so nothing covers them.
    const rank = (n: GraphNode) => (n.kind === 'sender' ? 0 : n.kind === 'branch' ? 1 : 2);
    return { nodes: [...nodes].sort((a, b) => rank(a) - rank(b)), links };
    // dataKey covers nodes and links; new arrays with the same content must not restart the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);
  useEffect(() => { fitted.current = false; }, [dataKey]);
  /** More room between nodes, and clusters and branches can never overlap. Runs once. */
  const spread = () => {
    const fg = graph.current;
    if (spreadDone.current || !fg) return;
    spreadDone.current = true;
    fg.d3Force('charge')?.strength((n: object) => ((n as Node).kind === 'cluster' ? -900 : (n as Node).kind === 'branch' ? -450 : -90)).distanceMax(600);
    fg.d3Force('link')?.distance(120);
    fg.d3Force('collide', collide());
    fg.d3ReheatSimulation();
  };
  /** Node under the pointer, from our own geometry. */
  const pick = (clientX: number, clientY: number): Node | null => {
    const fg = graph.current;
    const canvas = box.current?.querySelector('canvas');
    if (!fg || !canvas) return null;
    const r = canvas.getBoundingClientRect();
    const { x, y } = fg.screen2GraphCoords(clientX - r.left, clientY - r.top);
    return nodeAt(data.nodes as Node[], x, y, fg.zoom());
  };
  // A press and release within a few pixels is a click; anything more is a pan or a drag.
  const onPointerDown = (e: PointerEvent) => { down.current = { x: e.clientX, y: e.clientY }; };
  const onPointerUp = (e: PointerEvent) => {
    const start = down.current;
    down.current = null;
    if (e.button !== 0 || !start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const node = pick(e.clientX, e.clientY);
    if (node) onNodeClick(node);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (down.current) return;
    const over = pick(e.clientX, e.clientY) !== null;
    if (over !== hovering) setHovering(over);
  };

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHovering(false)}
      style={{ cursor: hovering ? 'pointer' : undefined }}
      className="relative overflow-hidden rounded-2xl border bg-white shadow-[0_14px_36px_-10px_rgba(15,23,42,0.28),0_4px_10px_-4px_rgba(15,23,42,0.12)]"
    >
      {width > 0 && (
        <ForceGraph2D
          ref={graph}
          onEngineTick={spread}
          width={width}
          height={HEIGHT}
          backgroundColor="#ffffff"
          graphData={data}
          nodeCanvasObject={(n, ctx, scale) => {
            const node = n as Node;
            if (node.id === selectedId) ring(ctx, node, scale);
            draw(node, ctx, scale);
          }}
          nodePointerAreaPaint={(n, color, ctx, scale) => {
            const node = n as Node;
            const { x = 0, y = 0 } = node;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, hitRadius(node, scale), 0, 2 * Math.PI);
            ctx.fill();
            if (node.kind === 'cluster' && scale >= LABEL_ZOOM) {
              // The name tag under the circle is clickable too.
              ctx.fillRect(x - 45 / scale, y + radiusOf(node.txns) + 3 / scale, 90 / scale, 38 / scale);
            }
          }}
          nodeLabel={(n) => {
            const node = n as Node;
            return node.kind === 'cluster'
              ? `${node.id} · ${node.tier} · score ${node.score} · click to open the case`
              : node.kind === 'branch' ? `Branch ${node.label} · click for details` : 'Sender · click for details';
          }}
          linkColor={() => 'rgba(100,116,139,0.35)'}
          linkWidth={(l) => Math.min(4, 0.3 + (l as GraphLink).amount / 40_000)}
          cooldownTicks={300}
          onZoom={({ k }) => setZoomedIn(k >= LABEL_ZOOM)}
          onEngineStop={() => {
            if (fitted.current) return;
            fitted.current = true;
            graph.current?.zoomToFit(400, 70);
          }}
        />
      )}
      {width > 0 && !zoomedIn && (
        <div className="pointer-events-none absolute top-3 left-3 rounded-full border bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
          Scroll to zoom in and see names
        </div>
      )}
    </div>
  );
}
