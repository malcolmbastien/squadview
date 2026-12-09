import type * as cola from "webcola";
import type { Category, Connection, LayoutMode } from "@/types";

export type { LayoutMode } from "@/types";

export interface LayoutNode extends cola.Node {
  id: string;
  cardCategory: Category;
  width: number;
  height: number;
  x: number;
  y: number;
  px?: number;
  py?: number;
  fixed?: number;
}

export interface LayoutLink {
  source: number;
  target: number;
  id: string;
  connection: Connection;
}

export interface LayoutGroup {
  id: string;
  parentId?: string;
  leaves: number[] | LayoutNode[];
  groups?: number[] | LayoutGroup[];
  padding: number;
  bounds?: cola.Rectangle;
}

export interface LayoutData {
  nodes: LayoutNode[];
  links: LayoutLink[];
  groups: LayoutGroup[];
}

export interface LayoutInput {
  data: LayoutData;
  width: number;
  height: number;
  /** Last settled positions, used by stable/incremental layouts. */
  previousPositions: Record<string, { x: number; y: number }>;
  /** Node ids that should keep their previous position when possible. */
  pinnedIds?: Set<string>;
}

export interface LayoutHandle {
  /** Restart the simulation after a drag (force layouts only). */
  resume?: () => void;
  /** Freeze the simulation without discarding the graph. */
  pause?: () => void;
  stop?: () => void;
  /** Register a callback fired whenever computed positions change. */
  onTick?: (listener: () => void) => void;
}

export interface LayoutStrategy {
  id: LayoutMode;
  label: string;
  description: string;
  /** Computes positions in place on input.data and returns lifecycle hooks. */
  compute: (input: LayoutInput) => LayoutHandle;
}
