/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useMemo, useCallback } from "react";
import * as d3 from "d3";
import * as cola from "webcola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { CATEGORY_COLORS } from "@/constants";
import type { Card, Connection } from "@/types";

interface WebColaViewProps {
  onNodeClick?: (card: Card) => void;
}

// Simple node - matches working example
interface Node {
  id: string;
  card: Card;
  width: number;
  height: number;
  x: number;
  y: number;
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
  },
  dark: {
    background: "#0f172a",
    edgeStroke: "#475569",
    labelFill: "#e2e8f0",
  },
};

export function WebColaView({ onNodeClick }: WebColaViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(() => Array.from(connectionsMap.values()), [connectionsMap]);

  // Build data exactly like the working example
  const data = useMemo(() => {
    // Create nodes
    const nodes: Node[] = cards.map((card, i) => {
      const connectionCount = getConnections(card.id).length;
      const size = 40 + connectionCount * 4;
      return {
        id: card.id,
        card,
        width: size,
        height: size,
        x: 100 + (i * 50) % 800,
        y: 100 + (i * 70) % 600,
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
    const allGroups = Array.from(groupsMap.values());
    const groupArray: Group[] = [];
    const groupIndexMap = new Map<string, number>();

    // 1. Identify which groups are "active" (have nodes or will have children)
    const activeGroupIds = new Set<string>();
    cards.forEach(card => {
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
          padding: 20, // Slightly more padding like the example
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
        const childGroups = allGroups.filter((g) => g.parentId === groupData.id);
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
  }, [cards, connections, groupsMap, cardsMap, getConnections]);

  useEffect(() => {
    if (!containerRef.current || !svgRef.current) return;

    const container = containerRef.current;
    const svg = d3.select(svgRef.current);
    const width = container.clientWidth;
    const height = container.clientHeight;

    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    const g = svg.append("g");

    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
      g.attr("transform", event.transform.toString());
    });
    zoomRef.current = zoom;
    svg.call(zoom);

    const groupsGroup = g.append("g");
    const linksGroup = g.append("g");
    const nodesGroup = g.append("g");

    // Setup cola exactly like working example
    const d3cola = cola.d3adaptor(d3)
      .linkDistance(120) // Slightly more space
      .avoidOverlaps(true)
      .handleDisconnected(true)
      .size([width, height]);

    // Set data
    d3cola.nodes(data.nodes);
    d3cola.links(data.links);
    if (data.groups.length > 0) {
      d3cola.groups(data.groups as unknown as cola.Group[]);
    }

    // Use Jaccard link lengths for more natural group clustering
    // This is common in the hierarchical examples
    d3cola.jaccardLinkLengths(100, 0.7);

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
      .attr("stroke", (d: Group) => {
        // Use group's defined color or the scale
        const groupData = Array.from(groupsMap.values()).find((g) => g.id === d.id);
        return groupData?.color || colorScale(d.id);
      })
      .attr("stroke-width", 2)
      .style("fill", (d: Group) => {
        const groupData = Array.from(groupsMap.values()).find((g) => g.id === d.id);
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
      .style("opacity", 0.7);

    // Draw links
    const link = linksGroup
      .selectAll(".link")
      .data(data.links)
      .join("line")
      .attr("class", "link")
      .attr("stroke", themeColors.edgeStroke)
      .attr("stroke-width", 2);

    // Draw nodes
    const pad = 3;
    const node = nodesGroup
      .selectAll(".node")
      .data(data.nodes)
      .join("rect")
      .attr("class", "node")
      .attr("rx", 5)
      .attr("ry", 5)
      .attr("width", (d: any) => d.width - 2 * pad)
      .attr("height", (d: any) => d.height - 2 * pad)
      .attr("stroke", "#fff")
      .attr("stroke-width", 1.5)
      .style("fill", (d: any) => CATEGORY_COLORS[d.card.category]?.primary || "#94a3b8")
      .style("cursor", "move");

    // Implement manual drag behavior for WebCola + D3 v6+ compatibility
    const drag = d3.drag<any, any>()
      .on("start", (_event, d) => {
        d.fixed = 1; // Tell WebCola this node/group is fixed
      })
      .on("drag", (event, d) => {
        // WebCola uses px/py for the fixed position
        d.px = event.x;
        d.py = event.y;
        d3cola.resume(); // Keep simulation running
      })
      .on("end", (_event, d) => {
        d.fixed = 0; // Release the node/group
      });

    // Apply drag to groups
    group.call(drag as any);

    // Apply drag to nodes
    node.call(drag as any);

    // Draw labels (NOT draggable - they follow their nodes)
    const label = nodesGroup
      .selectAll(".label")
      .data(data.nodes)
      .join("text")
      .attr("class", "label")
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .attr("fill", themeColors.labelFill)
      .text((d: any) => d.card.title);

    // Click handler
    node.on("click", (event: any, d: any) => {
      event.stopPropagation();
      onNodeClick?.(d.card);
    });

    // Start with tiered iterations for smoother convergence:
    d3cola.start(10, 15, 20);

    // Tick handler - EXACTLY like working example
    d3cola.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("x", (d: any) => d.x - d.width / 2 + pad)
        .attr("y", (d: any) => d.y - d.height / 2 + pad);

      group
        .attr("x", (d: any) => d.bounds.x)
        .attr("y", (d: any) => d.bounds.y)
        .attr("width", (d: any) => d.bounds.width())
        .attr("height", (d: any) => d.bounds.height());

      label
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => d.y + 4);
    });

    return () => {
      // Stop the layout and clear all references
      d3cola.stop();
      d3cola.nodes([]);
      d3cola.links([]);
      d3cola.groups([]);
    };
  }, [data, groupsMap, themeColors, isDarkMode, onNodeClick]);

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
    d3.select(svgRef.current).transition().duration(300).call(zoomRef.current.transform as any, d3.zoomIdentity);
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
          <label className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">WebCola</label>
          <span className="text-[8px] text-slate-400 dark:text-slate-500 italic">Hierarchical groups</span>
        </div>
        <button
          onClick={handleReset}
          className="w-full h-8 flex items-center justify-center gap-1 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200 text-[11px]"
        >
          <span className="material-icons text-sm">restart_alt</span>
          <span>Reset View</span>
        </button>
      </div>
    </div>
  );
}

export default WebColaView;
