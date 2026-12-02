'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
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

export function NetworkGraph({ nodes, links, days }: { nodes: GraphNode[]; links: GraphLink[]; days: number }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  // The library only accepts a ref object. It is filled in once the graph has loaded.
  const graph = useRef<ForceGraphMethods>(null as unknown as ForceGraphMethods);
  const spreadDone = useRef(false);
  const fitted = useRef(false);
  const [width, setWidth] = useState(0);
  const [zoomedIn, setZoomedIn] = useState(false);
  // Keep the same node objects while the data is unchanged, so opening a case does not reshuffle the layout.
  const dataKey = nodes.map((n) => (n.kind === 'cluster' ? `${n.id}:${n.tier}:${n.score}:${n.txns}` : n.id)).join('|') + `#${links.length}#${days}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => ({ nodes, links }), [dataKey]);
  useEffect(() => { fitted.current = false; }, [dataKey]);
  /** More room between nodes: clusters push hardest so their name tags do not overlap. Runs once. */
  const spread = () => {
    const fg = graph.current;
    if (spreadDone.current || !fg) return;
    spreadDone.current = true;
    fg.d3Force('charge')?.strength((n: object) => ((n as Node).kind === 'cluster' ? -520 : (n as Node).kind === 'branch' ? -260 : -70)).distanceMax(420);
    fg.d3Force('link')?.distance(80);
    fg.d3ReheatSimulation();
  };
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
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
          nodeCanvasObject={(n, ctx, scale) => draw(n as Node, ctx, scale)}
          nodePointerAreaPaint={(n, color, ctx, scale) => {
            const node = n as Node;
            const { x = 0, y = 0 } = node;
            ctx.fillStyle = color;
            ctx.beginPath();
            if (node.kind === 'cluster') {
              const r = radiusOf(node.txns);
              ctx.arc(x, y, r + 3, 0, 2 * Math.PI);
              ctx.fill();
              if (scale >= LABEL_ZOOM) ctx.fillRect(x - 45 / scale, y + r + 3 / scale, 90 / scale, 38 / scale); // the name tag is clickable too
            } else {
              // Senders and branches are draggable too, so give them a comfortable grab area.
              ctx.arc(x, y, node.kind === 'branch' ? 9 : 6, 0, 2 * Math.PI);
              ctx.fill();
            }
          }}
          showPointerCursor={(n) => (n as Node).kind === 'cluster'}
          nodeLabel={(n) => {
            const node = n as Node;
            return node.kind === 'cluster'
              ? `${node.id} · ${node.tier} · score ${node.score} · click to open`
              : node.kind === 'branch' ? `Branch ${node.label}` : 'Sender';
          }}
          linkColor={() => 'rgba(100,116,139,0.35)'}
          linkWidth={(l) => Math.min(4, 0.3 + (l as GraphLink).amount / 40_000)}
          onNodeClick={(n) => {
            const node = n as Node;
            if (node.kind === 'cluster') router.push(`?days=${days}&case=${node.id}`, { scroll: false });
          }}
          cooldownTicks={220}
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
