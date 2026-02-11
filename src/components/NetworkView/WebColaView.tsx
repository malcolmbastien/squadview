import { useEffect, useRef, useMemo, useCallback, memo } from "react";
import * as d3 from "d3";
import * as cola from "webcola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS_SINGULAR,
  LAYOUT_CONSTANTS,
} from "@/constants";
import type { Card, Connection } from "@/types";

interface WebColaViewProps {
  onNodeClick?: (card: Card) => void;
  editingCardId?: string;
  selectedGroupId?: string | null;
}

// Simple node - matches working example
interface Node extends cola.Node {
  id: string;
  card: Card;
  width: number;
  height: number;
  x: number;
  y: number;
  // WebCola properties
  px?: number;
  py?: number;
  fixed?: number;
}

// Simple link - uses numeric indices like working example
interface Link {
  source: number;
  target: number;
  id: string;
  connection: Connection;
  length?: number;
}

// Group structure for WebCola
// Can accept numeric indices initially, webcola resolves to objects during layout
interface Group {
  id: string;
  leaves: number[] | Node[]; // Indices initially, resolved to Node objects by WebCola
  groups?: number[] | Group[]; // Indices initially, resolved to Group objects by WebCola
  padding: number;
  // WebCola sets bounds during layout - matches cola.Rectangle structure
  bounds?: cola.Rectangle;
}

// Type guard to distinguish between Node and Group in drag handlers
function isGroup(d: Node | Group): d is Group {
  return (d as Group).leaves !== undefined;
}

const COLORS = {
  light: {
    background: "#f8fafc",
    edgeStroke: "#94a3b8",
    labelFill: "#334155",
    labelBackground: "rgba(255, 255, 255, 0.95)",
    highlight: "#fbbf24",
  },
  dark: {
    background: "#0f172a",
    edgeStroke: "#475569",
    labelFill: "#e2e8f0",
    labelBackground: "rgba(15, 23, 42, 0.95)",
    highlight: "#fbbf24",
  },
};

export const WebColaView = memo(function WebColaView({
  onNodeClick,
  editingCardId,
  selectedGroupId,
}: WebColaViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const nodeElementsRef = useRef<d3.Selection<
    d3.BaseType,
    Node,
    d3.BaseType,
    unknown
  > | null>(null);
  const editingCardIdRef = useRef<string | undefined>(editingCardId);
  const onNodeClickRef = useRef(onNodeClick);

  // Keep onNodeClick callback stable
  useEffect(() => {
    onNodeClickRef.current = onNodeClick;
  }, [onNodeClick]);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDescendantOf = useGroupStore((state) => state.isDescendantOf);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  // Filter cards and connections based on selectedGroupId
  const cards = useMemo(() => {
    const allCards = Array.from(cardsMap.values());
    if (!selectedGroupId) return allCards;

    return allCards.filter((card) => {
      if (!card.groupId) return false;
      return (
        card.groupId === selectedGroupId ||
        isDescendantOf(card.groupId, selectedGroupId)
      );
    });
  }, [cardsMap, selectedGroupId, isDescendantOf]);

  const visibleCardIds = useMemo(
    () => new Set(cards.map((c) => c.id)),
    [cards],
  );

  const connections = useMemo(() => {
    const allConnections = Array.from(connectionsMap.values());
    if (!selectedGroupId) return allConnections;

    return allConnections.filter(
      (conn) =>
        visibleCardIds.has(conn.sourceCardId) &&
        visibleCardIds.has(conn.targetCardId),
    );
  }, [connectionsMap, visibleCardIds, selectedGroupId]);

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
    // Create nodes
    const nodes: Node[] = cards.map((card, i) => {
      // Increased dimensions for rich card design
      const width = 180;
      const height = 80;

      // Always use initial position - positions are managed by D3/WebCola internally
      return {
        id: card.id,
        card,
        width: width,
        height: height,
        // Start nodes closer together to reduce travel distance
        x: 100 + ((i * 10) % 400),
        y: 100 + ((i * 10) % 300),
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
          // Explicitly set length on link object to ensure layout engine respects it
          length: LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH,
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
          leaves: [],
          padding: 50, // Increased from 35 to provide more space inside groups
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
      const groupData = allGroups.find((g) => g.id === group.id);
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

  // Create a stable key for the simulation to prevent restarts on non-topological changes
  const layoutKey = useMemo(() => {
    const nodeIds = data.nodes
      .map((n) => n.id)
      .sort()
      .join(",");
    const nodeContent = data.nodes
      .map((n) => `${n.id}:${n.card.title}:${n.card.category}`)
      .sort()
      .join("|");
    const linkIds = data.links
      .map((l) => l.id)
      .sort()
      .join(",");
    const groupIds = data.groups
      .map((g) => g.id)
      .sort()
      .join(",");
    const groupContent = data.groups
      .map((g) => {
        const groupData = groupsMap.get(g.id);
        return `${g.id}:${groupData?.name}:${groupData?.color}`;
      })
      .sort()
      .join("|");
    return `${nodeIds}|${nodeContent}|${linkIds}|${groupIds}|${groupContent}|${isDarkMode}`;
  }, [data, isDarkMode, groupsMap]);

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
      .attr("fill", isDarkMode ? "#334155" : "#cbd5e1");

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

    defs
      .append("marker")
      .attr("id", "arrowhead-end")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 8) // Reduced from 9 to pull arrow slightly back from the very edge
      .attr("refY", 0)
      .attr("markerWidth", 5) // Reduced from 6
      .attr("markerHeight", 5) // Reduced from 6
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

    defs
      .append("marker")
      .attr("id", "arrowhead-start")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 8) // Reduced from 9
      .attr("refY", 0)
      .attr("markerWidth", 5) // Reduced from 6
      .attr("markerHeight", 5) // Reduced from 6
      .attr("orient", "auto-start-reverse")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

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

    // Setup cola exactly like working example
    const d3cola = cola
      .d3adaptor(d3)
      .linkDistance(
        (d) =>
          (d as unknown as Link).length || LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH,
      )
      .avoidOverlaps(true)
      .handleDisconnected(true)
      .size([width, height]);

    // Set data
    d3cola.nodes(data.nodes);
    d3cola.links(data.links);
    if (data.groups.length > 0) {
      d3cola.groups(data.groups as unknown as cola.Group[]);
    }

    // Apply "stress" layout (symmetric difference link lengths)
    // This calculates the ideal length for each link based on the graph structure
    // to prevent clumping and spread nodes out, similar to ELK Stress
    d3cola.symmetricDiffLinkLengths(LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH);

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
      .attr("stroke", (d: Group) => {
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        return groupData?.color || colorScale(d.id);
      })
      .attr("stroke-width", 2)
      .attr("stroke-solid", "8,4") // Dashed border like design
      .style("fill", (d: Group) => {
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        const baseColor = groupData?.color || colorScale(d.id);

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
      .attr("fill", (d: Group) => {
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        return groupData?.color || themeColors.background;
      })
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
      .text((d: Group) => {
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        return groupData?.name || "";
      });

    // Draw links
    const link = linksGroup
      .selectAll(".link")
      .data(data.links)
      .join("line")
      .attr("class", "link")
      .attr("stroke", themeColors.edgeStroke)
      .attr("stroke-width", 2)
      .style(
        "transition",
        "opacity 0.3s ease-in-out, stroke 0.3s ease-in-out, stroke-width 0.3s ease-in-out",
      )
      .attr("marker-end", (d: Link) => {
        const dir = d.connection.direction;
        return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-end)"
          : "none";
      })
      .attr("marker-start", (d: Link) => {
        const dir = d.connection.direction;
        return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-start)"
          : "none";
      });

    // Draw link descriptions with background
    const linkDescriptionGroup = linksGroup
      .selectAll(".link-description-group")
      .data(data.links.filter((d) => d.connection.description))
      .join("g")
      .attr("class", "link-description-group")
      .style("pointer-events", "none")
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

    // Add text label
    linkDescriptionGroup
      .append("text")
      .attr("class", "link-description")
      .attr("font-size", "14px")
      .attr("fill", themeColors.labelFill)
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .text((d) => d.connection.description || "");

    // Draw nodes
    const pad = 3;
    const nodeElements = nodesGroup
      .selectAll(".node-group")
      .data(data.nodes)
      .join("g")
      .attr("class", "node-group")
      .style("cursor", "move")
      .style("filter", "url(#node-shadow)")
      .style("transition", "opacity 0.3s ease-in-out");

    // Store reference for editing highlight effect
    nodeElementsRef.current = nodeElements;

    // Node body
    nodeElements
      .append("rect")
      .attr("class", "node")
      .attr("rx", 12)
      .attr("ry", 12)
      .attr("width", (d: Node) => d.width - 2 * pad)
      .attr("height", (d: Node) => d.height - 2 * pad)
      .attr("x", (d: Node) => -d.width / 2 + pad)
      .attr("y", (d: Node) => -d.height / 2 + pad)
      .style("fill", (d: Node) => {
        const category = d.card.category as keyof typeof CATEGORY_COLORS;
        const colors = CATEGORY_COLORS[category];
        if (!colors) return "#94a3b8";
        return colors.primary;
      })
      .attr("stroke", (d: Node) => {
        const category = d.card.category as keyof typeof CATEGORY_COLORS;
        const colors = CATEGORY_COLORS[category];
        if (!colors) return "#64748b";
        return colors.primary;
      })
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
        const width = d.width - 30;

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

    // Track drag state to distinguish between click and actual drag
    let dragStartX = 0;
    let dragStartY = 0;
    let hasDragged = false;
    const DRAG_THRESHOLD = 3; // pixels - movement beyond this counts as a drag

    // Fix 2: Enhanced Drag Behavior with Alpha Restart
    const drag = d3
      .drag<SVGGElement, Node | Group>()
      .subject(function (_event, d) {
        if (isGroup(d)) {
          // For groups, use bounds as position
          return { x: d.bounds?.x || 0, y: d.bounds?.y || 0 };
        }
        // For nodes, return the node object itself (has x, y)
        return d;
      })
      .on("start", (event) => {
        dragStartX = event.x;
        dragStartY = event.y;
        hasDragged = false;
      })
      .on("drag", (event, d) => {
        const dx = event.x - dragStartX;
        const dy = event.y - dragStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (!hasDragged && distance > DRAG_THRESHOLD) {
          hasDragged = true;
          // Wake up the simulation
          d3cola.resume();

          if (isGroup(d)) {
            const setFixed = (g: Group, val: number) => {
              // WebCola resolves indices to object references in .leaves and .groups
              const leaves = g.leaves as Node[];
              leaves?.forEach((node: Node) => {
                node.fixed = val;
              });
              const groups = g.groups as Group[];
              groups?.forEach((childGroup: Group) => {
                setFixed(childGroup, val);
              });
            };
            setFixed(d, 1);
          } else {
            d.fixed = 1;
          }
        }

        if (hasDragged) {
          d3cola.resume();
          if (isGroup(d)) {
            const moveX = event.dx;
            const moveY = event.dy;
            const moveGroupContents = (g: Group) => {
              // WebCola resolves indices to object references
              const leaves = g.leaves as Node[];
              leaves?.forEach((node: Node) => {
                // Node is the direct object reference now
                if (node) {
                  node.x += moveX;
                  node.y += moveY;
                  node.px = node.x;
                  node.py = node.y;
                }
              });
              const groups = g.groups as Group[];
              groups?.forEach((childGroup: Group) => {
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
        }
      })
      .on("end", (_event, d) => {
        if (hasDragged) {
          if (isGroup(d)) {
            const setFixed = (g: Group, val: number) => {
              const leaves = g.leaves as Node[];
              leaves?.forEach((node: Node) => {
                node.fixed = val;
              });
              const groups = g.groups as Group[];
              groups?.forEach((childGroup: Group) => {
                setFixed(childGroup, val);
              });
            };
            setFixed(d, 0);
          } else {
            d.fixed = 0;
          }
          // Let simulation cool down naturally - it will stop when alpha reaches threshold
        }
        hasDragged = false;
      });

    // Apply drag to the group
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    nodeElements.call(drag as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    group.call(drag as any);

    // Click handler - uses ref to avoid re-renders when callback changes
    nodeElements.on("click", (event: PointerEvent, d: Node) => {
      // D3 drag suppresses click events if a drag occurred
      event.stopPropagation();
      onNodeClickRef.current?.(d.card);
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

          // Restore editing highlight if this is the node being edited
          if (currentEditingId && nodeData.card.id === currentEditingId) {
            rect
              .attr("stroke", "#3b82f6")
              .attr("stroke-width", 4)
              .attr("stroke-dasharray", "5,3");
          } else {
            rect
              .attr("stroke", "#fff")
              .attr("stroke-width", 1.5)
              .attr("stroke-dasharray", null);
          }
          element.style("opacity", 1);
        });

        link
          .attr("stroke", themeColors.edgeStroke)
          .attr("stroke-width", 2)
          .style("opacity", 1);

        linkDescriptionGroup.style("opacity", 1);
      });

    // Helper function to calculate intersection point for edge placement
    const getIntersect = (source: Node, target: Node, isTarget: boolean) => {
      const node = isTarget ? target : source;
      const other = isTarget ? source : target;

      // Pad is 3 in the node drawing code
      const w = (node.width - 6) / 2 + 2; // Increased buffer from 1 to 2
      const h = (node.height - 6) / 2 + 2; // Increased buffer from 1 to 2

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

    // Reusable function to update link positions
    const updateLinks = () => {
      link
        .attr("x1", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? source.x : p1.x;
        })
        .attr("y1", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? source.y : p1.y;
        })
        .attr("x2", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? target.x : p2.x;
        })
        .attr("y2", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? target.y : p2.y;
        })
        .attr("marker-end", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          const dir = d.connection.direction;
          if (dist < 10) return "none";
          return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
            ? "url(#arrowhead-end)"
            : "none";
        })
        .attr("marker-start", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          const dir = d.connection.direction;
          if (dist < 10) return "none";
          return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
            ? "url(#arrowhead-start)"
            : "none";
        });

      linkDescriptionGroup
        .attr("transform", (d: Link) => {
          const source = d.source as unknown as Node;
          const target = d.target as unknown as Node;
          const p1 = getIntersect(source, target, false);
          const p2 = getIntersect(source, target, true);
          const x = (p1.x + p2.x) / 2;
          const y = (p1.y + p2.y) / 2 - 12;
          return `translate(${x},${y})`;
        })
        .each(function() {
          const group = d3.select(this);
          const text = group.select("text");
          const rect = group.select("rect");
          const bbox = (text.node() as SVGTextElement).getBBox();
          rect
            .attr("x", bbox.x - 6)
            .attr("y", bbox.y - 4)
            .attr("width", bbox.width + 12)
            .attr("height", bbox.height + 8);
        });
    };

    // Start with tiered iterations for smoother convergence:
    // Increased iterations to "fast-forward" to a more stable initial state
    // Using more iterations for the "stress" layout to converge
    d3cola.start(200, 50, 50);

    // Tick handler - use reusable updateLinks function
    d3cola.on("tick", () => {
      updateLinks();

      nodeElements.attr("transform", (d: Node) => `translate(${d.x},${d.y})`);

      group
        .attr("x", (d: Group) => (d.bounds?.x || 0) + 15)
        .attr("y", (d: Group) => (d.bounds?.y || 0) + 15)
        .attr("width", (d: Group) => Math.max(0, (d.bounds?.width() || 0) - 30))
        .attr("height", (d: Group) =>
          Math.max(0, (d.bounds?.height() || 0) - 30),
        );

      groupLabelGroup.attr("transform", (d: Group) => {
        const x = (d.bounds?.x || 0) + (d.bounds?.width() || 0) / 2;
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
    });

    return () => {
      // Stop the layout and clear all references
      d3cola.stop();
      d3cola.nodes([]);
      d3cola.links([]);
      d3cola.groups([]);
    };
    // Only re-run when layout topology changes (nodes/links/groups added/removed)
    // onNodeClick is stored in a ref to prevent re-renders from drawer open/close
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  // Sync editingCardId ref with current value
  useEffect(() => {
    editingCardIdRef.current = editingCardId;
  }, [editingCardId]);

  // Separate effect for editing highlight - doesn't reset the layout
  useEffect(() => {
    if (!nodeElementsRef.current) return;

    // Reset all nodes to default state first
    nodeElementsRef.current.each(function (nodeData) {
      const element = d3.select(this);
      const rect = element.select("rect");

      if (editingCardId && nodeData.card.id === editingCardId) {
        // Apply editing highlight
        rect
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 4)
          .attr("stroke-dasharray", "5,3");
      } else {
        // Reset to default
        rect
          .attr("stroke", "#fff")
          .attr("stroke-width", 1.5)
          .attr("stroke-dasharray", null);
      }
    });
  }, [editingCardId]);

  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current || !svgRef.current) return;
      const { clientWidth: w, clientHeight: h } = containerRef.current;
      d3.select(svgRef.current).attr("width", w).attr("height", h);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleReset = useCallback(() => {
    if (!svgRef.current || !zoomRef.current) return;
    const svg = d3.select(svgRef.current);
    zoomRef.current.transform(svg.transition().duration(300), d3.zoomIdentity);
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

      <div className="absolute top-4 right-4 z-10">
        <button
          onClick={handleReset}
          className="h-8 flex items-center justify-center gap-1 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded px-3 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 text-[11px] shadow-sm"
        >
          <span className="material-icons text-sm">restart_alt</span>
          <span>Reset View</span>
        </button>
      </div>
    </div>
  );
});

export default WebColaView;
