import { useEffect, useRef, useMemo, useCallback, useState, memo } from "react";
import * as d3 from "d3";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { useNetworkStore } from "@/stores/networkStore";
import {
  GraphToolbar,
  GraphLegend,
  GraphDetailsPanel,
} from "@/components/GraphView";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS_SINGULAR,
  LAYOUT_CONSTANTS,
} from "@/constants";
import {
  CardType,
  Category,
  ConnectionType,
  type Card,
  type Connection,
} from "@/types";
import {
  getLayoutStrategy,
  type LayoutGroup,
  type LayoutHandle,
  type LayoutLink,
  type LayoutNode,
} from "@/components/NetworkView/layout";

const RELATION_COLORS: Record<ConnectionType, string> = {
  [ConnectionType.MANAGES]: "#f59e0b",
  [ConnectionType.HOSTS]: "#8b5cf6",
  [ConnectionType.INFORMS]: "#0ea5e9",
  [ConnectionType.DEPENDS_ON]: "#f43f5e",
  [ConnectionType.OWNS]: "#059669",
  [ConnectionType.USES]: "#0d9488",
};

const TYPE_ICONS: Record<CardType, string> = {
  [CardType.DEMAND]: "record_voice_over",
  [CardType.TEAM]: "groups",
  [CardType.RITUAL]: "calendar_today",
  [CardType.WORK_ITEM]: "layers",
  [CardType.WORK]: "view_kanban",
  [CardType.SYSTEM]: "dns",
};

const TYPE_COLORS: Record<CardType, string> = {
  [CardType.DEMAND]: "#b45309",
  [CardType.TEAM]: "#6d28d9",
  [CardType.RITUAL]: "#0e7490",
  [CardType.WORK_ITEM]: "#c2410c",
  [CardType.WORK]: "#1d4ed8",
  [CardType.SYSTEM]: "#4338ca",
};

function linkStroke(connection: Connection): string {
  return connection.type ? RELATION_COLORS[connection.type] : "#94a3b8";
}

const MAX_LINK_LABEL_LENGTH = 22;

/** Keep connector labels compact so they fit between spaced-out nodes. */
function linkLabelText(connection: Connection): string {
  const description = connection.description ?? "";
  return description.length > MAX_LINK_LABEL_LENGTH
    ? `${description.slice(0, MAX_LINK_LABEL_LENGTH - 1)}…`
    : description;
}

/** Marker id for a connection's arrowhead, color-matched to its relationship. */
function arrowMarkerId(connection: Connection, end: "start" | "end"): string {
  return `arrowhead-${end}${connection.type ? `-${connection.type}` : ""}`;
}

interface GraphFilters {
  hiddenCategories?: Category[];
  hiddenTypes?: CardType[];
  hiddenRelations?: ConnectionType[];
  collapsedGroupIds?: string[];
  focusCardId?: string;
}

export interface WebColaViewProps {
  onNodeClick?: (card: Card) => void;
  onSelectCard?: (card: Card) => void;
  onClearSelection?: () => void;
  onInspectCard?: (card: Card) => void;
  onTraceFlow?: (card: Card) => void;
  onOpenCanvas?: (card: Card) => void;
  onEditCard?: (card: Card) => void;
  onCreateConnection?: (sourceId: string, targetId: string) => void;
  onToggleGroup?: (groupId: string) => void;
  editingCardId?: string;
  selectedCardId?: string;
  selectedGroupId?: string | null;
  filters?: GraphFilters;
}

// Graph-specific node/link/group shapes shared with layout strategies.
interface Node extends LayoutNode {
  card: Card;
  /** Painted size; the layout size adds spacing on top of this. */
  visualWidth: number;
  visualHeight: number;
}

type Link = LayoutLink;
type Group = LayoutGroup;

// Type guard to distinguish between Node and Group in drag handlers
function isGroup(d: Node | Group): d is Group {
  return (d as Group).leaves !== undefined;
}

function boundsSize(bounds: LayoutGroup["bounds"]): { width: number; height: number } {
  if (!bounds) return { width: 0, height: 0 };
  const width = typeof bounds.width === "function"
    ? (bounds.width as () => number)()
    : Number(bounds.width);
  const height = typeof bounds.height === "function"
    ? (bounds.height as () => number)()
    : Number(bounds.height);
  return { width, height };
}

interface FitTransform {
  x: number;
  y: number;
  k: number;
}

/** Frame every visible node and group inside the given viewport size. */
function computeFitTransform(
  nodes: Node[],
  groups: Group[],
  viewportWidth: number,
  viewportHeight: number,
  screenPadding = 56
): FitTransform | null {
  if (nodes.length === 0) return null;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  nodes.forEach((node) => {
    minX = Math.min(minX, node.x - node.width / 2);
    maxX = Math.max(maxX, node.x + node.width / 2);
    minY = Math.min(minY, node.y - node.height / 2);
    maxY = Math.max(maxY, node.y + node.height / 2);
  });

  // Groups extend beyond their nodes (padding plus the title capsule), so
  // include their bounds or the group name can end up clipped at the edge.
  groups.forEach((group) => {
    if (!group.bounds) return;
    const { width: groupWidth, height: groupHeight } = boundsSize(group.bounds);
    const groupX = Number(group.bounds.x) || 0;
    const groupY = Number(group.bounds.y) || 0;
    minX = Math.min(minX, groupX);
    maxX = Math.max(maxX, groupX + groupWidth);
    minY = Math.min(minY, groupY);
    maxY = Math.max(maxY, groupY + groupHeight);
  });

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;

  const contentWidth = Math.max(maxX - minX, 1);
  const contentHeight = Math.max(maxY - minY, 1);
  const k = Math.min(
    Math.max(viewportWidth - screenPadding * 2, 1) / contentWidth,
    Math.max(viewportHeight - screenPadding * 2, 1) / contentHeight,
    2
  );
  return {
    x: viewportWidth / 2 - ((minX + maxX) / 2) * k,
    y: viewportHeight / 2 - ((minY + maxY) / 2) * k,
    k,
  };
}

// Category-colored node border — shared by initial paint and all reset paths.
function nodeStrokeColor(node: Node): string {
  return (
    CATEGORY_COLORS[node.card.category as keyof typeof CATEGORY_COLORS]?.primary ??
    "#64748b"
  );
}

const COLORS = {
  light: {
    background: "#f8fafc",
    gridDot: "#cbd5e1",
    edgeStroke: "#94a3b8",
    labelFill: "#334155",
    labelBackground: "rgba(255, 255, 255, 0.95)",
    highlight: "#fbbf24",
  },
  dark: {
    background: "#141e33",
    gridDot: "#2b3850",
    edgeStroke: "#475569",
    labelFill: "#e2e8f0",
    labelBackground: "rgba(15, 23, 42, 0.95)",
    highlight: "#fbbf24",
  },
};

export const WebColaView = memo(function WebColaView({
  onNodeClick,
  onSelectCard,
  onClearSelection,
  onInspectCard,
  onTraceFlow,
  onOpenCanvas,
  onEditCard,
  onCreateConnection,
  onToggleGroup,
  editingCardId,
  selectedCardId,
  selectedGroupId,
  filters,
}: WebColaViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const layoutHandleRef = useRef<LayoutHandle | null>(null);
  const [layoutNonce, setLayoutNonce] = useState(0);
  const nodeElementsRef = useRef<d3.Selection<
    d3.BaseType,
    Node,
    d3.BaseType,
    unknown
  > | null>(null);
  const editingCardIdRef = useRef<string | undefined>(editingCardId);
  const selectedCardIdRef = useRef<string | undefined>(selectedCardId);
  const onNodeClickRef = useRef(onNodeClick);
  const onSelectCardRef = useRef(onSelectCard);
  const onCreateConnectionRef = useRef(onCreateConnection);
  const onToggleGroupRef = useRef(onToggleGroup);
  const [connecting, setConnecting] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [relatedHighlightId, setRelatedHighlightId] = useState<string | null>(
    null
  );
  const [focusHighlightId, setFocusHighlightId] = useState<string | null>(null);
  const labelsVisibleRef = useRef(labelsVisible);

  // Keep callbacks stable so changing them never restarts the simulation.
  useEffect(() => {
    onNodeClickRef.current = onNodeClick;
    onSelectCardRef.current = onSelectCard;
    onCreateConnectionRef.current = onCreateConnection;
    onToggleGroupRef.current = onToggleGroup;
  }, [onNodeClick, onSelectCard, onCreateConnection, onToggleGroup]);

  useEffect(() => {
    labelsVisibleRef.current = labelsVisible;
    const element = svgRef.current;
    if (!element) return;
    const svg = d3.select(element);
    svg
      .selectAll(".link-description-group")
      .style("display", labelsVisible ? "inline" : "none");
  }, [labelsVisible]);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDescendantOf = useGroupStore((state) => state.isDescendantOf);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  // Filter cards by selected group, collapsed ancestors, category and type.
  const cards = useMemo(() => {
    const hiddenCategories = new Set(filters?.hiddenCategories ?? []);
    const hiddenTypes = new Set(filters?.hiddenTypes ?? []);
    const collapsed = new Set(filters?.collapsedGroupIds ?? []);
    const underCollapsed = (groupId?: string): boolean => {
      let current = groupId;
      const seen = new Set<string>();
      while (current && !seen.has(current)) {
        if (collapsed.has(current)) return true;
        seen.add(current);
        current = groupsMap.get(current)?.parentId;
      }
      return false;
    };

    return Array.from(cardsMap.values()).filter((card) => {
      if (hiddenCategories.has(card.category) || hiddenTypes.has(card.type)) return false;
      if (underCollapsed(card.groupId)) return false;
      if (!selectedGroupId) return true;
      return (
        card.groupId === selectedGroupId ||
        isDescendantOf(card.groupId, selectedGroupId)
      );
    });
  }, [cardsMap, selectedGroupId, isDescendantOf, groupsMap, filters]);

  const visibleCardIds = useMemo(
    () => new Set(cards.map((c) => c.id)),
    [cards],
  );

  const connections = useMemo(() => {
    const hiddenRelations = new Set(filters?.hiddenRelations ?? []);
    return Array.from(connectionsMap.values()).filter((conn) => {
      if (conn.type && hiddenRelations.has(conn.type)) return false;
      return (
        visibleCardIds.has(conn.sourceCardId) &&
        visibleCardIds.has(conn.targetCardId)
      );
    });
  }, [connectionsMap, visibleCardIds, filters]);

  const groupsArray = useMemo(() => {
    const allGroups = Array.from(groupsMap.values());
    if (!selectedGroupId) return allGroups;

    return allGroups.filter(
      (group) =>
        group.id === selectedGroupId ||
        isDescendantOf(group.id, selectedGroupId),
    );
  }, [groupsMap, selectedGroupId, isDescendantOf]);

  // Build data exactly like the working example
  const data = useMemo(() => {
    // Degree drives node size so hubs stand out.
    const degree = new Map<string, number>();
    connections.forEach((conn) => {
      degree.set(conn.sourceCardId, (degree.get(conn.sourceCardId) ?? 0) + 1);
      degree.set(conn.targetCardId, (degree.get(conn.targetCardId) ?? 0) + 1);
    });

    // Create nodes
    const nodes: Node[] = cards.map((card, i) => {
      const connectionsCount = Math.min(degree.get(card.id) ?? 0, 6);
      const visualWidth = 180 + connectionsCount * 6;
      const visualHeight = 80 + connectionsCount * 2;
      // The layout works with a slightly larger footprint than the painted
      // box so `avoidOverlaps` leaves visible space for edges and labels.
      const width = visualWidth + LAYOUT_CONSTANTS.NODE_HORIZONTAL_GAP;
      const height = visualHeight + LAYOUT_CONSTANTS.NODE_VERTICAL_GAP;

      // Restore a user-dragged position when one exists; otherwise seed a
      // spread-out grid. A compact diagonal seed can trap the stress solver
      // in a near-linear layout when edge lengths grow.
      const saved = useNetworkStore.getState().nodePositions[card.id];
      const columns = Math.max(1, Math.ceil(Math.sqrt(cards.length)));
      const seedX = 120 + (i % columns) * 260;
      const seedY = 120 + Math.floor(i / columns) * 200;
      return {
        id: card.id,
        card,
        cardCategory: card.category,
        width: width,
        height: height,
        visualWidth,
        visualHeight,
        x: saved?.x ?? seedX,
        y: saved?.y ?? seedY,
      };
    });

    // Create links with NUMERIC indices (like working example)
    const links: Link[] = [];
    connections.forEach((conn) => {
      const sourceIdx = nodes.findIndex((n) => n.id === conn.sourceCardId);
      const targetIdx = nodes.findIndex((n) => n.id === conn.targetCardId);
      if (sourceIdx >= 0 && targetIdx >= 0) {
        links.push({
          source: sourceIdx,
          target: targetIdx,
          id: conn.id,
          connection: conn,
        });
      }
    });

    // Create groups with NUMERIC indices
    const allGroups = groupsArray;
    const groupArray: Group[] = [];
    const groupIndexMap = new Map<string, number>();

    // 1. Identify which groups are "active" (have nodes or will have children)
    const activeGroupIds = new Set<string>();
    cards.forEach((card) => {
      if (card.groupId) {
        let gid: string | undefined = card.groupId;
        while (gid) {
          activeGroupIds.add(gid);
          gid = groupsMap.get(gid)?.parentId;
        }
      }
    });

    // 2. Initialize groups in the array
    allGroups.forEach((groupData) => {
      if (activeGroupIds.has(groupData.id)) {
        groupIndexMap.set(groupData.id, groupArray.length);
        groupArray.push({
          id: groupData.id,
          parentId: groupData.parentId,
          leaves: [],
          padding: LAYOUT_CONSTANTS.GROUP_PADDING,
        });
      }
    });

    // 3. Assign node indices to group leaves
    nodes.forEach((node, index) => {
      const gid = cardsMap.get(node.id)?.groupId;
      if (gid && groupIndexMap.has(gid)) {
        const gIdx = groupIndexMap.get(gid)!;
        (groupArray[gIdx].leaves as number[]).push(index);
      }
    });

    // 4. Assign child group indices
    groupArray.forEach((group) => {
      const groupData = groupsMap.get(group.id);
      if (groupData) {
        const childGroups = allGroups.filter(
          (g) => g.parentId === groupData.id,
        );
        const childIndices: number[] = [];
        childGroups.forEach((child) => {
          const childIdx = groupIndexMap.get(child.id);
          if (childIdx !== undefined) {
            childIndices.push(childIdx);
          }
        });
        if (childIndices.length > 0) {
          (group.groups as number[]) = childIndices;
        }
      }
    });

    return { nodes, links, groups: groupArray };
  }, [cards, connections, groupsArray, cardsMap, groupsMap]);

  // Only topology changes should restart the simulation. Titles, colors and the
  // theme are restyled in place; including them previously re-randomized every
  // node position on a rename or dark-mode toggle.
  const layoutKey = useMemo(() => {
    const nodeIds = data.nodes.map((n) => n.id).sort().join(",");
    const linkIds = data.links.map((l) => l.id).sort().join(",");
    const groupIds = data.groups.map((g) => g.id).sort().join(",");
    return `${nodeIds}|${linkIds}|${groupIds}|${layoutNonce}`;
  }, [data, layoutNonce]);

  useEffect(() => {
    if (!containerRef.current || !svgRef.current) return;

    const container = containerRef.current;
    const svg = d3.select(svgRef.current);
    const width = container.clientWidth;
    const height = container.clientHeight;

    svg.selectAll("*").remove();
    svg
      .attr("width", width)
      .attr("height", height)
      .style("user-select", "none")
      .style("-webkit-user-select", "none");

    // Add arrow markers and patterns
    const defs = svg.append("defs");

    // Grid pattern
    defs
      .append("pattern")
      .attr("id", "grid-pattern")
      .attr("width", 24)
      .attr("height", 24)
      .attr("patternUnits", "userSpaceOnUse")
      .append("circle")
      .attr("cx", 1)
      .attr("cy", 1)
      .attr("r", 1)
      .attr("fill", themeColors.gridDot);

    // Node shadow filter
    const filter = defs
      .append("filter")
      .attr("id", "node-shadow")
      .attr("x", "-20%")
      .attr("y", "-20%")
      .attr("width", "140%")
      .attr("height", "140%");

    filter
      .append("feGaussianBlur")
      .attr("in", "SourceAlpha")
      .attr("stdDeviation", 1.5)
      .attr("result", "blur");

    filter
      .append("feOffset")
      .attr("in", "blur")
      .attr("dx", 0)
      .attr("dy", 1)
      .attr("result", "offsetBlur");

    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "offsetBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Arrowheads are markers, so they cannot inherit the line's dash pattern.
    // Give every relationship type its own colored marker (plus a neutral
    // fallback for legacy connections without a type) so the arrow matches
    // the legend instead of always rendering grey.
    const addArrowhead = (id: string, orient: string, fill: string) => {
      defs
        .append("marker")
        .attr("id", id)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 8) // Reduced from 9 to pull arrow slightly back from the very edge
        .attr("refY", 0)
        .attr("markerWidth", 5) // Reduced from 6
        .attr("markerHeight", 5) // Reduced from 6
        .attr("orient", orient)
        .append("path")
        .attr("d", "M0,-5L10,0L0,5")
        .attr("fill", fill);
    };

    addArrowhead("arrowhead-end", "auto", themeColors.edgeStroke);
    addArrowhead("arrowhead-start", "auto-start-reverse", themeColors.edgeStroke);
    (Object.entries(RELATION_COLORS) as [ConnectionType, string][]).forEach(
      ([type, color]) => {
        addArrowhead(`arrowhead-end-${type}`, "auto", color);
        addArrowhead(`arrowhead-start-${type}`, "auto-start-reverse", color);
      }
    );

    const strategy = getLayoutStrategy("force");
    const g = svg.append("g");

    // Background grid
    svg
      .insert("rect", ":first-child")
      .attr("width", "100%")
      .attr("height", "100%")
      .attr("fill", "url(#grid-pattern)");

    // Fix 1: Zoom filtering to prevent interference with dragging
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .filter((event) => {
        // Allow zooming with wheel everywhere
        if (event.type === "wheel") return true;

        // Enable pan with middle mouse button at all times
        // Left mouse button only works on SVG background (not on nodes/links)
        const e = event as unknown as MouseEvent;
        const target = e.target as HTMLElement;
        // Middle mouse (button 1) works everywhere, left mouse (button 0) only on SVG
        const isMiddleMouse = e.button === 1;
        const isLeftMouseOnBackground =
          e.button === 0 && target.tagName === "svg";
        return !e.ctrlKey && (isMiddleMouse || isLeftMouseOnBackground);
      })
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
        // Connector labels are controlled only by the toolbar toggle so they
        // never disappear silently during zooming.
        const k = event.transform.k;
        svg
          .selectAll(".link-description-group")
          .style("display", labelsVisibleRef.current ? "inline" : "none");
        // Type badges are a visual encoding, so they survive lower zoom levels.
        svg
          .selectAll(".node-type-badge, .node-type-icon")
          .style("display", k >= 0.45 ? "inline" : "none");
        svg
          .selectAll(".node-category")
          .style("display", k >= 0.7 ? "inline" : "none");
      });
    zoomRef.current = zoom;
    svg.call(zoom);

    // Layering: Groups at back, then links, then nodes/labels at front
    const groupsGroup = g.append("g").attr("class", "groups-layer");
    const linksGroup = g
      .append("g")
      .attr("class", "links-layer")
      .style("pointer-events", "none");
    const nodesGroup = g.append("g").attr("class", "nodes-layer");
    // Labels sit above nodes so short connectors cannot hide them; pointer
    // events stay on the label so clicks do not reach group boundaries.
    const linkLabelsGroup = g
      .append("g")
      .attr("class", "link-labels-layer")
      .style("pointer-events", "none");

    // Layout is computed by the selected strategy. Force keeps WebCola; other
    // strategies produce deterministic positions without a live simulation.
    // Create a categorical color scale for groups to ensure they are distinct
    const colorScale = d3.scaleOrdinal(d3.schemeTableau10);

    // Draw groups
    const group = groupsGroup
      .selectAll(".group")
      .data(data.groups)
      .join("rect")
      .attr("class", "group")
      .attr("rx", 24) // Match design
      .attr("ry", 24)
      .attr("stroke", (d: Group) => groupsMap.get(d.id)?.color || colorScale(d.id))
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "8,4") // Dashed border like design
      .style("fill", (d: Group) => {
        const baseColor = groupsMap.get(d.id)?.color || colorScale(d.id);

        // Convert hex to RGB for blending
        const hex = baseColor.replace("#", "");
        const r = parseInt(hex.substring(0, 2), 16);
        const gVal = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);

        if (isDarkMode) {
          return `rgba(${r}, ${gVal}, ${b}, 0.05)`;
        }
        return `rgba(${r}, ${gVal}, ${b}, 0.03)`;
      })
      .style("cursor", "move")
      .style("pointer-events", "all");

    // Draw group labels (capsule style)
    const groupLabelGroup = groupsGroup
      .selectAll(".group-label-container")
      .data(data.groups)
      .join("g")
      .attr("class", "group-label-container");

    groupLabelGroup
      .append("rect")
      .attr("rx", 12)
      .attr("ry", 12)
      .attr("height", 24)
      .attr("fill", (d: Group) => groupsMap.get(d.id)?.color || themeColors.background)
      .style("opacity", 0.9);

    groupLabelGroup
      .append("text")
      .attr("class", "group-label")
      .attr("text-anchor", "middle")
      .attr("font-size", "14px")
      .attr("font-weight", "bold")
      .attr("fill", "#ffffff")
      .attr("text-transform", "uppercase")
      .attr("dy", "16px")
      .style("pointer-events", "none")
      .style("user-select", "none")
      .text((d: Group) => groupsMap.get(d.id)?.name || "");

    groupLabelGroup
      .append("title")
      .text("Click to collapse or expand this group");

    // Draw links
    const link = linksGroup
      .selectAll(".link")
      .data(data.links)
      .join("line")
      .attr("class", "link")
      .style("fill", "none")
      .each(function (d: Link) {
        d3.select(this)
          .append("title")
          .text(
            `${d.connection.type ?? "relates to"}${
              d.connection.description ? `: ${d.connection.description}` : ""
            }`
          );
      })
      .attr("stroke", (d: Link) => linkStroke(d.connection))
      .attr("stroke-width", 2)
      .style(
        "transition",
        "opacity 0.3s ease-in-out, stroke 0.3s ease-in-out, stroke-width 0.3s ease-in-out",
      )
      .attr("marker-end", (d: Link) => {
        const dir = d.connection.direction;
        return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
          ? `url(#${arrowMarkerId(d.connection, "end")})`
          : "none";
      })
      .attr("marker-start", (d: Link) => {
        const dir = d.connection.direction;
        return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
          ? `url(#${arrowMarkerId(d.connection, "start")})`
          : "none";
      });

    // Draw link descriptions with background. The label itself captures
    // pointer events so a click cannot fall through to the group boundary
    // underneath and collapse that section of the graph.
    const linkDescriptionGroup = linkLabelsGroup
      .selectAll(".link-description-group")
      .data(data.links.filter((d) => d.connection.description))
      .join("g")
      .attr("class", "link-description-group")
      .style("display", labelsVisibleRef.current ? "inline" : "none")
      .style("pointer-events", "auto")
      .style("user-select", "none")
      .style("transition", "opacity 0.2s ease-out");

    // Add background rect for better readability
    linkDescriptionGroup
      .append("rect")
      .attr("class", "link-description-bg")
      .attr("rx", 4)
      .attr("ry", 4)
      .attr("fill", themeColors.labelBackground)
      .style("filter", "drop-shadow(0 1px 2px rgba(0,0,0,0.1))");

    // Add text label, kept compact and truncating long copy.
    linkDescriptionGroup
      .append("text")
      .attr("class", "link-description")
      .attr("font-size", "12px")
      .attr("fill", themeColors.labelFill)
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .text((d) => linkLabelText(d.connection));

    linkDescriptionGroup
      .append("title")
      .text((d) => d.connection.description ?? "");

    // Draw nodes
    const pad = 3;
    const nodeElements = nodesGroup
      .selectAll(".node-group")
      .data(data.nodes)
      .join("g")
      .attr("class", "node-group")
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", (d: Node) => `Select ${d.card.title}`)
      .style("cursor", "move")
      .style("filter", "url(#node-shadow)")
      .style("transition", "opacity 0.3s ease-in-out");

    // Store reference for editing highlight effect
    nodeElementsRef.current = nodeElements;

    // Native SVG tooltip: prefer the card's description, which gives context
    // on hover. Fall back to the title when no description exists.
    nodeElements
      .append("title")
      .text((d: Node) => d.card.description?.trim() || d.card.title);

    // Node body
    nodeElements
      .append("rect")
      .attr("class", "node")
      .attr("rx", 12)
      .attr("ry", 12)
      .attr("width", (d: Node) => d.visualWidth - 2 * pad)
      .attr("height", (d: Node) => d.visualHeight - 2 * pad)
      .attr("x", (d: Node) => -d.visualWidth / 2 + pad)
      .attr("y", (d: Node) => -d.visualHeight / 2 + pad)
      .style("fill", (d: Node) => {
        const category = d.card.category as keyof typeof CATEGORY_COLORS;
        const colors = CATEGORY_COLORS[category];
        if (!colors) return "#94a3b8";
        return colors.primary;
      })
      .attr("stroke", (d: Node) => nodeStrokeColor(d))
      .attr("stroke-width", 2)
      .style(
        "transition",
        "stroke 0.3s ease-in-out, stroke-width 0.3s ease-in-out",
      );

    // Card Header (Category Label)
    nodeElements
      .append("text")
      .attr("class", "node-category")
      .attr("text-anchor", "middle")
      .attr("font-size", "12px")
      .attr("font-weight", "bold")
      .attr("font-family", "monospace")
      .attr("fill", "#ffffff")
      .attr("opacity", 0.9)
      .attr("y", -18)
      .style("pointer-events", "none")
      .text((d: Node) => {
        const label =
          CATEGORY_LABELS_SINGULAR[
            d.card.category as keyof typeof CATEGORY_LABELS_SINGULAR
          ];
        return label.toUpperCase();
      });

    // Prominent type badge: a white disc with a type-colored glyph.
    nodeElements
      .append("circle")
      .attr("class", "node-type-badge")
      .attr("r", 12)
      .attr("cx", (d: Node) => -d.visualWidth / 2 + 20)
      .attr("cy", (d: Node) => -d.visualHeight / 2 + 20)
      .attr("fill", "rgba(255, 255, 255, 0.95)")
      .attr("stroke", "rgba(255, 255, 255, 0.6)")
      .attr("stroke-width", 1)
      .style("filter", "drop-shadow(0 1px 2px rgba(0,0,0,0.25))")
      .style("pointer-events", "none");

    nodeElements
      .append("text")
      .attr("class", "node-type-icon")
      .attr("font-family", "Material Icons")
      .attr("font-size", "15px")
      .attr("font-weight", "bold")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("fill", (d: Node) => TYPE_COLORS[d.card.type] ?? "#334155")
      .attr("x", (d: Node) => -d.visualWidth / 2 + 20)
      .attr("y", (d: Node) => -d.visualHeight / 2 + 20)
      .style("pointer-events", "none")
      .text((d: Node) => TYPE_ICONS[d.card.type] ?? "description");

    // Card Title
    nodeElements
      .append("text")
      .attr("class", "label")
      .attr("text-anchor", "middle")
      .attr("font-size", "16px")
      .attr("font-weight", "bold")
      .attr("fill", "#ffffff")
      .attr("y", 12)
      .style("pointer-events", "none")
      .each(function (d: Node) {
        const text = d3.select(this);
        const words = d.card.title.split(/\s+/).reverse();
        const width = d.visualWidth - 30;

        let word;
        let line: string[] = [];
        const lines: string[] = [];
        const measureTspan = text.append("tspan").attr("x", 0).attr("dy", 0);

        while ((word = words.pop())) {
          line.push(word);
          measureTspan.text(line.join(" "));
          if (
            (measureTspan.node() as SVGTSpanElement).getComputedTextLength() >
              width &&
            line.length > 1
          ) {
            line.pop();
            lines.push(line.join(" "));
            line = [word];
          }
        }
        lines.push(line.join(" "));
        measureTspan.remove();

        const numLines = lines.length;
        const startDy = 12 - (numLines - 1) * 7; // Adjusted for fixed height

        lines.forEach((lineText, i) => {
          text
            .append("tspan")
            .attr("x", 0)
            .attr("y", startDy + i * 14)
            .text(lineText);
        });
      });

    // Selection badge: a small check beside the node so a persistent selection
    // is distinguishable from a transient hover outline.
    const selectionBadge = nodeElements
      .append("g")
      .attr("class", "node-selection-badge")
      .attr("aria-hidden", "true")
      .style("pointer-events", "none")
      .style("display", "none");
    selectionBadge
      .append("circle")
      .attr("r", 9)
      .attr("cx", (d: Node) => d.visualWidth / 2 - 10)
      .attr("cy", (d: Node) => -d.visualHeight / 2 + 10)
      .attr("fill", themeColors.highlight)
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);
    selectionBadge
      .append("path")
      .attr("d", "M -4 0 L -1 3 L 5 -4")
      .attr("fill", "none")
      .attr("stroke", "#0f172a")
      .attr("stroke-width", 2)
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round")
      .attr(
        "transform",
        (d: Node) =>
          `translate(${d.visualWidth / 2 - 10},${-d.visualHeight / 2 + 10})`
      );

    // Track drag state to distinguish between click and actual drag
    let dragStartX = 0;
    let dragStartY = 0;
    let hasDragged = false;
    let suppressNextNodeClick = false;
    let connectSource: Node | null = null;
    let previewLine: d3.Selection<SVGLineElement, unknown, null, undefined> | null = null;
    const DRAG_THRESHOLD = 5; // screen pixels - movement beyond this counts as a drag
    const isShiftDrag = (event: { sourceEvent: Event }) =>
      Boolean((event.sourceEvent as MouseEvent).shiftKey);
    // Drag events carry graph-space coordinates, which shrink as the view zooms
    // out. Measure the threshold in screen pixels instead so clicks are not
    // mistaken for drags when the graph is framed at a small scale.
    const clientPoint = (event: { sourceEvent: Event }): { x: number; y: number } => {
      const source = event.sourceEvent as MouseEvent & TouchEvent;
      const touch = source.touches?.[0] ?? source.changedTouches?.[0];
      return touch
        ? { x: touch.clientX, y: touch.clientY }
        : { x: source.clientX, y: source.clientY };
    };

    // Groups are no longer handed to WebCola, so their leaves and child
    // groups remain numeric indices rather than resolved object references.
    const resolveGroupNodes = (group: Group): Node[] =>
      group.leaves
        .map((leaf) =>
          typeof leaf === "number" ? data.nodes[leaf] : (leaf as Node)
        )
        .filter((node): node is Node => Boolean(node));
    const resolveChildGroups = (group: Group): Group[] =>
      (group.groups ?? [])
        .map((child) =>
          typeof child === "number" ? data.groups[child] : (child as Group)
        )
        .filter((child): child is Group => Boolean(child));

    // Fix 2: Enhanced Drag Behavior with Alpha Restart
    const drag = d3
      .drag<SVGGElement, Node | Group>()
      // d3 suppresses the follow-up click as soon as the pointer moves at all.
      // Allow the same small jitter as the drag threshold so normal clicks
      // (and slightly shaky ones) still select the node.
      .clickDistance(DRAG_THRESHOLD)
      .subject(function (_event, d) {
        if (isGroup(d)) {
          // For groups, use bounds as position
          return { x: d.bounds?.x || 0, y: d.bounds?.y || 0 };
        }
        // For nodes, return the node object itself (has x, y)
        return d;
      })
      .on("start", (event, d) => {
        const point = clientPoint(event);
        dragStartX = point.x;
        dragStartY = point.y;
        hasDragged = false;
        if (!isGroup(d) && isShiftDrag(event) && onCreateConnectionRef.current) {
          connectSource = d;
          setConnecting(true);
          previewLine = g
            .append("line")
            .attr("class", "connection-preview")
            .attr("stroke", "#135bec")
            .attr("stroke-width", 3)
            .attr("stroke-dasharray", "6,4")
            .attr("x1", d.x)
            .attr("y1", d.y)
            .attr("x2", d.x)
            .attr("y2", d.y);
        }
      })
      .on("drag", (event, d) => {
        if (connectSource && previewLine) {
          previewLine
            .attr("x1", connectSource.x)
            .attr("y1", connectSource.y)
            .attr("x2", event.x)
            .attr("y2", event.y);
          return;
        }
        const point = clientPoint(event);
        const dx = point.x - dragStartX;
        const dy = point.y - dragStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (!hasDragged && distance > DRAG_THRESHOLD) {
          hasDragged = true;
          // Wake up the simulation
          layoutHandleRef.current?.resume?.();

          if (isGroup(d)) {
            const setFixed = (g: Group, val: number) => {
              resolveGroupNodes(g).forEach((node) => {
                node.fixed = val;
              });
              resolveChildGroups(g).forEach((childGroup) => {
                setFixed(childGroup, val);
              });
            };
            setFixed(d, 1);
          } else {
            d.fixed = 1;
          }
        }

        if (hasDragged) {
          layoutHandleRef.current?.resume?.();
          if (isGroup(d)) {
            const moveX = event.dx;
            const moveY = event.dy;
            const moveGroupContents = (g: Group) => {
              resolveGroupNodes(g).forEach((node) => {
                node.x += moveX;
                node.y += moveY;
                node.px = node.x;
                node.py = node.y;
              });
              resolveChildGroups(g).forEach((childGroup) => {
                moveGroupContents(childGroup);
              });
            };
            moveGroupContents(d);
          } else {
            d.x = event.x;
            d.y = event.y;
            d.px = event.x;
            d.py = event.y;
          }
          // Strategies without a live simulation repaint on drag directly.
          if (!layoutHandleRef.current?.resume) paint();
        }
      })
      .on("end", (event, d) => {
        if (connectSource) {
          const source = connectSource;
          const target = data.nodes.find(
            (node) =>
              node !== source &&
              Math.abs(node.x - event.x) <= node.width / 2 &&
              Math.abs(node.y - event.y) <= node.height / 2
          );
          if (target) {
            onCreateConnectionRef.current?.(source.card.id, target.card.id);
          }
          previewLine?.remove();
          previewLine = null;
          connectSource = null;
          setConnecting(false);
          hasDragged = false;
          return;
        }
        if (hasDragged) {
          if (isGroup(d)) {
            const setFixed = (g: Group, val: number) => {
              resolveGroupNodes(g).forEach((node) => {
                node.fixed = val;
              });
              resolveChildGroups(g).forEach((childGroup) => {
                setFixed(childGroup, val);
              });
            };
            setFixed(d, 0);
          } else {
            d.fixed = 0;
            useNetworkStore
              .getState()
              .setNodePosition(d.card.id, { x: d.x, y: d.y });
          }
          // Let simulation cool down naturally - it will stop when alpha reaches threshold
        } else if (!isGroup(d)) {
          // The node may have shifted between mousedown and mouseup while the
          // layout settles, in which case the browser targets the click at a
          // common ancestor and the node never sees it. Treat the release as a
          // click so selection is not silently lost.
          selectNode(d.card);
          suppressNextNodeClick = true;
          window.setTimeout(() => {
            suppressNextNodeClick = false;
          }, 0);
        }
        hasDragged = false;
      });

    // Apply drag to nodes and group boundaries. d3's selection generics are
    // invariant, so adapt the union-datum behavior to each concrete selection.
    nodeElements.call(
      drag as unknown as (selection: typeof nodeElements) => void,
    );
    group.call(drag as unknown as (selection: typeof group) => void);

    // Selection-first click, with keyboard parity. Editing is an explicit action.
    const selectNode = (card: Card) => {
      if (onSelectCardRef.current) onSelectCardRef.current(card);
      else onNodeClickRef.current?.(card);
    };
    nodeElements
      .on("click", (event: PointerEvent, d: Node) => {
        // D3 drag suppresses click events if a drag occurred
        event.stopPropagation();
        if (suppressNextNodeClick) {
          suppressNextNodeClick = false;
          return;
        }
        selectNode(d.card);
      })
      .on("keydown", (event: KeyboardEvent, d: Node) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectNode(d.card);
        }
      });

    // Only the group label toggles collapse/expand. Clicking the large group
    // background should not hide its contents by accident.
    groupLabelGroup
      .style("cursor", "pointer")
      .on("click", (event: PointerEvent, d: Group) => {
        event.stopPropagation();
        if (!hasDragged) onToggleGroupRef.current?.(d.id);
      });

    // Hover handler
    nodeElements
      .on("mouseenter", (_event: MouseEvent, d: Node) => {
        const hoveredNode = d;
        const connectedNodes = new Set<Node>();
        const connectedLinkIds = new Set<string>();

        data.links.forEach((l) => {
          const linkSource = l.source as unknown as Node;
          const linkTarget = l.target as unknown as Node;
          if (linkSource === hoveredNode || linkTarget === hoveredNode) {
            connectedLinkIds.add(l.id);
            connectedNodes.add(linkSource);
            connectedNodes.add(linkTarget);
          }
        });

        nodeElements.each(function (nodeData) {
          const element = d3.select(this);
          const isHighlighted =
            nodeData === hoveredNode || connectedNodes.has(nodeData);

          if (isHighlighted) {
            element
              .select("rect")
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 3);
            element.style("opacity", 1);
          } else {
            element.style("opacity", 0.6);
          }
        });

        link.each(function (linkData: Link) {
          const element = d3.select(this);
          if (connectedLinkIds.has(linkData.id)) {
            element
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 4)
              .style("opacity", 1);
          } else {
            element.style("opacity", 0.5);
          }
        });

        linkDescriptionGroup.style("opacity", (linkData: Link) =>
          connectedLinkIds.has(linkData.id) ? 1 : 0.5,
        );
      })
      .on("mouseleave", () => {
        nodeElements.each(function (nodeData) {
          const element = d3.select(this);
          const rect = element.select("rect");
          const currentEditingId = editingCardIdRef.current;
          const currentSelectedId = selectedCardIdRef.current;

          if (currentSelectedId && nodeData.card.id === currentSelectedId) {
            rect
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 3)
              .attr("stroke-dasharray", null);
          } else if (currentEditingId && nodeData.card.id === currentEditingId) {
            rect
              .attr("stroke", "#3b82f6")
              .attr("stroke-width", 4)
              .attr("stroke-dasharray", "5,3");
          } else {
            rect
              .attr("stroke", nodeStrokeColor(nodeData))
              .attr("stroke-width", 2)
              .attr("stroke-dasharray", null);
          }
          element
            .style("opacity", 1)
            .style("filter", "url(#node-shadow)");
        });

        const currentSelectedId = selectedCardIdRef.current;
        link.each(function (linkData: Link) {
          const connection = linkData.connection;
          const connected =
            currentSelectedId !== undefined &&
            (connection.sourceCardId === currentSelectedId ||
              connection.targetCardId === currentSelectedId);
          d3.select(this)
            .attr("stroke", linkStroke(connection))
            .attr("stroke-width", connected ? 3.5 : 2)
            .attr("stroke-dasharray", null)
            .style("filter", "")
            .style(
              "opacity",
              currentSelectedId && !connected ? 0.55 : 1
            );
        });

        linkDescriptionGroup.style("opacity", 1);
      });

    // Helper function to calculate intersection point for edge placement
    const getIntersect = (source: Node, target: Node, isTarget: boolean) => {
      const node = isTarget ? target : source;
      const other = isTarget ? source : target;

      // Pad is 3 in the node drawing code
      const w = (node.visualWidth - 6) / 2 + 2;
      const h = (node.visualHeight - 6) / 2 + 2;

      const dx = other.x - node.x;
      const dy = other.y - node.y;

      if (dx === 0 && dy === 0) return { x: node.x, y: node.y };

      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (absDy * w <= absDx * h) {
        // Hits left or right side
        const x = dx > 0 ? node.x + w : node.x - w;
        const y = node.y + ((dx > 0 ? w : -w) * dy) / dx;
        return { x, y };
      } else {
        // Hits top or bottom side
        const y = dy > 0 ? node.y + h : node.y - h;
        const x = node.x + ((dy > 0 ? h : -h) * dx) / dy;
        return { x, y };
      }
    };

    // Compute each link's intersection points ONCE per tick instead of 12x.
    // The old code recalculated them for every x/y/marker attribute.
    const updateLinks = () => {
      const ends = new Map<
        string,
        { p1: { x: number; y: number }; p2: { x: number; y: number }; dist: number }
      >();
      link.each((d: Link) => {
        const source = d.source as unknown as Node;
        const target = d.target as unknown as Node;
        const p1 = getIntersect(source, target, false);
        const p2 = getIntersect(source, target, true);
        ends.set(d.id, {
          p1,
          p2,
          dist: Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2),
        });
      });
      const getEnds = (d: Link) => {
        const cached = ends.get(d.id);
        if (cached) return cached;
        const source = d.source as unknown as Node;
        const target = d.target as unknown as Node;
        return {
          p1: { x: source.x, y: source.y },
          p2: { x: target.x, y: target.y },
          dist: Math.sqrt((source.x - target.x) ** 2 + (source.y - target.y) ** 2),
        };
      };

      link.each(function (d: Link) {
        const { p1, p2, dist } = getEnds(d);
        const selection = d3.select(this);
        selection
          .attr("x1", dist < 15 ? (d.source as unknown as Node).x : p1.x)
          .attr("y1", dist < 15 ? (d.source as unknown as Node).y : p1.y)
          .attr("x2", dist < 15 ? (d.target as unknown as Node).x : p2.x)
          .attr("y2", dist < 15 ? (d.target as unknown as Node).y : p2.y);
        const dir = d.connection.direction;
        selection
          .attr(
            "marker-end",
            dist < 10 ||
              (dir !== "SOURCE_TO_TARGET" && dir !== "BIDIRECTIONAL")
              ? "none"
              : `url(#${arrowMarkerId(d.connection, "end")})`
          )
          .attr(
            "marker-start",
            dist < 10 ||
              (dir !== "TARGET_TO_SOURCE" && dir !== "BIDIRECTIONAL")
              ? "none"
              : `url(#${arrowMarkerId(d.connection, "start")})`
          );
      });

    };

    // Keep labels attached to the midpoint of the drawn connector, then nudge
    // them away from nodes and from labels that are already placed.
    const placeLabels = () => {
      const placed: Array<{
        left: number;
        right: number;
        top: number;
        bottom: number;
      }> = [];

      linkDescriptionGroup.each(function (d: Link) {
        const group = d3.select(this);
        const text = group.select("text");
        const rect = group.select("rect");
        const bbox = (text.node() as SVGTextElement).getBBox();
        const labelWidth = bbox.width + 12;
        const labelHeight = bbox.height + 8;
        const source = d.source as unknown as Node;
        const target = d.target as unknown as Node;
        const p1 = getIntersect(source, target, false);
        const p2 = getIntersect(source, target, true);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const sign = ny > 0 ? -1 : 1;

        const overlapScore = (cx: number, cy: number) => {
          const left = cx - labelWidth / 2;
          const right = cx + labelWidth / 2;
          const top = cy - labelHeight / 2;
          const bottom = cy + labelHeight / 2;

          let score = 0;
          data.nodes.forEach((node) => {
            const nodeLeft = node.x - node.visualWidth / 2;
            const nodeRight = node.x + node.visualWidth / 2;
            const nodeTop = node.y - node.visualHeight / 2;
            const nodeBottom = node.y + node.visualHeight / 2;
            if (
              left < nodeRight &&
              right > nodeLeft &&
              top < nodeBottom &&
              bottom > nodeTop
            ) {
              // Covering a node's title is worse than overlapping a label.
              score += 20;
            }
          });

          placed.forEach((other) => {
            if (
              left < other.right &&
              right > other.left &&
              top < other.bottom &&
              bottom > other.top
            ) {
              score += 1;
            }
          });
          return score;
        };

        // Keep labels visually attached to their connector: try points along
        // the line itself (sliding away from a crowded midpoint) with only a
        // small perpendicular offset. All labels stay visible, so when nothing
        // is perfectly free choose the position with the least overlap.
        const baseOffset = labelHeight / 2 + 3;
        const fractions = [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74];
        const candidates: Array<{ x: number; y: number }> = [];
        for (const side of [sign, -sign]) {
          for (const extra of [0, 16, 32, 48]) {
            const offset = baseOffset + extra;
            for (const fraction of fractions) {
              const onLine = {
                x: p1.x + (p2.x - p1.x) * fraction,
                y: p1.y + (p2.y - p1.y) * fraction,
              };
              candidates.push({
                x: onLine.x + nx * offset * side,
                y: onLine.y + ny * offset * side,
              });
            }
          }
        }

        let chosen = candidates[0];
        let bestScore = Number.POSITIVE_INFINITY;
        for (const candidate of candidates) {
          const score = overlapScore(candidate.x, candidate.y);
          if (score < bestScore) {
            bestScore = score;
            chosen = candidate;
            if (score === 0) break;
          }
        }

        group.attr("transform", `translate(${chosen.x},${chosen.y})`);
        rect
          .attr("x", bbox.x - 6)
          .attr("y", bbox.y - 4)
          .attr("width", labelWidth)
          .attr("height", labelHeight);

        placed.push({
          left: chosen.x - labelWidth / 2,
          right: chosen.x + labelWidth / 2,
          top: chosen.y - labelHeight / 2,
          bottom: chosen.y + labelHeight / 2,
        });
      });
    };


    // Paint the current layout coordinates into the SVG. Force layouts also
    // call this from their tick handler after a drag; other layouts call it
    // once when computed.
    let frame = 0;
    const paint = () => {
      updateLinks();
      placeLabels();

      nodeElements.attr("transform", (d: Node) => `translate(${d.x},${d.y})`);

      group
        .attr("x", (d: Group) => (d.bounds?.x || 0) + 15)
        .attr("y", (d: Group) => (d.bounds?.y || 0) + 15)
        .attr("width", (d: Group) => Math.max(0, boundsSize(d.bounds).width - 30))
        .attr("height", (d: Group) =>
          Math.max(0, boundsSize(d.bounds).height - 30),
        );

      groupLabelGroup.attr("transform", (d: Group) => {
        const x = (d.bounds?.x || 0) + boundsSize(d.bounds).width / 2;
        const y = (d.bounds?.y || 0) + 15;
        // Shift up by half the height (12px) to middle align with the top border
        return `translate(${x},${y - 12})`;
      });

      groupLabelGroup.each(function () {
        const gLabel = d3.select(this);
        const text = gLabel.select("text").node() as SVGTextElement;
        const textWidth = text ? text.getComputedTextLength() : 0;

        gLabel
          .select("rect")
          .attr("width", textWidth + 20)
          .attr("x", -(textWidth + 20) / 2);
      });
    };

    const previousPositions = useNetworkStore.getState().nodePositions;
    const pinnedIds = new Set(
      data.nodes.filter((node) => previousPositions[node.id]).map((node) => node.id)
    );
    const handle = strategy.compute({
      data,
      // The solver uses this as its working canvas. Give it more room than the
      // viewport so groups and disconnected components can spread out before
      // the view is fitted to the screen.
      width: Math.max(width * 1.8, 1400),
      height: Math.max(height * 1.8, 1000),
      previousPositions,
      pinnedIds,
    });
    layoutHandleRef.current = handle;
    handle.onTick?.(() => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
    });

    paint();

    // Frame the new layout immediately (no transition) so the first painted
    // frame is already centred and shows the whole graph, including when the
    // visible node set changes from the Org Structure sidebar. Headless DOMs
    // (tests) have no SVG geometry, so skip the programmatic transform there.
    const fit = computeFitTransform(data.nodes, data.groups, width, height);
    if (fit && svgRef.current?.width?.baseVal) {
      zoomRef.current?.transform(
        svg,
        d3.zoomIdentity.translate(fit.x, fit.y).scale(fit.k)
      );
    }

    // Remember the settled layout so subsequent edits can seed from it.
    useNetworkStore.getState().replaceNodePositions(
      Object.fromEntries(data.nodes.map((node) => [node.id, { x: node.x, y: node.y }]))
    );

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      layoutHandleRef.current?.stop?.();
      layoutHandleRef.current = null;
    };
    // Only re-run when layout topology changes (nodes/links/groups added/removed)
    // onNodeClick is stored in a ref to prevent re-renders from drawer open/close
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  // Theme changes restyle the graph in place, so update the background grid
  // dots without rebuilding (and re-randomising) the layout.
  useEffect(() => {
    if (!svgRef.current) return;
    d3.select(svgRef.current)
      .select("#grid-pattern circle")
      .attr("fill", themeColors.gridDot);
  }, [themeColors]);

  // Sync editingCardId ref with current value
  useEffect(() => {
    editingCardIdRef.current = editingCardId;
  }, [editingCardId]);

  useEffect(() => {
    selectedCardIdRef.current = selectedCardId;
  }, [selectedCardId]);

  // Selection highlight — restyle only, no layout restart. Selecting a node
  // uses a yellow outline and leaves the rest of the graph fully interactive.
  useEffect(() => {
    if (!nodeElementsRef.current || !svgRef.current) return;

    nodeElementsRef.current.each(function (nodeData) {
      const element = d3.select(this);
      const rect = element.select("rect");
      const isSelected = selectedCardId === nodeData.card.id;
      const isEditing = editingCardId === nodeData.card.id;
      element
        .select(".node-selection-badge")
        .style("display", isSelected ? "inline" : "none");
      if (isSelected) {
        rect
          .attr("stroke", themeColors.highlight)
          .attr("stroke-width", 3)
          .attr("stroke-dasharray", null);
      } else if (isEditing) {
        rect
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 4)
          .attr("stroke-dasharray", "5,3");
      } else {
        rect
          .attr("stroke", nodeStrokeColor(nodeData))
          .attr("stroke-width", 2)
          .attr("stroke-dasharray", null);
      }
      element
        .style("opacity", 1)
        .style("filter", "url(#node-shadow)");
    });
  }, [editingCardId, selectedCardId, themeColors.highlight]);

  useEffect(() => {
    setRelatedHighlightId(null);
    setFocusHighlightId(null);
  }, [selectedCardId]);

  // Highlights triggered from the sidebar or the “Focus connections” action.
  // Focus mode highlights every direct neighbour and its connector; hovering
  // one sidebar relationship highlights just that relationship.
  const relationHighlight = useMemo(() => {
    const nodeIds = new Set<string>();
    const linkIds = new Set<string>();

    if (focusHighlightId && selectedCardId === focusHighlightId) {
      connectionsMap.forEach((connection) => {
        let otherId: string | undefined;
        if (connection.sourceCardId === focusHighlightId) {
          otherId = connection.targetCardId;
        } else if (connection.targetCardId === focusHighlightId) {
          otherId = connection.sourceCardId;
        }
        if (!otherId) return;
        nodeIds.add(otherId);
        linkIds.add(connection.id);
      });
    } else if (relatedHighlightId && selectedCardId) {
      nodeIds.add(relatedHighlightId);
      connectionsMap.forEach((connection) => {
        const isPair =
          (connection.sourceCardId === selectedCardId &&
            connection.targetCardId === relatedHighlightId) ||
          (connection.targetCardId === selectedCardId &&
            connection.sourceCardId === relatedHighlightId);
        if (isPair) linkIds.add(connection.id);
      });
    }

    return { nodeIds, linkIds };
  }, [
    connectionsMap,
    focusHighlightId,
    relatedHighlightId,
    selectedCardId,
  ]);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg
      .selectAll<SVGGElement, Node>(".node-group")
      .classed(
        "relation-highlight",
        (nodeData) =>
          relationHighlight.nodeIds.has(nodeData.card.id) &&
          nodeData.card.id !== selectedCardId
      );
    svg
      .selectAll<SVGElement, Link>(".link")
      .classed("relation-highlight", (linkData) =>
        relationHighlight.linkIds.has(linkData.id)
      );
  }, [layoutKey, relationHighlight, selectedCardId]);

  // Relationship and theme edits restyle existing edges in place — no layout
  // restart. Bound link data can be stale after a save, so look up the live
  // connection by id.
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll<SVGElement, Link>(".link").each(function (datum) {
      const connection = connectionsMap.get(datum.id) ?? datum.connection;
      const selection = d3.select(this);
      const dir = connection.direction;
      const connected =
        selectedCardId !== undefined &&
        (connection.sourceCardId === selectedCardId ||
          connection.targetCardId === selectedCardId);

      selection
        .attr(
          "stroke",
          connection.type ? linkStroke(connection) : themeColors.edgeStroke
        )
        .attr("stroke-width", connected ? 3.5 : 2)
        .attr("stroke-dasharray", null)
        .style("filter", "")
        .style(
          "opacity",
          selectedCardId && !connected ? 0.55 : 1
        )
        .attr(
          "marker-end",
          dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
            ? `url(#${arrowMarkerId(connection, "end")})`
            : "none"
        )
        .attr(
          "marker-start",
          dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
            ? `url(#${arrowMarkerId(connection, "start")})`
            : "none"
        );

      selection
        .select("title")
        .text(
          `${connection.type ?? "relates to"}${
            connection.description ? `: ${connection.description}` : ""
          }`
        );

      // Keep the datum fresh for later ticks and drags.
      datum.connection = connection;
    });

    svg
      .selectAll("rect.link-description-bg")
      .attr("fill", themeColors.labelBackground);
    svg
      .selectAll("text.link-description")
      .attr("fill", themeColors.labelFill);
  }, [
    connectionsMap,
    selectedCardId,
    themeColors.edgeStroke,
    themeColors.labelBackground,
    themeColors.labelFill,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    if (!container || !svg) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      d3.select(svg).attr("width", width).attr("height", height);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const selectedCard = selectedCardId ? cardsMap.get(selectedCardId) : undefined;
  const relatedConnections = selectedCard
    ? Array.from(connectionsMap.values()).filter(
        (conn) =>
          conn.sourceCardId === selectedCard.id || conn.targetCardId === selectedCard.id
      )
    : [];
  const selectedGroup = selectedCard?.groupId
    ? groupsMap.get(selectedCard.groupId)
    : undefined;

  const handleReset = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      const svg = d3.select(svgRef.current);
      zoomRef.current.transform(svg.transition().duration(300), d3.zoomIdentity);
    }
    useNetworkStore.getState().clearPositions();
    setLayoutNonce((n) => n + 1);
  }, []);

  const zoomBy = useCallback((factor: number) => {
    if (!svgRef.current || !zoomRef.current) return;
    const svg = d3.select(svgRef.current);
    zoomRef.current.scaleBy(svg.transition().duration(200), factor);
  }, []);

  const fitToView = useCallback(() => {
    if (!svgRef.current || !zoomRef.current || !containerRef.current) return;
    const { clientWidth: w, clientHeight: h } = containerRef.current;
    const fit = computeFitTransform(data.nodes, data.groups, w, h);
    if (!fit) return;

    const svg = d3.select(svgRef.current);
    zoomRef.current.transform(
      svg.transition().duration(300),
      d3.zoomIdentity.translate(fit.x, fit.y).scale(fit.k)
    );
  }, [data.groups, data.nodes]);

  // Bring a specific node into view, leaving room for the details drawer when
  // it is open. Used when another view asks the graph to show a card.
  const visibleGraphWidth = useCallback(() => {
    const container = containerRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const panelWidth = selectedCardId ? Math.min(384, window.innerWidth) : 0;
    const panelLeft = window.innerWidth - panelWidth;
    const visibleRight = Math.min(rect.right, panelLeft);
    const width = visibleRight - rect.left;
    return width > 240 ? width : rect.width;
  }, [selectedCardId]);

  const renderedNodePosition = useCallback(
    (cardId: string) => {
      const selection = nodeElementsRef.current?.filter(
        (nodeData) => nodeData.id === cardId
      );
      const element = selection?.node() as Element | null;
      const match = /translate\(([-\d.]+),([-\d.]+)\)/.exec(
        element?.getAttribute("transform") ?? ""
      );
      if (match) return { x: +match[1], y: +match[2] };
      const node = data.nodes.find((candidate) => candidate.id === cardId);
      return node ? { x: node.x, y: node.y } : undefined;
    },
    [data.nodes]
  );

  // Bring a specific node into view, leaving room for the details drawer when
  // it is open. Used when another view asks the graph to show a card.
  const centerOnCard = useCallback(
    (cardId: string) => {
      if (!svgRef.current || !zoomRef.current || !containerRef.current) return;
      layoutHandleRef.current?.pause?.();
      window.setTimeout(() => {
        const svgElement = svgRef.current;
        const zoom = zoomRef.current;
        const container = containerRef.current;
        if (!svgElement || !zoom || !container) return;
        const node = renderedNodePosition(cardId);
        if (!node) return;

        const w = visibleGraphWidth();
        const h = container.clientHeight;
        if (!w) return;
        const current = d3.zoomTransform(svgElement);
        const scale = Math.max(current.k, 0.75);
        const tx = w / 2 - node.x * scale;
        const ty = h / 2 - node.y * scale;
        const svg = d3.select(svgElement);
        zoom.transform(
          svg.transition().duration(350),
          d3.zoomIdentity.translate(tx, ty).scale(scale)
        );
      }, 260);
    },
    [renderedNodePosition, visibleGraphWidth]
  );

  const focusNodeNeighborhood = useCallback(
    (cardId: string) => {
      if (!svgRef.current || !zoomRef.current || !containerRef.current) return;

      layoutHandleRef.current?.pause?.();
      setFocusHighlightId(cardId);
      window.setTimeout(() => {
        const svgElement = svgRef.current;
        const zoom = zoomRef.current;
        const container = containerRef.current;
        if (!svgElement || !zoom || !container) return;

        const ids = new Set<string>([cardId]);
        connectionsMap.forEach((connection) => {
          if (connection.sourceCardId === cardId) {
            ids.add(connection.targetCardId);
          }
          if (connection.targetCardId === cardId) {
            ids.add(connection.sourceCardId);
          }
        });
        const nodes = data.nodes.filter((node) => ids.has(node.id));
        if (nodes.length === 0) return;

        let minX = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        nodes.forEach((node) => {
          const position = renderedNodePosition(node.id) ?? node;
          minX = Math.min(minX, position.x - node.width / 2);
          maxX = Math.max(maxX, position.x + node.width / 2);
          minY = Math.min(minY, position.y - node.height / 2);
          maxY = Math.max(maxY, position.y + node.height / 2);
        });

        const w = visibleGraphWidth();
        const h = container.clientHeight;
        if (!w) return;
        const padding = 70;
        const contentWidth = Math.max(maxX - minX, 1);
        const contentHeight = Math.max(maxY - minY, 1);
        const scale = Math.min(
          Math.max(
            Math.min(
              Math.max(w - padding * 2, 1) / contentWidth,
              Math.max(h - padding * 2, 1) / contentHeight
            ),
            0.6
          ),
          1.2
        );
        const center = renderedNodePosition(cardId);
        const centerX = center ? center.x : (minX + maxX) / 2;
        const centerY = center ? center.y : (minY + maxY) / 2;
        const tx = w / 2 - centerX * scale;
        const ty = h / 2 - centerY * scale;
        const svg = d3.select(svgElement);
        zoom.transform(
          svg.transition().duration(350),
          d3.zoomIdentity.translate(tx, ty).scale(scale)
        );
      }, 260);
    },
    [connectionsMap, data.nodes, renderedNodePosition, visibleGraphWidth]
  );

  useEffect(() => {
    const focusId = filters?.focusCardId;
    if (!focusId) return;
    const timer = window.setTimeout(() => centerOnCard(focusId), 280);
    return () => window.clearTimeout(timer);
  }, [centerOnCard, filters?.focusCardId, layoutKey]);

  const exportGraph = useCallback((format: "png" | "svg") => {
    const svgElement = svgRef.current;
    if (!svgElement) return;

    const graphGroup = Array.from(svgElement.children).find(
      (element) => element.tagName.toLowerCase() === "g"
    ) as SVGGElement | undefined;
    const bounds = graphGroup?.getBBox();
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;

    const padding = 48;
    const exportX = bounds.x - padding;
    const exportY = bounds.y - padding;
    const exportWidth = Math.ceil(bounds.width + padding * 2);
    const exportHeight = Math.ceil(bounds.height + padding * 2);

    const clone = svgElement.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute(
      "viewBox",
      `${exportX} ${exportY} ${exportWidth} ${exportHeight}`
    );
    clone.setAttribute("width", String(exportWidth));
    clone.setAttribute("height", String(exportHeight));
    clone.removeAttribute("style");

    // The live graph is translated/zoomed by the viewport. Export the content
    // in its own coordinate space so every node and group is included.
    const cloneGraphGroup = Array.from(clone.children).find(
      (element) => element.tagName.toLowerCase() === "g"
    );
    cloneGraphGroup?.setAttribute("transform", "translate(0,0) scale(1)");

    const background = Array.from(clone.children).find(
      (element) => element.tagName.toLowerCase() === "rect"
    );
    if (background) {
      background.setAttribute("x", String(exportX));
      background.setAttribute("y", String(exportY));
      background.setAttribute("width", String(exportWidth));
      background.setAttribute("height", String(exportHeight));
    }

    const source = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([source], {
      type: format === "svg" ? "image/svg+xml" : "image/png",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `squadview-graph.${format}`;
    link.href = url;
    if (format === "svg") {
      link.click();
      URL.revokeObjectURL(url);
    } else {
      const image = new Image();
      image.onload = () => {
        const maxRaster = 4096;
        const rasterScale = Math.min(
          1,
          maxRaster / Math.max(exportWidth, exportHeight)
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(exportWidth * rasterScale);
        canvas.height = Math.round(exportHeight * rasterScale);
        const context = canvas.getContext("2d");
        context?.drawImage(image, 0, 0, canvas.width, canvas.height);
        link.href = canvas.toDataURL("image/png");
        link.click();
        URL.revokeObjectURL(url);
      };
      image.src = url;
    }
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        background: themeColors.background,
        borderRadius: "12px",
        overflow: "hidden",
      }}
    >
      <svg ref={svgRef} style={{ width: "100%", height: "100%" }} />

      <div className="absolute left-4 top-4 z-20">
        <GraphToolbar
          onZoomIn={() => zoomBy(1.3)}
          onZoomOut={() => zoomBy(1 / 1.3)}
          onFit={fitToView}
          onRelayout={handleReset}
          onExport={exportGraph}
          connecting={connecting}
          labelsVisible={labelsVisible}
          onToggleLabels={() => setLabelsVisible((visible) => !visible)}
        />
      </div>

      <div className="absolute bottom-4 right-4 z-20">
        <GraphLegend />
      </div>

      {selectedCard && (
        <GraphDetailsPanel
          card={selectedCard}
          connections={relatedConnections}
          cardById={cardsMap}
          group={selectedGroup}
          onClose={() => onClearSelection?.()}
          onEdit={(card) => onEditCard?.(card)}
          onInspect={(card) => onInspectCard?.(card)}
          onTrace={(card) => onTraceFlow?.(card)}
          onOpenCanvas={(card) => onOpenCanvas?.(card)}
          onFocus={(card) => focusNodeNeighborhood(card.id)}
          onSelectCard={(card) => onSelectCard?.(card)}
          onHoverCard={(card) => setRelatedHighlightId(card?.id ?? null)}
        />
      )}
    </div>
  );
});

export default WebColaView;
