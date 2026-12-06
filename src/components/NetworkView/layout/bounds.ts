import type { LayoutData, LayoutGroup, LayoutNode } from "./types";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Compute a group's bounds from all descendant nodes, inflated by padding. */
export function subtreeBounds(
  group: LayoutGroup,
  data: LayoutData,
  visiting = new Set<string>()
): Rect {
  if (visiting.has(group.id)) return { x: 0, y: 0, width: 0, height: 0 };
  visiting.add(group.id);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const include = (node: LayoutNode) => {
    minX = Math.min(minX, node.x - node.width / 2);
    minY = Math.min(minY, node.y - node.height / 2);
    maxX = Math.max(maxX, node.x + node.width / 2);
    maxY = Math.max(maxY, node.y + node.height / 2);
  };

  const leaves = group.leaves as Array<number | LayoutNode>;
  leaves.forEach((leaf) => {
    const node = typeof leaf === "number" ? data.nodes[leaf] : leaf;
    if (node) include(node);
  });

  const children = (group.groups ?? []) as Array<number | LayoutGroup>;
  children.forEach((child) => {
    const childGroup =
      typeof child === "number" ? data.groups[child] : child;
    if (!childGroup) return;
    const childBounds = subtreeBounds(childGroup, data, visiting);
    if (!Number.isFinite(childBounds.x)) return;
    minX = Math.min(minX, childBounds.x);
    minY = Math.min(minY, childBounds.y);
    maxX = Math.max(maxX, childBounds.x + childBounds.width);
    maxY = Math.max(maxY, childBounds.y + childBounds.height);
  });

  visiting.delete(group.id);

  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 };
  const padding = group.padding ?? 0;
  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}

/** Assign bounds to every group from the current node positions. */
export function applyGroupBounds(data: LayoutData): void {
  data.groups.forEach((group) => {
    group.bounds = subtreeBounds(group, data) as unknown as LayoutGroup["bounds"];
  });
}
