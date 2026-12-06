import type { Group, GroupWithChildren } from '@/types';

/**
 * Build the group hierarchy once, with O(n) lookups instead of repeated
 * filtering, and guard against cycles in corrupted persisted data.
 */
export function buildGroupTree(groups: Map<string, Group>): GroupWithChildren[] {
  const byParent = new Map<string | undefined, Group[]>();
  groups.forEach((group) => {
    const siblings = byParent.get(group.parentId) ?? [];
    siblings.push(group);
    byParent.set(group.parentId, siblings);
  });
  byParent.forEach((siblings) =>
    siblings.sort((a, b) => a.order - b.order)
  );

  const seen = new Set<string>();
  const build = (
    parentId: string | undefined,
    level: number
  ): GroupWithChildren[] =>
    (byParent.get(parentId) ?? [])
      .filter((group) => !seen.has(group.id))
      .map((group) => {
        seen.add(group.id);
        return { ...group, children: build(group.id, level + 1), level };
      });

  return build(undefined, 0);
}
