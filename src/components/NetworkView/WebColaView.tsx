/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { useEffect, useRef, useMemo, useCallback, useState, memo } from "react";
import * as d3 from "d3";
import * as cola from "webcola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { CATEGORY_COLORS, LAYOUT_CONSTANTS } from "@/constants";
import type { Card, Connection } from "@/types";

interface WebColaViewProps {
  onNodeClick?: (card: Card) => void;
  editingCardId?: string;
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
}

// Group structure - WebCola expects indices or objects
interface Group {
  id: string;
  leaves: number[]; // Use indices for better stability
  groups?: number[]; // Indices of child groups
  padding: number;
}

const COLORS = {
  light: {
    background: "#f8fafc",
    edgeStroke: "#94a3b8",
    labelFill: "#334155",
    highlight: "#fbbf24",
  },
  dark: {
    background: "#0f172a",
    edgeStroke: "#475569",
    labelFill: "#e2e8f0",
    highlight: "#fbbf24",
  },
};

export const WebColaView = memo(function WebColaView({
  onNodeClick,
  editingCardId,
}: WebColaViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const nodeElementsRef = useRef<d3.Selection<any, any, any, any> | null>(null);
  const editingCardIdRef = useRef<string | undefined>(editingCardId);
  const onNodeClickRef = useRef(onNodeClick);
  const debugNodeId = "1769794876849-r88jzr6m3";
  const [debugNode, setDebugNode] = useState<Node | null>(null);

  // Keep onNodeClick callback stable
  useEffect(() => {
    onNodeClickRef.current = onNodeClick;
  }, [onNodeClick]);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  // Stable array references for cards and connections
  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(
    () => Array.from(connectionsMap.values()),
    [connectionsMap],
  );
  const groupsArray = useMemo(
    () => Array.from(groupsMap.values()),
    [groupsMap],
  );

  // Build data exactly like the working example
  const data = useMemo(() => {
    // Create nodes
    const nodes: Node[] = cards.map((card, i) => {
      const connectionCount = getConnections(card.id).length;

      // Fixed rectangular dimensions with text wrapping
      const width = 100;
      const height = 50 + connectionCount * 2;

      // Always use initial position - positions are managed by D3/WebCola internally
      return {
        id: card.id,
        card,
        width: width,
        height: height,
        x: 100 + ((i * 50) % 800),
        y: 100 + ((i * 70) % 600),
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
        } as any);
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
          padding: 35, // Increased padding to allow for a gap between group boundaries
        });
      }
    });

    // 3. Assign node indices to group leaves
    nodes.forEach((node, index) => {
      const gid = cardsMap.get(node.id)?.groupId;
      if (gid && groupIndexMap.has(gid)) {
        const gIdx = groupIndexMap.get(gid)!;
        groupArray[gIdx].leaves.push(index);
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
          group.groups = childIndices;
        }
      }
    });

    return { nodes, links, groups: groupArray };
  }, [cards, connections, groupsArray, cardsMap, getConnections, groupsMap]);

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

    // Add arrow markers
    const defs = svg.append("defs");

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

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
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
        (d: any) => d.length || LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH,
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

    // Create a categorical color scale for groups to ensure they are distinct
    const colorScale = d3.scaleOrdinal(d3.schemeTableau10);

    // Draw groups
    const group = groupsGroup
      .selectAll(".group")
      .data(data.groups)
      .join("rect")
      .attr("class", "group")
      .attr("rx", 12) // Slightly rounder corners
      .attr("ry", 12)
      .attr("x", 0) // Default values
      .attr("y", 0)
      .attr("width", 100)
      .attr("height", 100)
      .attr("stroke", (d: Group) => {
        // Use group's defined color or the scale
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        return groupData?.color || colorScale(d.id);
      })
      .attr("stroke-width", 2)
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
          // Blend with dark background (#0f172a)
          return `rgb(${Math.round(r * 0.15 + 15)}, ${Math.round(gVal * 0.15 + 23)}, ${Math.round(b * 0.15 + 42)})`;
        }
        // Blend with white background at 10% opacity for a soft tint
        return `rgb(${Math.round(r * 0.1 + 255 * 0.9)}, ${Math.round(gVal * 0.1 + 255 * 0.9)}, ${Math.round(b * 0.1 + 255 * 0.9)})`;
      })
      .style("cursor", "move")
      .style("pointer-events", "all")
      .style("opacity", 0.7);

    // Draw group labels
    const groupLabel = groupsGroup
      .selectAll(".group-label")
      .data(data.groups)
      .join("text")
      .attr("class", "group-label")
      .attr("text-anchor", "middle")
      .attr("font-size", "11px")
      .attr("font-weight", "bold")
      .attr("fill", (d: Group) => {
        const groupData = Array.from(groupsMap.values()).find(
          (g) => g.id === d.id,
        );
        return groupData?.color || themeColors.labelFill;
      })
      .attr("text-transform", "uppercase")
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
      .attr("marker-end", (d: any) => {
        const dir = d.connection.direction;
        return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-end)"
          : "none";
      })
      .attr("marker-start", (d: any) => {
        const dir = d.connection.direction;
        return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-start)"
          : "none";
      });

    // Draw link descriptions
    const linkDescription = linksGroup
      .selectAll(".link-description")
      .data(data.links.filter((d) => d.connection.description))
      .join("text")
      .attr("class", "link-description")
      .attr("font-size", "9px")
      .attr("fill", themeColors.labelFill)
      .attr("text-anchor", "middle")
      .attr("dy", -5)
      .style("pointer-events", "none")
      .style("user-select", "none")
      .text((d) => d.connection.description || "");

    // Draw nodes
    const pad = 3;
    const nodeElements = nodesGroup
      .selectAll(".node-group")
      .data(data.nodes)
      .join("g")
      .attr("class", "node-group")
      .style("cursor", "move");

    // Store reference for editing highlight effect
    nodeElementsRef.current = nodeElements;

    nodeElements
      .append("rect")
      .attr("class", "node")
      .attr("rx", 5)
      .attr("ry", 5)
      .attr("width", (d: any) => d.width - 2 * pad)
      .attr("height", (d: any) => d.height - 2 * pad)
      .attr("x", (d: any) => -d.width / 2 + pad)
      .attr("y", (d: any) => -d.height / 2 + pad)
      .attr("stroke", "#fff")
      .attr("stroke-width", 1.5)
      .style("fill", (d: any) => {
        const category = d.card.category as keyof typeof CATEGORY_COLORS;
        return CATEGORY_COLORS[category]?.primary || "#94a3b8";
      });

    // Draw labels with word wrapping
    nodeElements
      .append("text")
      .attr("class", "label")
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .attr("fill", themeColors.labelFill)
      .style("user-select", "none")
      .style("pointer-events", "none")
      .each(function (d: any) {
        const text = d3.select(this);
        const words = d.card.title.split(/\s+/).reverse();
        const width = d.width - 20; // Padding for text
        const lineHeight = 1.1; // ems

        let word;
        let line: string[] = [];
        const lines: string[] = [];

        // Temporarily append a tspan to measure text lengths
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
        measureTspan.remove(); // Clean up

        // Now render the lines with proper vertical centering
        const numLines = lines.length;
        // The vertical offset to center multiple lines
        // 0.35em is the standard correction for the baseline
        const startDy = 0.35 - ((numLines - 1) * lineHeight) / 2;

        lines.forEach((lineText, i) => {
          text
            .append("tspan")
            .attr("x", 0)
            .attr("dy", i === 0 ? `${startDy}em` : `${lineHeight}em`)
            .text(lineText);
        });
      });

    // Track drag state to distinguish between click and actual drag
    let dragStartX = 0;
    let dragStartY = 0;
    let hasDragged = false;
    const DRAG_THRESHOLD = 3; // pixels - movement beyond this counts as a drag

    // Implement manual drag behavior for WebCola + D3 v6+ compatibility
    const drag = d3
      .drag<any, any>()
      .on("start", (event, _d) => {
        // Store start position but DON'T set fixed yet
        // (we wait until actual movement in drag handler)
        dragStartX = event.x;
        dragStartY = event.y;
        hasDragged = false;
      })
      .on("drag", (event, d) => {
        // Check if we've moved enough to count as a drag
        const dx = event.x - dragStartX;
        const dy = event.y - dragStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // Only set fixed=1 on first significant movement
        if (!hasDragged && distance > DRAG_THRESHOLD) {
          hasDragged = true;
          if (!event.active) d3cola.resume();
          if (d.leaves !== undefined) {
            const setFixed = (g: any, val: number) => {
              g.leaves?.forEach((idx: number) => {
                if (data.nodes[idx]) data.nodes[idx].fixed = val;
              });
              g.groups?.forEach((idx: number) => {
                if (data.groups[idx]) setFixed(data.groups[idx], val);
              });
            };
            setFixed(d, 1);
          } else {
            d.fixed = 1;
          }
        }

        // Only move if we're actually dragging
        if (hasDragged) {
          if (d.leaves !== undefined) {
            const moveX = event.dx;
            const moveY = event.dy;
            const moveGroupContents = (g: any) => {
              g.leaves?.forEach((nodeIdx: number) => {
                const n = data.nodes[nodeIdx];
                if (n) {
                  n.x += moveX;
                  n.y += moveY;
                  n.px = n.x;
                  n.py = n.y;
                }
              });
              g.groups?.forEach((groupIdx: number) => {
                const childGroup = data.groups[groupIdx];
                if (childGroup) moveGroupContents(childGroup);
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
      .on("end", (event, d) => {
        // Only release fixed if we actually dragged
        if (hasDragged) {
          if (d.leaves !== undefined) {
            const setFixed = (g: any, val: number) => {
              g.leaves?.forEach((idx: number) => {
                if (data.nodes[idx]) data.nodes[idx].fixed = val;
              });
              g.groups?.forEach((idx: number) => {
                if (data.groups[idx]) setFixed(data.groups[idx], val);
              });
            };
            setFixed(d, 0);
          } else {
            d.fixed = 0;
          }
          // Resume the simulation after drag ends so the graph continues to settle
          if (!event.active) d3cola.resume();
        }
        // Reset drag state
        hasDragged = false;
      });

    // Apply drag to the group
    nodeElements.call(drag as any);

    // Click handler - uses ref to avoid re-renders when callback changes
    nodeElements.on("click", (event: any, d: any) => {
      // D3 drag suppresses click events if a drag occurred
      event.stopPropagation();
      onNodeClickRef.current?.(d.card);
    });

    // Hover handler
    nodeElements
      .on("mouseenter", (_event, d) => {
        const hoveredNode = d;
        const connectedNodes = new Set<any>();
        const connectedLinkIds = new Set<string>();

        data.links.forEach((l: any) => {
          if (l.source === hoveredNode || l.target === hoveredNode) {
            connectedLinkIds.add(l.id);
            connectedNodes.add(l.source);
            connectedNodes.add(l.target);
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
            element.style("opacity", 0.2);
          }
        });

        link.each(function (linkData: any) {
          const element = d3.select(this);
          if (connectedLinkIds.has(linkData.id)) {
            element
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 4)
              .style("opacity", 1);
          } else {
            element.style("opacity", 0.1);
          }
        });

        linkDescription.style("opacity", (linkData) =>
          connectedLinkIds.has(linkData.id) ? 1 : 0.1,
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

        linkDescription.style("opacity", 1);
      });

    // Start with tiered iterations for smoother convergence:
    // We use fewer iterations to make the animation finish faster
    d3cola.start(15, 10, 10);

    // Tick handler - EXACTLY like working example
    const getIntersect = (source: any, target: any, isTarget: boolean) => {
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

    d3cola.on("tick", () => {
      link
        .attr("x1", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          // If the points are too close (shorter than the arrows themselves),
          // don't try to use the intersection as it creates artifacts.
          return dist < 15 ? d.source.x : p1.x;
        })
        .attr("y1", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? d.source.y : p1.y;
        })
        .attr("x2", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? d.target.x : p2.x;
        })
        .attr("y2", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          return dist < 15 ? d.target.y : p2.y;
        })
        .attr("marker-end", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          const dir = d.connection.direction;
          // Hide marker only if edge is extremely short
          if (dist < 10) return "none";
          return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
            ? "url(#arrowhead-end)"
            : "none";
        })
        .attr("marker-start", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          const dir = d.connection.direction;
          // Hide marker only if edge is extremely short
          if (dist < 10) return "none";
          return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
            ? "url(#arrowhead-start)"
            : "none";
        });

      linkDescription
        .attr("x", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          return (p1.x + p2.x) / 2;
        })
        .attr("y", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          return (p1.y + p2.y) / 2;
        })
        .style("visibility", (d: any) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(
            Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2),
          );
          // Hide description only if it's practically overlapping (less than 20px)
          return dist < 20 ? "hidden" : "visible";
        });

      nodeElements.attr("transform", (d: any) => `translate(${d.x},${d.y})`);

      // Update debug node data every frame
      const debugNodeData = data.nodes.find((n) => n.id === debugNodeId);
      if (debugNodeData) {
        setDebugNode({ ...debugNodeData });
      }

      group
        .attr("x", (d: any) => (d.bounds?.x || 0) + 15)
        .attr("y", (d: any) => (d.bounds?.y || 0) + 15)
        .attr("width", (d: any) => Math.max(0, (d.bounds?.width() || 0) - 30))
        .attr("height", (d: any) =>
          Math.max(0, (d.bounds?.height() || 0) - 30),
        );

      groupLabel
        .attr(
          "x",
          (d: any) => (d.bounds?.x || 0) + (d.bounds?.width() || 0) / 2,
        )
        .attr("y", (d: any) => (d.bounds?.y || 0) + 30);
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

      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
            WebCola
          </label>
          <span className="text-[8px] text-slate-400 dark:text-slate-500 italic">
            Hierarchical groups
          </span>
        </div>
        <button
          onClick={handleReset}
          className="w-full h-8 flex items-center justify-center gap-1 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200 text-[11px]"
        >
          <span className="material-icons text-sm">restart_alt</span>
          <span>Reset View</span>
        </button>
      </div>

      {/* Debug Panel - Node Inspector */}
      {debugNode && (
        <div className="absolute top-4 left-4 bg-slate-900/90 dark:bg-slate-950/90 text-slate-100 p-3 rounded-lg border border-slate-600 shadow-lg z-10 min-w-[180px] backdrop-blur-sm">
          <div className="flex items-center justify-between mb-2 border-b border-slate-600 pb-1">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              Debug Node
            </span>
            <span className="text-[9px] text-slate-500 font-mono">
              {debugNode.id.slice(0, 8)}...
            </span>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Title:</span>
              <span className="text-slate-200 font-medium truncate max-w-[100px]">
                {debugNode.card.title}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Position:</span>
              <span className="font-mono text-emerald-400">
                x: {debugNode.x.toFixed(1)}, y: {debugNode.y.toFixed(1)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Fixed:</span>
              <span
                className={
                  debugNode.fixed
                    ? "text-amber-400 font-medium"
                    : "text-slate-500"
                }
              >
                {debugNode.fixed ? "Yes" : "No"}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Width:</span>
              <span className="font-mono text-blue-400">
                {debugNode.width}px
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Height:</span>
              <span className="font-mono text-blue-400">
                {debugNode.height}px
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Prev Pos:</span>
              <span className="font-mono text-purple-400">
                px: {(debugNode.px ?? debugNode.x).toFixed(1)}, py: {(debugNode.py ?? debugNode.y).toFixed(1)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Type:</span>
              <span className="text-slate-200">
                {debugNode.card.type}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Category:</span>
              <span className="text-slate-200">
                {debugNode.card.category}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Group:</span>
              <span className="text-slate-200 font-mono text-[10px]">
                {debugNode.card.groupId ? debugNode.card.groupId.slice(0, 8) + "..." : "None"}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Connections:</span>
              <span className="font-mono text-cyan-400">
                {data.links.filter((l: any) => l.source.id === debugNode.id || l.target.id === debugNode.id).length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default WebColaView;
