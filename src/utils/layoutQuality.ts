import type { LayoutData } from "@/components/NetworkView/layout/types";

export interface LayoutQuality {
  crossings: number;
  totalEdgeLength: number;
  nodeOverlaps: number;
  groupContainmentViolations: number;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function intersects(a: Segment, b: Segment): boolean {
  const d = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const p1 = { x: a.x1, y: a.y1 };
  const p2 = { x: a.x2, y: a.y2 };
  const p3 = { x: b.x1, y: b.y1 };
  const p4 = { x: b.x2, y: b.y2 };
  const d1 = d(p3, p4, p1);
  const d2 = d(p3, p4, p2);
  const d3 = d(p1, p2, p3);
  const d4 = d(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Lightweight metrics used to compare layout strategies on the same model. */
export function measureLayout(data: LayoutData): LayoutQuality {
  const segments: Segment[] = data.links
    .map((link) => {
      const source = data.nodes[link.source];
      const target = data.nodes[link.target];
      if (!source || !target) return null;
      return {
        x1: source.x,
        y1: source.y,
        x2: target.x,
        y2: target.y,
      };
    })
    .filter((segment): segment is Segment => Boolean(segment));

  let crossings = 0;
  for (let i = 0; i < segments.length; i += 1) {
    for (let j = i + 1; j < segments.length; j += 1) {
      if (intersects(segments[i], segments[j])) crossings += 1;
    }
  }

  const totalEdgeLength = segments.reduce(
    (sum, s) => sum + Math.hypot(s.x2 - s.x1, s.y2 - s.y1),
    0
  );

  let nodeOverlaps = 0;
  for (let i = 0; i < data.nodes.length; i += 1) {
    for (let j = i + 1; j < data.nodes.length; j += 1) {
      const a = data.nodes[i];
      const b = data.nodes[j];
      if (
        Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
        Math.abs(a.y - b.y) < (a.height + b.height) / 2
      ) {
        nodeOverlaps += 1;
      }
    }
  }

  const groupContainmentViolations = data.groups.reduce((count, group) => {
    const leaves = group.leaves as number[];
    return count + leaves.filter((index) => !data.nodes[index]).length;
  }, 0);

  return {
    crossings,
    totalEdgeLength: Math.round(totalEdgeLength),
    nodeOverlaps,
    groupContainmentViolations,
  };
}
