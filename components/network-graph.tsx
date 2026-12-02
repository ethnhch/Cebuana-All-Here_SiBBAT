'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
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

function draw(node: Node, ctx: CanvasRenderingContext2D, scale: number) {
  const { x = 0, y = 0 } = node;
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
    tag(ctx, x, y + r + 5 / scale, [
      { text: node.id, px: 13, weight: 700, color: '#0f172a' },
      { text: `${node.tier} · ${node.score}`, px: 12, weight: 600, color: s.text },
    ], scale);
  } else {
    tag(ctx, x, y - 11 / scale, [{ text: node.label, px: 13, weight: 700, color: '#334155' }], scale, '#f1f5f9');
  }
}

export function NetworkGraph({ nodes, links, days }: { nodes: GraphNode[]; links: GraphLink[]; days: number }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className="overflow-hidden rounded-2xl border bg-white shadow-[0_14px_36px_-10px_rgba(15,23,42,0.28),0_4px_10px_-4px_rgba(15,23,42,0.12)]"
    >
      {width > 0 && (
        <ForceGraph2D
          width={width}
          height={HEIGHT}
          backgroundColor="#ffffff"
          graphData={{ nodes, links }}
          nodeCanvasObject={(n, ctx, scale) => draw(n as Node, ctx, scale)}
          nodePointerAreaPaint={(n, color, ctx, scale) => {
            const node = n as Node;
            const { x = 0, y = 0 } = node;
            ctx.fillStyle = color;
            if (node.kind === 'cluster') {
              const r = radiusOf(node.txns);
              ctx.beginPath();
              ctx.arc(x, y, r + 3, 0, 2 * Math.PI);
              ctx.fill();
              ctx.fillRect(x - 45 / scale, y + r + 3 / scale, 90 / scale, 38 / scale); // the name tag is clickable too
            }
            // Senders and branches get no hit area, so only clickable nodes react to the mouse.
          }}
          nodeLabel={(n) => {
            const node = n as Node;
            return node.kind === 'cluster' ? `${node.id} · ${node.tier} · score ${node.score} · click to open` : '';
          }}
          linkColor={() => 'rgba(100,116,139,0.35)'}
          linkWidth={(l) => Math.min(4, 0.3 + (l as GraphLink).amount / 40_000)}
          onNodeClick={(n) => {
            const node = n as Node;
            if (node.kind === 'cluster') router.push(`?days=${days}&case=${node.id}`, { scroll: false });
          }}
          cooldownTicks={120}
        />
      )}
    </div>
  );
}
