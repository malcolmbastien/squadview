import { useEffect, useRef, useMemo, useCallback, memo } from "react";
import * as d3 from "d3";
import * as cola from "webcola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { CATEGORY_COLORS, LAYOUT_CONSTANTS } from "@/constants";
import type { Card, Connection, Group } from "@/types";

interface ColaD3NetworkViewProps {
  onNodeClick?: (card: Card) => void;
}

// WebCola Node type
interface ColaNode {
  id: string;
  card: Card;
  group: Group;
  radius: number;
  connectionCount: number;
  index?: number;
  x?: number;
  y?: number;
  width: number;
  height: number;
}

// WebCola Link type
interface ColaLink {
  id: string;
  connection: Connection;
  source: ColaNode;
  target: ColaNode;
}

// WebCola Group type with hierarchical support
interface ColaGroup {
  id: string;
  group: Group;
  leaves?: number[];
  groups?: ColaGroup[];
  padding?: number;
  bounds?: {
    x: number;
    y: number;
    width: () => number;
    height: () => number;
  };
}

const COLORS = {
  light: {
    background: "#f8fafc",
    edgeStroke: "#94a3b8",
    edgeOpacity: 0.6,
    nodeStroke: "#ffffff",
    labelFill: "#334155",
    parentFill: "#f1f5f9",
    parentStroke: "#cbd5e1",
    highlight: "#fbbf24",
  },
  dark: {
    background: "#0f172a",
    edgeStroke: "#475569",
    edgeOpacity: 0.8,
    nodeStroke: "#1e293b",
    labelFill: "#e2e8f0",
    parentFill: "#1e293b",
    parentStroke: "#334155",
    highlight: "#fbbf24",
  },
};

export const ColaD3NetworkView = memo(function ColaD3NetworkView({ onNodeClick }: ColaD3NetworkViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  // Helper for circle intersection
  const getIntersect = (
    source: ColaNode,
    target: ColaNode,
    isTarget: boolean,
  ) => {
    const node = isTarget ? target : source;
    const other = isTarget ? source : target;

    const dx = other.x! - node.x!;
    const dy = other.y! - node.y!;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist === 0) return { x: node.x!, y: node.y! };

    const radius = node.radius + 2; // Buffer for stroke
    return {
      x: node.x! + (dx * radius) / dist,
      y: node.y! + (dy * radius) / dist,
    };
  };

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(
    () => Array.from(connectionsMap.values()),
    [connectionsMap],
  );

  // Build data structures for WebCola with hierarchical groups
  const { nodes, links, groups } = useMemo(() => {
    // Create nodes with dimensions
    const nodes: ColaNode[] = cards.map((card, index) => {
      const connectionCount = getConnections(card.id).length;
      const group = groupsMap.get(card.groupId);
      const size = 40 + connectionCount * 4;

      return {
        id: card.id,
        card,
        group: group || {
          id: "",
          name: "",
          color: "#94a3b8",
          order: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        radius: 20 + connectionCount * 2,
        connectionCount,
        index: index,
        width: size,
        height: size,
        x: Math.random() * 800,
        y: Math.random() * 600,
      };
    });

    // Create node map for link creation
    const nodeMap = new Map<string, ColaNode>();
    nodes.forEach((node) => nodeMap.set(node.id, node));

    // Create links with node object references (WebCola expects objects initially)
    const links: ColaLink[] = connections
      .filter(
        (conn) =>
          cardsMap.has(conn.sourceCardId) && cardsMap.has(conn.targetCardId),
      )
      .map((conn) => ({
        id: conn.id,
        connection: conn,
        source: nodeMap.get(conn.sourceCardId)!,
        target: nodeMap.get(conn.targetCardId)!,
      }));

    // Build hierarchical groups
    const allGroups = Array.from(groupsMap.values());
    const colaGroups: ColaGroup[] = [];
    const processedGroups = new Set<string>();

    // Build group hierarchy recursively
    const buildColaGroup = (groupData: Group): ColaGroup => {
      if (processedGroups.has(groupData.id)) {
        return colaGroups.find((g) => g.id === `group-${groupData.id}`)!;
      }
      processedGroups.add(groupData.id);

      // Find node indices that belong to this group
      const leaves: number[] = [];
      nodes.forEach((node, idx) => {
        if (node.card.groupId === groupData.id) {
          leaves.push(idx);
        }
      });

      // Find and build child groups
      const childGroupsData = allGroups.filter(
        (g) => g.parentId === groupData.id,
      );
      const childGroups = childGroupsData.map(buildColaGroup);

      const colaGroup: ColaGroup = {
        id: `group-${groupData.id}`,
        group: groupData,
        leaves: leaves.length > 0 ? leaves : undefined,
        groups: childGroups.length > 0 ? childGroups : undefined,
        padding: 30, // Increased padding to allow for a gap between group boundaries
      };

      colaGroups.push(colaGroup);
      return colaGroup;
    };

    // Build starting from root groups
    const rootGroups = allGroups.filter((g) => !g.parentId);
    const topLevelGroups = rootGroups.map(buildColaGroup);

    return { nodes, links, groups: topLevelGroups };
  }, [cards, connections, groupsMap, cardsMap, getConnections]);

  // Create a stable key for the simulation to prevent restarts on non-topological changes
  const layoutKey = useMemo(() => {
    const nodeIds = nodes.map(n => n.id).sort().join(',');
    const linkIds = links.map(l => l.id).sort().join(',');
    const groupIds = groups.map(g => g.id).sort().join(',');
    return `${nodeIds}|${linkIds}|${groupIds}|${isDarkMode}`;
  }, [nodes, links, groups, isDarkMode]);

  useEffect(() => {
    if (!containerRef.current || !svgRef.current) return;

    const container = containerRef.current;
    const svg = d3.select(svgRef.current);
    const width = container.clientWidth;
    const height = container.clientHeight;

    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    const g = svg.append("g");

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    zoomRef.current = zoom;
    svg.call(zoom);

    // Add arrow markers
    const defs = g.append("defs");

    defs
      .append("marker")
      .attr("id", "arrowhead-end")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

    defs
      .append("marker")
      .attr("id", "arrowhead-start")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto-start-reverse")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

    const groupsGroup = g.append("g").attr("class", "groups");
    const linksGroup = g.append("g").attr("class", "links");
    const nodesGroup = g.append("g").attr("class", "nodes");

    // Use cola.d3adaptor for hierarchical grouping (like smallgroups.html example)
    const colaLayout = cola
      .d3adaptor(d3)
      .avoidOverlaps(true)
      .linkDistance((d: any) => d.length || LAYOUT_CONSTANTS.D3_FORCE_DISTANCE)
      .size([width, height]);
    
    // Prepare nodes with required properties for WebCola
    const preparedNodes = nodes.map((n, i) => ({
      ...n,
      index: i,
      x: n.x || Math.random() * width,
      y: n.y || Math.random() * height,
      width: n.width,
      height: n.height,
    }));

    // Prepare links with proper structure
    const preparedLinks = links.map((l) => ({
      ...l,
      length: LAYOUT_CONSTANTS.D3_FORCE_DISTANCE, // Explicit length from constant
    }));

    // Set nodes, links, and groups
    colaLayout
      .nodes(preparedNodes as unknown as cola.Node[])
      .links(preparedLinks as unknown as cola.Link<cola.Node>[])
      .groups(groups as unknown as cola.Group[]);

    // Draw groups
    const groupElements = groupsGroup
      .selectAll("rect.group")
      .data(groups)
      .join("rect")
      .attr("class", "group")
      .attr("rx", 8)
      .attr("ry", 8)
      .attr("fill", (d: ColaGroup) => {
        const color = d.group.color || "#94a3b8";
        const hex = color.replace("#", "");
        const r = parseInt(hex.substring(0, 2), 16);
        const gVal = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        if (isDarkMode) {
          const bgR = 15,
            bgG = 23,
            bgB = 42;
          return `rgb(${Math.round(r * 0.15 + bgR * 0.85)}, ${Math.round(gVal * 0.15 + bgG * 0.85)}, ${Math.round(b * 0.15 + bgB * 0.85)})`;
        } else {
          return `rgb(${Math.round(r * 0.06 + 255 * 0.94)}, ${Math.round(gVal * 0.06 + 255 * 0.94)}, ${Math.round(b * 0.06 + 255 * 0.94)})`;
        }
      })
      .attr(
        "stroke",
        (d: ColaGroup) => d.group.color || themeColors.parentStroke,
      )
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5,5")
      .attr("opacity", 0.7);

    // Group labels
    const groupLabels = groupsGroup
      .selectAll("text.group-label")
      .data(groups)
      .join("text")
      .attr("class", "group-label")
      .attr("text-anchor", "middle")
      .attr("font-size", "11px")
      .attr("font-weight", "bold")
      .attr("fill", (d: ColaGroup) => d.group.color || themeColors.labelFill)
      .attr("text-transform", "uppercase")
      .text((d: ColaGroup) => d.group.name);

    // Draw links
    const linkElements = linksGroup
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", themeColors.edgeStroke)
      .attr("stroke-opacity", themeColors.edgeOpacity)
      .attr("stroke-width", 2)
      .attr("marker-end", (d) => {
        const dir = d.connection.direction;
        return dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-end)"
          : "none";
      })
      .attr("marker-start", (d) => {
        const dir = d.connection.direction;
        return dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL"
          ? "url(#arrowhead-start)"
          : "none";
      });

    // Draw link labels
    const linkLabels = linksGroup
      .selectAll("text.link-label")
      .data(links.filter((d) => d.connection.description))
      .join("text")
      .attr("class", "link-label")
      .attr("font-size", "9px")
      .attr("fill", themeColors.labelFill)
      .attr("text-anchor", "middle")
      .attr("dy", -5)
      .text((d) => d.connection.description || "");

    // Draw nodes
    const nodeElements = nodesGroup
      .selectAll("g.node")
      .data(nodes)
      .join("g")
      .attr("class", "node")
      .style("cursor", "pointer");

    nodeElements
      .append("circle")
      .attr("r", (d) => d.radius)
      .attr(
        "fill",
        (d) => CATEGORY_COLORS[d.card.category]?.primary || "#94a3b8",
      )
      .attr("stroke", themeColors.nodeStroke)
      .attr("stroke-width", 3);

    nodeElements
      .append("text")
      .attr("dy", (d) => d.radius + 15)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .attr("fill", themeColors.labelFill)
      .style("pointer-events", "none")
      .text((d) => d.card.title);

    // Make nodes and groups draggable
    nodeElements.call(
      colaLayout.drag as unknown as (
        selection: d3.Selection<d3.BaseType, ColaNode, d3.BaseType, unknown>,
      ) => void,
    );
    groupElements.call(
      colaLayout.drag as unknown as (
        selection: d3.Selection<d3.BaseType, ColaGroup, d3.BaseType, unknown>,
      ) => void,
    );

    // Click handler
    nodeElements.on("click", (event, d) => {
      event.stopPropagation();
      if (onNodeClick) {
        onNodeClick(d.card);
      }
    });

    // Hover handlers
    nodeElements
      .on("mouseenter", (_event, d) => {
        const hoveredNodeId = d.id;
        const connectedNodeIds = new Set<string>();
        const connectedLinkIds = new Set<string>();

        links.forEach((link) => {
          if (
            link.source.id === hoveredNodeId ||
            link.target.id === hoveredNodeId
          ) {
            connectedLinkIds.add(link.id);
            connectedNodeIds.add(link.source.id);
            connectedNodeIds.add(link.target.id);
          }
        });

        nodeElements.each(function (nodeData) {
          const element = d3.select(this);
          if (
            nodeData.id === hoveredNodeId ||
            connectedNodeIds.has(nodeData.id)
          ) {
            element
              .select("circle")
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 4);
            element.style("opacity", 1);
          } else {
            element.style("opacity", 0.2);
          }
        });

        linkElements.each(function (linkData) {
          const element = d3.select(this);
          if (connectedLinkIds.has(linkData.id)) {
            element
              .attr("stroke", themeColors.highlight)
              .attr("stroke-width", 4)
              .attr("stroke-opacity", 1);
          } else {
            element.attr("stroke-opacity", 0.1);
          }
        });

        linkLabels.style("opacity", (labelData) => {
          const sourceId = labelData.source.id;
          const targetId = labelData.target.id;
          return sourceId === hoveredNodeId || targetId === hoveredNodeId
            ? 1
            : 0.1;
        });
      })
      .on("mouseleave", () => {
        nodeElements.each(function () {
          const element = d3.select(this);
          element
            .select("circle")
            .attr("stroke", themeColors.nodeStroke)
            .attr("stroke-width", 3);
          element.style("opacity", 1);
        });

        linkElements
          .attr("stroke", themeColors.edgeStroke)
          .attr("stroke-width", 2)
          .attr("stroke-opacity", themeColors.edgeOpacity);

        linkLabels.style("opacity", 1);
      });

    // Start layout with iterations
    // Increased iterations to allow nodes to push further apart
    colaLayout.start(30, 20, 20);

    // Handle tick events - update positions
    colaLayout.on("tick", () => {
      // Update nodes
      nodeElements.attr(
        "transform",
        (d: ColaNode) => `translate(${d.x || 0},${d.y || 0})`,
      );

      // Update links with circle intersection
      linkElements
        .attr("x1", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (d.source as unknown as ColaNode).x! : p1.x;
        })
        .attr("y1", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (d.source as unknown as ColaNode).y! : p1.y;
        })
        .attr("x2", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (d.target as unknown as ColaNode).x! : p2.x;
        })
        .attr("y2", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (d.target as unknown as ColaNode).y! : p2.y;
        })
        .attr("marker-end", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          const dir = d.connection.direction;
          if (dist < 20) return "none";
          return (dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-end)" : "none";
        })
        .attr("marker-start", (d: ColaLink) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          const dir = d.connection.direction;
          if (dist < 20) return "none";
          return (dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-start)" : "none";
        });

      // Update link labels
      linkLabels
        .attr("x", (d: ColaLink) => {
          const sx = (d.source as unknown as ColaNode).x || 0;
          const tx = (d.target as unknown as ColaNode).x || 0;
          return (sx + tx) / 2;
        })
        .attr("y", (d: ColaLink) => {
          const sy = (d.source as unknown as ColaNode).y || 0;
          const ty = (d.target as unknown as ColaNode).y || 0;
          return (sy + ty) / 2;
        });

      // Update groups using bounds with an inset for gaps
      groupElements
        .attr("x", (d: ColaGroup) => (d.bounds?.x || 0) + 15)
        .attr("y", (d: ColaGroup) => (d.bounds?.y || 0) + 15)
        .attr("width", (d: ColaGroup) =>
          Math.max(0, (d.bounds?.width() || 100) - 30),
        )
        .attr("height", (d: ColaGroup) =>
          Math.max(0, (d.bounds?.height() || 100) - 30),
        );

      groupLabels
        .attr(
          "x",
          (d: ColaGroup) => (d.bounds?.x || 0) + (d.bounds?.width() || 100) / 2,
        )
        .attr("y", (d: ColaGroup) => (d.bounds?.y || 0) + 35); // Adjusted for inset gap
    });

    return () => {
      colaLayout.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, themeColors, onNodeClick]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current || !svgRef.current) return;
      const container = containerRef.current;
      const width = container.clientWidth;
      const height = container.clientHeight;
      d3.select(svgRef.current).attr("width", width).attr("height", height);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleResetView = useCallback(() => {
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

      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10 min-w-[160px]">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
            CoLa (D3) Layout
          </label>
          <span className="text-[8px] text-slate-400 dark:text-slate-500 italic">
            Hierarchical grouping with constraints
          </span>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-600 my-1" />

        <button
          onClick={handleResetView}
          className="w-full h-8 flex items-center justify-center gap-1 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200 text-[11px]"
        >
          <span className="material-icons text-sm">restart_alt</span>
          <span>Reset View</span>
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10 max-w-[220px]">
        <h5 className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-2">
          Visual Guide
        </h5>
        <div className="space-y-1.5 text-[10px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded border-2 border-dashed"
              style={{
                borderColor: themeColors.parentStroke,
                background: themeColors.parentFill,
              }}
            />
            <span>Groups (hierarchical, draggable)</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded-full"
              style={{
                background: CATEGORY_COLORS.TEAMS_UNITS?.primary || "#8b5cf6",
              }}
            />
            <span>Cards (non-overlapping)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-slate-400" />
            <span>Connections</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-600 text-[9px] text-slate-500">
            Nested groups stay contained. Disjoint groups don't overlap.
          </div>
        </div>
      </div>
    </div>
  );
});

export default ColaD3NetworkView;
