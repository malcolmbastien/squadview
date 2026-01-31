import { useEffect, useRef, useMemo, useState } from "react";
import * as d3 from "d3";
import * as cola from "webcola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import {
  CATEGORY_COLORS,
  TEAM_TYPE_LABELS,
} from "@/constants";
import { CardType, Category, ConnectionDirection } from "@/types";
import type { Card } from "@/types";

interface NodeDatum extends cola.Node {
  id: string;
  title: string;
  category: Category;
  groupId: string;
  type: CardType;
  radius: number;
}

interface LinkDatum {
  source: NodeDatum | number;
  target: NodeDatum | number;
  id: string;
  description?: string;
  direction: ConnectionDirection;
  sourceId: string;
  targetId: string;
}

interface NetworkViewProps {
  width?: number;
  height?: number;
  onNodeClick?: (card: Card) => void;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  showTierGroups?: boolean;
}

interface TooltipState {
  card: Card;
  x: number;
  y: number;
}

const TYPE_ICONS: Record<CardType, string> = {
  [CardType.TEAM]: "groups",
  [CardType.RITUAL]: "event",
  [CardType.DEMAND]: "lightbulb",
  [CardType.WORK_ITEM]: "assignment",
  [CardType.WORK]: "dashboard",
};

// Colors for light/dark mode
const COLORS = {
  light: {
    background: "#f8fafc",
    linkStroke: "#cbd5e1",
    linkOpacity: 0.4,
    nodeStroke: "#ffffff",
    labelFill: "#475569",
  },
  dark: {
    background: "#0f172a",
    linkStroke: "#475569",
    linkOpacity: 0.6,
    nodeStroke: "#1e293b",
    labelFill: "#cbd5e1",
  },
};

export function NetworkView({
  width = 800,
  height = 600,
  onNodeClick,
}: NetworkViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<SVGGElement>(null);
  const layoutRef = useRef<any>(null); // Type 'any' for Cola adaptor
  const nodesRef = useRef<NodeDatum[]>([]);
  const zoomRef = useRef<any>(null);
  
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const groupsMap = useGroupStore((state) => state.groups);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(
    () => Array.from(connectionsMap.values()),
    [connectionsMap]
  );

  // Main Effect: Cola Layout
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const svg = d3.select(svgRef.current);
    const container = d3.select(containerRef.current);

    // Initialize Cola if not exists
    if (!layoutRef.current) {
      layoutRef.current = cola.d3adaptor(d3)
        .linkDistance(120)
        .avoidOverlaps(true)
        .handleDisconnected(true);
        
      // Zoom behavior
      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on("zoom", (event) => {
          container.attr("transform", event.transform);
        });
      
      zoomRef.current = zoom;
      svg.call(zoom as any);
      
      // Set initial transform to identity - the viewBox handles the scaling
      // Nodes are positioned relative to viewBox coordinates (0,0) to (width,height)
      svg.call(zoom.transform, d3.zoomIdentity);
    }

    const d3cola = layoutRef.current;
    d3cola.size([width, height]);
    
    // --- Data Preparation ---

    // 1. Nodes
    const existingNodesById = new Map(nodesRef.current.map(n => [n.id, n]));
    
    // Use viewBox dimensions (width/height props) for initial positioning
    // since we're using viewBox on the SVG now
    const viewBoxWidth = width;
    const viewBoxHeight = height;

    const nodes: NodeDatum[] = cards.map((card, i) => {
        const existing = existingNodesById.get(card.id);
        
        const x = existing?.x;
        const y = existing?.y;
        
        // Size for overlap avoidance
        const radius = 24 + getConnections(card.id).length * 1.5;
        
        // Start at viewBox center with small random jitter to prevent perfect overlap
        const startX = x ?? viewBoxWidth / 2 + (Math.random() - 0.5) * 100;
        const startY = y ?? viewBoxHeight / 2 + (Math.random() - 0.5) * 100;
        
        let node: NodeDatum;
        if (existing) {
            node = existing;
            // Only set position if it doesn't have one yet
            if (node.x == null || node.y == null) {
                node.x = startX;
                node.y = startY;
            }
        } else {
            node = {
                ...card,
                x: startX,
                y: startY,
                width: radius * 2 + 10,
                height: radius * 2 + 10,
                index: i,
                radius: radius,
            } as NodeDatum;
        }
        
        Object.assign(node, card);
        node.radius = radius;
        node.width = radius * 2 + 10;
        node.height = radius * 2 + 10;
        
        return node;
    });

    nodesRef.current = nodes;
    const nodeIndexById = new Map(nodes.map((n, i) => [n.id, i]));

    // 2. Links
    const links: LinkDatum[] = connections.map(conn => {
        return {
            source: nodeIndexById.get(conn.sourceCardId)!,
            target: nodeIndexById.get(conn.targetCardId)!,
            id: conn.id,
            sourceId: conn.sourceCardId,
            targetId: conn.targetCardId,
            direction: conn.direction,
            description: conn.description
        };
    }).filter(l => l.source !== undefined && l.target !== undefined);

    // 3. Groups
    const allGroups = Array.from(groupsMap.values());
    
    const colaGroups: any[] = allGroups.map(g => ({
        id: g.id,
        name: g.name,
        color: g.color,
        leaves: [],
        groups: [],
        padding: 40
    }));
    
    const groupIndexById = new Map(colaGroups.map((g, i) => [g.id, i]));
    
    // Populate leaves
    nodes.forEach((n, i) => {
        if (n.groupId && groupIndexById.has(n.groupId)) {
            const gIndex = groupIndexById.get(n.groupId)!;
            colaGroups[gIndex].leaves.push(i);
        }
    });
    
    // Populate hierarchy
    allGroups.forEach((g) => {
        if (g.parentId && groupIndexById.has(g.parentId)) {
            const parentIndex = groupIndexById.get(g.parentId)!;
            const childIndex = groupIndexById.get(g.id)!;
            colaGroups[parentIndex].groups.push(childIndex);
        }
    });
    
    // --- Update Simulation ---
    
    d3cola
        .nodes(nodes)
        .links(links)
        .groups(colaGroups)
        .jaccardLinkLengths(100, 0.7)
        .symmetricDiffLinkLengths(12)
        .start(50, 60, 40); // More iterations to let the graph spread out

    // --- Custom Drag Handler ---
    const drag = d3.drag<any, any>()
        .subject((d) => ({ x: d.x, y: d.y }))
        .on("start", (event, d) => {
            event.sourceEvent.stopPropagation();
            d3cola.stop();
            if (d.leaves) { // Group
                d.leaves.forEach((i: number) => {
                    const leaf = nodesRef.current[i];
                    if (!leaf) return;
                    // @ts-expect-error cola node fixed property not in type
                    leaf.fixed |= 1;
                    leaf.fx = leaf.x;
                    leaf.fy = leaf.y;
                });
            } else { // Node
                // @ts-expect-error cola node fixed property not in type
                d.fixed |= 1;
                d.fx = d.x;
                d.fy = d.y;
            }
        })
        .on("drag", (event, d) => {
            d3cola.resume(); 
            if (d.leaves) {
                const dx = event.dx;
                const dy = event.dy;
                d.leaves.forEach((i: number) => {
                    const leaf = nodesRef.current[i];
                    if (!leaf) return;
                    leaf.x += dx;
                    leaf.y += dy;
                    leaf.px = leaf.x;
                    leaf.py = leaf.y;
                    leaf.fx = leaf.x;
                    leaf.fy = leaf.y;
                });
            } else {
                d.x = event.x;
                d.y = event.y;
                d.px = event.x;
                d.py = event.y;
                d.fx = event.x;
                d.fy = event.y;
            }
        })
        .on("end", (_event, d) => {
            if (d.leaves) {
                d.leaves.forEach((i: number) => {
                    const leaf = nodesRef.current[i];
                    if (!leaf) return;
                    // @ts-expect-error cola node fixed property not in type
                    leaf.fixed &= ~1;
                    leaf.fx = null;
                    leaf.fy = null;
                });
            } else {
                // @ts-expect-error cola node fixed property not in type
                d.fixed &= ~1;
                d.fx = null;
                d.fy = null;
            }
            d3cola.alpha(0.1).start();
        });

    // --- Rendering ---
    
    // 1. Groups (Rects)
    let groupLayer = container.select("g.groups");
    if (groupLayer.empty()) groupLayer = container.insert("g", ":first-child").attr("class", "groups");
    
    const group = groupLayer.selectAll<SVGGElement, any>("g.group")
        .data(colaGroups, (d: any) => d.id);
        
    group.exit().remove();
    
    const groupEnter = group.enter().append("g").attr("class", "group");
    
    groupEnter.append("rect")
        .attr("rx", 16).attr("ry", 16)
        .style("stroke-width", 2)
        .style("fill-opacity", 0.1)
        .call(drag);
        
    groupEnter.append("text")
        .attr("class", "group-label")
        .style("text-anchor", "middle")
        .style("font-size", "11px")
        .style("font-weight", "900")
        .style("text-transform", "uppercase")
        .style("pointer-events", "none");
        
    // @ts-expect-error d3 selection merge type mismatch
    const groupMerged: any = groupEnter.merge(group);
    
    groupMerged.select("rect")
        .style("stroke", (d: any) => d.color)
        .style("fill", (d: any) => d.color);
        
    groupMerged.select("text")
        .text((d: any) => d.name)
        .style("fill", (d: any) => d.color);

    // 2. Links
    let linkLayer = container.select("g.links");
    if (linkLayer.empty()) linkLayer = container.append("g").attr("class", "links");
    
    const link = linkLayer.selectAll<SVGLineElement, LinkDatum>("line")
        .data(links, (d: LinkDatum) => d.id);
        
    link.exit().remove();
    const linkEnter = link.enter().append("line")
        .attr("stroke-width", 2);
        
    // @ts-expect-error d3 selection merge type mismatch
    const linkMerged: any = linkEnter.merge(link);

    // 3. Nodes
    let nodeLayer = container.select("g.nodes");
    if (nodeLayer.empty()) nodeLayer = container.append("g").attr("class", "nodes");
    
    const node = nodeLayer.selectAll<SVGGElement, NodeDatum>("g.node")
        .data(nodes, (d: NodeDatum) => d.id);
        
    node.exit().remove();
    
    const nodeEnter = node.enter().append("g")
        .attr("class", "node")
        .call(drag);
        
    nodeEnter.append("circle")
        .attr("class", "visible")
        .attr("stroke-width", 2.5);
        
    nodeEnter.append("text")
        .attr("class", "material-icons")
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle");
        
    nodeEnter.append("text")
        .attr("class", "label")
        .attr("text-anchor", "middle")
        .attr("font-size", "9px")
        .attr("font-weight", "800")
        .attr("dy", 12);
        
    // @ts-expect-error d3 selection merge type mismatch
    const nodeMerged: any = nodeEnter.merge(node);
    
    // Update Node Visuals
    nodeMerged.select("circle")
        .attr("r", (d: NodeDatum) => d.radius)
        .attr("fill", (d: NodeDatum) => CATEGORY_COLORS[d.category]?.primary || "#94a3b8")
        .attr("stroke", themeColors.nodeStroke);
        
    nodeMerged.select(".material-icons")
        .text((d: NodeDatum) => TYPE_ICONS[d.type])
        .attr("fill", "#fff")
        .attr("font-size", (d: NodeDatum) => `${d.radius * 0.8}px`);
        
    nodeMerged.select(".label")
        .text((d: NodeDatum) => d.title)
        .attr("dy", (d: NodeDatum) => d.radius + 14)
        .attr("fill", themeColors.labelFill);

    // Simple centering - nodes start at center of viewBox with initial transform

    // --- Tick Handler ---
    d3cola.on("tick", () => {
        nodeMerged.attr("transform", (d: NodeDatum) => `translate(${d.x},${d.y})`);
        
        linkMerged
            .attr("x1", (d: LinkDatum) => (d.source as NodeDatum).x)
            .attr("y1", (d: LinkDatum) => (d.source as NodeDatum).y)
            .attr("x2", (d: LinkDatum) => (d.target as NodeDatum).x)
            .attr("y2", (d: LinkDatum) => (d.target as NodeDatum).y)
            .attr("stroke", themeColors.linkStroke)
            .attr("stroke-opacity", themeColors.linkOpacity);
            
        groupMerged.select("rect")
            .attr("x", (d: any) => d.bounds ? d.bounds.x : 0)
            .attr("y", (d: any) => d.bounds ? d.bounds.y : 0)
            .attr("width", (d: any) => d.bounds ? d.bounds.width() : 0)
            .attr("height", (d: any) => d.bounds ? d.bounds.height() : 0);
            
        groupMerged.select("text")
            .attr("x", (d: any) => d.bounds ? d.bounds.x + d.bounds.width()/2 : 0)
            .attr("y", (d: any) => d.bounds ? d.bounds.y + 20 : 0);
    });
    
    // Interactions
    nodeMerged.on("click", (e: any, d: NodeDatum) => {
        e.stopPropagation();
        const card = cardsMap.get(d.id);
        if (card && onNodeClick) onNodeClick(card);
    });
    
    // Mouseover logic...
    nodeMerged.on("mouseover", (e: any, d: NodeDatum) => {
        const card = cardsMap.get(d.id);
        if (card) {
            setTooltip({
                card,
                x: e.clientX,
                y: e.clientY
            });
        }
    }).on("mouseout", () => {
        setTooltip(null);
    });
    
    return () => {
        d3cola.stop();
    };
    
  }, [cards, connections, groupsMap, width, height, isDarkMode, themeColors]);

  // Render helpers
  const renderMetadata = (card: Card) => {
    const meta = card.metadata;
    if (!meta) return null;
    return (
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/50 space-y-1">
            {meta.teamType && <span className="block text-[8px] font-bold uppercase text-slate-400">Team Type</span>}
            {meta.teamType && <span className="block text-[10px] text-slate-600 dark:text-slate-300">{TEAM_TYPE_LABELS[meta.teamType]}</span>}
        </div>
    );
  };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: "100%", height: "100%", background: themeColors.background, borderRadius: "12px" }}
      >
        <g ref={containerRef} />
      </svg>
      
      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-[2000] pointer-events-none transition-transform duration-75 ease-out"
          style={{
            left: tooltip.x + 15,
            top: tooltip.y + 15,
          }}
        >
          <div className="min-w-[180px] max-w-[240px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xl">
            <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white leading-tight">
              {tooltip.card.title}
            </h4>
            {renderMetadata(tooltip.card)}
          </div>
        </div>
      )}
      
      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
          <button
            onClick={() => {
                if (zoomRef.current && svgRef.current && containerRef.current) {
                    d3.select(svgRef.current)
                    .transition().duration(300)
                    .call(zoomRef.current.transform, d3.zoomIdentity);
                }
            }}
            className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200"
            title="Reset View"
          >
            <span className="material-icons text-lg">restart_alt</span>
          </button>
      </div>
    </div>
  );
}

export default NetworkView;
