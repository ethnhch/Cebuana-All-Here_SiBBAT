'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { GraphLink, GraphNode } from '@/lib/detect/graph';
import type { Tier } from '@/lib/detect/types';
// Canvas library: browser only.
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });
// Bright LED colors: green = Low, yellow = Watch, red = Review.
const LED: Record<Tier, { rgb: [number, number, number]; core: string }> = {
  Low: { rgb: [34, 255, 110], core: '#22ff6e' },
  Watch: { rgb: [255, 225, 0], core: '#ffe100' },
  Review: { rgb: [255, 40, 40], core: '#ff2828' },
};
const BACKGROUND = '#0b1220';
const HEIGHT = 640;
type Node = GraphNode & { x?: number; y?: number };
const radiusOf = (txns: number) => 3.5 + Math.sqrt(txns) * 1.6;
const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${a})`;

/** An LED: soft halo, glossy body, bright core and a small highlight. */
function drawLed(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tier: Tier) {
  const { rgb, core } = LED[tier];
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
  halo.addColorStop(0, rgba(rgb, 0.6));
  halo.addColorStop(0.4, rgba(rgb, 0.22));
  halo.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.4, 0, 2 * Math.PI);
  ctx.fill();

  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, core);
  body.addColorStop(1, rgba(rgb.map((c) => Math.round(c * 0.55)) as [number, number, number], 1));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = rgba(rgb, 0.9);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.34, r * 0.18, 0, 2 * Math.PI);
  ctx.fill();
}

function draw(node: Node, ctx: CanvasRenderingContext2D) {
  const { x = 0, y = 0 } = node;
  if (node.kind === 'sender') {
    ctx.beginPath();
    ctx.fillStyle = '#94a3b8';
    ctx.arc(x, y, 1.8, 0, 2 * Math.PI);
    ctx.fill();
  } else if (node.kind === 'cluster') {
    drawLed(ctx, x, y, radiusOf(node.txns), node.tier);
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 6, 16, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(node.label, x, y);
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
      className="overflow-hidden rounded-2xl border border-slate-700 shadow-[0_24px_60px_-12px_rgba(2,6,23,0.65),0_8px_20px_-8px_rgba(2,6,23,0.5)]"
      style={{ backgroundColor: BACKGROUND }}
    >
      {width > 0 && (
        <ForceGraph2D
          width={width}
          height={HEIGHT}
          backgroundColor={BACKGROUND}
          graphData={{ nodes, links }}
          nodeCanvasObject={(n, ctx) => draw(n as Node, ctx)}
          nodePointerAreaPaint={(n, color, ctx) => {
            const node = n as Node;
            const { x = 0, y = 0 } = node;
            ctx.fillStyle = color;
            if (node.kind === 'cluster') {
              ctx.beginPath();
              ctx.arc(x, y, radiusOf(node.txns) + 3, 0, 2 * Math.PI);
              ctx.fill();
            } else ctx.fillRect(x - 8, y - 8, 16, 16);
          }}
          nodeLabel={(n) => {
            const node = n as Node;
            return node.kind === 'cluster'
              ? `${node.id} · ${node.tier} · score ${node.score} · click to open`
              : node.kind === 'branch' ? `Branch ${node.label}` : 'Sender';
          }}
          linkColor={() => 'rgba(148,163,184,0.28)'}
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
