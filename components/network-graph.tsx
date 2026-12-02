'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { GraphLink, GraphNode } from '@/lib/detect/graph';
import type { Tier } from '@/lib/detect/types';

// Canvas library: browser only.
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });

const TIER_COLOR: Record<Tier, string> = { Low: '#10b981', Watch: '#f59e0b', Review: '#ef4444' };
const HEIGHT = 620;

type Node = GraphNode & { x?: number; y?: number };

function draw(node: Node, ctx: CanvasRenderingContext2D) {
  const { x = 0, y = 0 } = node;
  ctx.beginPath();
  if (node.kind === 'sender') {
    ctx.fillStyle = '#9ca3af';
    ctx.arc(x, y, 1.5, 0, 2 * Math.PI);
    ctx.fill();
  } else if (node.kind === 'cluster') {
    ctx.fillStyle = TIER_COLOR[node.tier];
    ctx.arc(x, y, 3 + Math.sqrt(node.txns) * 1.5, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x - 6, y - 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '4px sans-serif';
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
    <div ref={box} className="overflow-hidden rounded-lg border bg-white">
      {width > 0 && (
        <ForceGraph2D
          width={width}
          height={HEIGHT}
          graphData={{ nodes, links }}
          nodeCanvasObject={(n, ctx) => draw(n as Node, ctx)}
          nodePointerAreaPaint={(n, color, ctx) => {
            const { x = 0, y = 0 } = n as Node;
            ctx.fillStyle = color;
            ctx.fillRect(x - 8, y - 8, 16, 16);
          }}
          nodeLabel={(n) => {
            const node = n as Node;
            return node.kind === 'cluster' ? `${node.id} · ${node.tier} ${node.score}` : node.kind === 'branch' ? node.label : 'Sender';
          }}
          linkColor={() => 'rgba(107,114,128,0.35)'}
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
