import { useEffect, useRef, useMemo, useState } from "react";
import * as d3 from "d3";
import { useCardStore } from "@/stores/cardStore";
import { useThemeStore } from "@/stores/themeStore";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  TEAM_TYPE_LABELS,
  FREQUENCY_LABELS,
  DEMAND_TYPE_LABELS,
  TIER_COLORS,
} from "@/constants";
import {
  CardType,
  Category,
  GovernanceTier,
  ConnectionDirection,
} from "@/types";
import type { Card } from "@/types";

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  category: Category;
  tierId: string;
  type: CardType;
  radius: number;
}

interface LinkDatum extends d3.SimulationLinkDatum<NodeDatum> {
  id: string;
  source: string | NodeDatum;
  target: string | NodeDatum;
  description?: string;
  direction: ConnectionDirection;
  sourceId: string;
  targetId: string;
}

interface NetworkViewProps {
  width?: number;
  height?: number;
  onNodeClick?: (card: Card) => void;
  showTierGroups?: boolean;
}

interface TooltipState {
  card: Card;
  x: number;
  y: number;
}

type ColorMode = "category" | "tier";

interface ConnectionDragState {
  isDragging: boolean;
  sourceNodeId: string | null;
  sourceX: number;
  sourceY: number;
  currentX: number;
  currentY: number;
  targetNodeId: string | null;
}

const TYPE_ICONS: Record<CardType, string> = {
  [CardType.TEAM]: "groups",
  [CardType.RITUAL]: "event",
  [CardType.DEMAND]: "lightbulb",
  [CardType.WORK_ITEM]: "assignment",
  [CardType.WORK]: "dashboard",
};

// Simple deterministic pseudo-random generator based on a string ID
function getDeterministicRandom(id: string, seed: number = 0): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  // Use the hash and seed to produce a value between -0.5 and 0.5
  return (Math.abs(hash + seed * 12345) % 1000) / 1000 - 0.5;
}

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
  showTierGroups = true,
}: NetworkViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<SVGGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(
    null,
  );
  const nodesRef = useRef<NodeDatum[]>([]);
  const isInitialRender = useRef(true);
  const isDraggingRef = useRef(false);
  const prevDataRef = useRef({ nodeCount: 0, linkCount: 0 });
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("category");
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState(false);
  const connectionModeRef = useRef(connectionMode);

  // Keep ref in sync with state so event handlers always have current value
  useEffect(() => {
    connectionModeRef.current = connectionMode;
  }, [connectionMode]);

  const [connectionDrag, setConnectionDrag] = useState<ConnectionDragState>({
    isDragging: false,
    sourceNodeId: null,
    sourceX: 0,
    sourceY: 0,
    currentX: 0,
    currentY: 0,
    targetNodeId: null,
  });
  const connectionDragRef = useRef(connectionDrag);

  // Keep ref in sync with state so event handlers always have current value
  useEffect(() => {
    connectionDragRef.current = connectionDrag;
  }, [connectionDrag]);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const addConnection = useCardStore((state) => state.addConnection);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(
    () => Array.from(connectionsMap.values()),
    [connectionsMap],
  );

  const zoomBehaviorRef = useRef<d3.ZoomBehavior<
    SVGSVGElement,
    unknown
  > | null>(null);

  // Get current theme colors
  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);

    if (!containerRef.current) {
      const g = svg.append("g").attr("class", "network-container");
      containerRef.current = g.node() as SVGGElement;

      const zoom = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on("zoom", (event) => {
          g.attr("transform", event.transform);
        });

      svg.call(zoom);
      zoomBehaviorRef.current = zoom;

      // Define arrowhead markers
      const defs = svg.append("defs");

      const createMarker = (id: string, color: string) => {
        defs
          .append("marker")
          .attr("id", id)
          .attr("viewBox", "0 -5 10 10")
          .attr("refX", 10) // Tip of the arrow at node boundary
          .attr("refY", 0)
          .attr("markerWidth", 8) // Larger to match bolder lines
          .attr("markerHeight", 8)
          .attr("orient", "auto")
          .append("path")
          .attr("d", "M0,-5L10,0L0,5")
          .attr("fill", color);
      };

      createMarker("arrowhead-light", COLORS.light.linkStroke);
      createMarker("arrowhead-dark", COLORS.dark.linkStroke);
      createMarker("arrowhead-highlight", "#3b82f6");

      // Define start markers (pointing backwards)
      const createStartMarker = (id: string, color: string) => {
        defs
          .append("marker")
          .attr("id", id)
          .attr("viewBox", "0 -5 10 10")
          .attr("refX", 0) // Tip of the arrow at node boundary (at start)
          .attr("refY", 0)
          .attr("markerWidth", 8) // Larger to match bolder lines
          .attr("markerHeight", 8)
          .attr("orient", "auto")
          .append("path")
          .attr("d", "M10,-5L0,0L10,5") // Flipped path
          .attr("fill", color);
      };

      createStartMarker("arrowhead-light-start", COLORS.light.linkStroke);
      createStartMarker("arrowhead-dark-start", COLORS.dark.linkStroke);
      createStartMarker("arrowhead-highlight-start", "#3b82f6");
    }

    if (!simulationRef.current) {
      simulationRef.current = d3
        .forceSimulation<NodeDatum>()
        .force(
          "link",
          d3
            .forceLink<NodeDatum, LinkDatum>()
            .id((d) => d.id)
            .distance(120), // Keeps connections readable
        )
        .force("charge", d3.forceManyBody().strength(-1500)) // Strong enough to spread them, but not explode
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force(
          "collision",
          d3
            .forceCollide<NodeDatum>()
            .radius((d) => d.radius + 30)
            .iterations(2), // Extra padding prevents overlap
        )
        .force(
          "tierY",
          d3
            .forceY<NodeDatum>((d) => {
              if (!showTierGroups) return height / 2;
              // Position tiers in vertical bands with strong separation
              const tierOrder = ["tier-strategic", "tier-portfolio", "tier-team"];
              const tierIndex = tierOrder.indexOf(d.tierId);
              if (tierIndex === -1) return height / 2;
              // Space tiers vertically with larger gaps between bands
              const gapSize = 100; // Minimum gap between tier bands
              const availableHeight = height - gapSize * 2;
              const bandHeight = availableHeight / 3;
              return gapSize + bandHeight * tierIndex + bandHeight / 2;
            })
            .strength(showTierGroups ? 0.5 : 0),
        )
        .force(
          "tierX",
          d3
            .forceX<NodeDatum>(() => {
              if (!showTierGroups) return width / 2;
              // Keep all tiers centered horizontally
              return width / 2;
            })
            .strength(showTierGroups ? 0.05 : 0),
        )
        .alphaDecay(0.02) // Key change: Higher = settles faster (stops moving sooner)
        .velocityDecay(0.8); // Key change: Lower friction = moves fluidly into place, then stops
    }
  }, [width, height, showTierGroups]);

  useEffect(() => {
    if (!containerRef.current || !simulationRef.current) return;

    const g = d3.select(containerRef.current);
    const simulation = simulationRef.current;

    const existingNodesById = new Map(nodesRef.current.map((d) => [d.id, d]));
    const newlyPositioned = new Map<string, { x: number; y: number }>();

    const nodesData: NodeDatum[] = cards.map((card, index) => {
      const existing = existingNodesById.get(card.id);

      let x = existing?.x;
      let y = existing?.y;

      if (x === undefined || y === undefined) {
        // Smart Positioning: Find neighbors that already have positions
        const neighbors = getConnections(card.id);
        const positionedNeighbors = neighbors
          .map((conn) => {
            const targetId =
              conn.sourceCardId === card.id
                ? conn.targetCardId
                : conn.sourceCardId;
            return (
              existingNodesById.get(targetId) || newlyPositioned.get(targetId)
            );
          })
          .filter((n) => n && n.x !== undefined && n.y !== undefined);

        if (positionedNeighbors.length > 0) {
          // Place at the average position of neighbors + small deterministic jitter
          const avgX =
            positionedNeighbors.reduce((sum, n) => sum + (n!.x ?? 0), 0) /
            positionedNeighbors.length;
          const avgY =
            positionedNeighbors.reduce((sum, n) => sum + (n!.y ?? 0), 0) /
            positionedNeighbors.length;
          // Use deterministic jitter based on card ID to ensure consistent initialization
          x = avgX + getDeterministicRandom(card.id, 1) * 40;
          y = avgY + getDeterministicRandom(card.id, 2) * 40;
        } else {
          // Fallback: Circle around center
          const angle = (index / cards.length) * 2 * Math.PI;
          const radius = 50;
          x = width / 2 + Math.cos(angle) * radius;
          y = height / 2 + Math.sin(angle) * radius;
        }
      }

      // Record position for subsequent nodes in this batch
      newlyPositioned.set(card.id, { x, y });

      return {
        ...card,
        radius: 24 + getConnections(card.id).length * 1.5,
        x,
        y,
        vx: existing?.vx,
        vy: existing?.vy,
        fx: existing?.fx,
        fy: existing?.fy,
      } as NodeDatum;
    });

    nodesRef.current = nodesData;

    const linksData: LinkDatum[] = connections.map((conn) => ({
      id: conn.id,
      source: conn.sourceCardId,
      target: conn.targetCardId,
      sourceId: conn.sourceCardId,
      targetId: conn.targetCardId,
      description: conn.description,
      direction: conn.direction,
    }));

    simulation.nodes(nodesData);
    const linkForce =
      simulation.force<d3.ForceLink<NodeDatum, LinkDatum>>("link");
    if (linkForce) linkForce.links(linksData);

    const hasExistingPositions = nodesData.some(
      (d) => d.x !== undefined && d.vx !== undefined,
    );

    const dataChanged =
      nodesData.length !== prevDataRef.current.nodeCount ||
      linksData.length !== prevDataRef.current.linkCount;

    // Set of connected node IDs for highlighting
    const connectedNodeIds = new Set<string>();
    if (hoveredNodeId) {
      connectedNodeIds.add(hoveredNodeId);
      linksData.forEach((l) => {
        const sourceId = typeof l.source === "string" ? l.source : l.source.id;
        const targetId = typeof l.target === "string" ? l.target : l.target.id;
        if (sourceId === hoveredNodeId) connectedNodeIds.add(targetId);
        if (targetId === hoveredNodeId) connectedNodeIds.add(sourceId);
      });
    }

    // If this is the initial load, pre-calculate the layout
    if (isInitialRender.current) {
      const initialTicks = 400;
      for (let i = 0; i < initialTicks; ++i) {
        simulation.tick();
      }
      isInitialRender.current = false;
    }

    // Restart the simulation
    if (dataChanged || !hasExistingPositions) {
      // If we just pre-calculated (initial load), we use a lower alpha (0.05)
      // so it settles gently. Otherwise, use standard alpha.
      simulation.alpha(hasExistingPositions ? 0.05 : 1).restart();

      prevDataRef.current = {
        nodeCount: nodesData.length,
        linkCount: linksData.length,
      };
    }

    // Render tier groups (background rectangles)
    if (showTierGroups) {
      let tierGroupContainer = g.select<SVGGElement>("g.tier-groups");
      if (tierGroupContainer.empty()) {
        tierGroupContainer = g.insert("g", "g.links").attr("class", "tier-groups");
      }

      // Group nodes by tier
      const nodesByTier = d3.group(nodesData, (d) => d.tierId);
      const tierOrder = ["tier-strategic", "tier-portfolio", "tier-team"];
      
      const tierGroupsData = tierOrder.map((tierId, index) => {
        const tierNodes = nodesByTier.get(tierId) || [];
        const tierName = tierId.replace("tier-", "").toUpperCase() as GovernanceTier;
        const color = TIER_COLORS[tierName]?.primary || "#94a3b8";
        
        return {
          tierId,
          name: tierName,
          color,
          nodes: tierNodes,
          index,
        };
      });

      const tierGroups = tierGroupContainer
        .selectAll<SVGGElement, typeof tierGroupsData[0]>("g.tier-group")
        .data(tierGroupsData, (d) => d.tierId);

      tierGroups.exit().remove();

      const tierGroupsEnter = tierGroups
        .enter()
        .append("g")
        .attr("class", "tier-group");

      // Add background rectangle
      tierGroupsEnter
        .append("rect")
        .attr("class", "tier-bg")
        .attr("rx", 16)
        .attr("ry", 16);

      // Add tier label
      tierGroupsEnter
        .append("text")
        .attr("class", "tier-label")
        .attr("text-anchor", "middle")
        .attr("font-size", "11px")
        .attr("font-weight", "900")
        .attr("fill", (d) => d.color)
        .style("text-transform", "uppercase")
        .style("letter-spacing", "0.15em")
        .style("pointer-events", "none")
        .style("user-select", "none");

      const tierGroupsMerged = tierGroupsEnter.merge(tierGroups);

      // Store bounding boxes for overlap detection
      const tierBounds = new Map<string, { minY: number; maxY: number; minX: number; maxX: number }>();

      // Update positions on tick
      simulation.on("tick.tierGroups", () => {
        // First pass: calculate all bounding boxes
        tierGroupsMerged.each(function (d) {
          if (d.nodes.length === 0) {
            tierBounds.set(d.tierId, { minY: 0, maxY: 0, minX: 0, maxX: 0 });
            return;
          }

          const padding = 60;
          const minX = d3.min(d.nodes, (n) => n.x!)! - padding;
          const maxX = d3.max(d.nodes, (n) => n.x!)! + padding;
          const minY = d3.min(d.nodes, (n) => n.y!)! - padding;
          const maxY = d3.max(d.nodes, (n) => n.y!)! + padding;

          tierBounds.set(d.tierId, { minY, maxY, minX, maxX });
        });

        // Second pass: resolve overlaps by pushing nodes
        const tierOrder = ["tier-strategic", "tier-portfolio", "tier-team"];
        const minGap = 20; // Minimum gap between tier boxes

        for (let i = 0; i < tierOrder.length - 1; i++) {
          const currentTier = tierOrder[i];
          const nextTier = tierOrder[i + 1];
          
          const currentBounds = tierBounds.get(currentTier);
          const nextBounds = tierBounds.get(nextTier);
          
          if (!currentBounds || !nextBounds) continue;
          if (currentBounds.maxY === 0 || nextBounds.maxY === 0) continue;

          const overlap = currentBounds.maxY - nextBounds.minY + minGap;
          
          if (overlap > 0) {
            // Find nodes in both tiers and push them apart
            const currentNodes = nodesData.filter((n) => n.tierId === currentTier);
            const nextNodes = nodesData.filter((n) => n.tierId === nextTier);
            
            // Push current tier nodes up and next tier nodes down
            const pushAmount = overlap / 2;
            currentNodes.forEach((n) => {
              if (!n.fx && n.y !== undefined) {
                n.y -= pushAmount * 0.1; // Gentle push
                n.vy = (n.vy || 0) - pushAmount * 0.01;
              }
            });
            nextNodes.forEach((n) => {
              if (!n.fx && n.y !== undefined) {
                n.y += pushAmount * 0.1; // Gentle push
                n.vy = (n.vy || 0) + pushAmount * 0.01;
              }
            });
          }
        }

        // Third pass: render the bounding boxes
        tierGroupsMerged.each(function (d) {
          const group = d3.select(this);
          const rect = group.select("rect.tier-bg");
          const label = group.select("text.tier-label");

          if (d.nodes.length === 0) {
            rect.style("display", "none");
            label.style("display", "none");
            return;
          }

          const bounds = tierBounds.get(d.tierId);
          if (!bounds) return;

          const width = bounds.maxX - bounds.minX;
          const height = bounds.maxY - bounds.minY;

          rect
            .style("display", "block")
            .attr("x", bounds.minX)
            .attr("y", bounds.minY)
            .attr("width", width)
            .attr("height", height)
            .attr("fill", isDarkMode ? `${d.color}15` : `${d.color}10`)
            .attr("stroke", d.color)
            .attr("stroke-width", 2)
            .attr("stroke-opacity", 0.4)
            .attr("stroke-dasharray", "8,4");

          label
            .style("display", "block")
            .text(d.name)
            .attr("x", bounds.minX + width / 2)
            .attr("y", bounds.minY + 24)
            .attr("fill", d.color);
        });
      });
    } else {
      // Remove tier groups if disabled
      g.select("g.tier-groups").remove();
    }

    let linkGroup = g.select<SVGGElement>("g.links");
    if (linkGroup.empty()) linkGroup = g.append("g").attr("class", "links");

    const link = linkGroup
      .selectAll<SVGLineElement, LinkDatum>("line")
      .data(
        linksData,
        (d) =>
          `${(d.source as NodeDatum).id || d.source}-${(d.target as NodeDatum).id || d.target}`,
      );

    link.exit().remove();
    const linkEnter = link
      .enter()
      .append("line")
      .attr("stroke", themeColors.linkStroke)
      .attr("stroke-opacity", themeColors.linkOpacity + 0.2) // Increased base opacity
      .attr("stroke-width", 2) // Bolder default lines
      .style("transition", "stroke-opacity 0.3s ease, stroke-width 0.3s ease");

    const linkMerged = linkEnter
      .merge(link)
      .attr("stroke", themeColors.linkStroke)
      .attr("stroke-opacity", (d) => {
        if (!hoveredNodeId) return themeColors.linkOpacity + 0.2;
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        const isConnected =
          sourceId === hoveredNodeId || targetId === hoveredNodeId;
        return isConnected ? 0.9 : 0.25;
      })
      .attr("stroke-width", (d) => {
        if (!hoveredNodeId) return 2;
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        const isConnected =
          sourceId === hoveredNodeId || targetId === hoveredNodeId;
        return isConnected ? 4 : 2; // Stronger highlight
      })
      .attr("marker-end", (d) => {
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        const isConnected =
          sourceId === hoveredNodeId || targetId === hoveredNodeId;
        const highlight = hoveredNodeId && isConnected;

        if (
          d.direction === "SOURCE_TO_TARGET" ||
          d.direction === "BIDIRECTIONAL"
        ) {
          return highlight
            ? "url(#arrowhead-highlight)"
            : isDarkMode
              ? "url(#arrowhead-dark)"
              : "url(#arrowhead-light)";
        }
        return null;
      })
      .attr("marker-start", (d) => {
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        const isConnected =
          sourceId === hoveredNodeId || targetId === hoveredNodeId;
        const highlight = hoveredNodeId && isConnected;

        if (
          d.direction === "TARGET_TO_SOURCE" ||
          d.direction === "BIDIRECTIONAL"
        ) {
          // Special marker for start to ensure orientation points outwards
          return highlight
            ? "url(#arrowhead-highlight-start)"
            : isDarkMode
              ? "url(#arrowhead-dark-start)"
              : "url(#arrowhead-light-start)";
        }
        return null;
      });

    let labelGroup = g.select<SVGGElement>("g.link-labels");
    if (labelGroup.empty())
      labelGroup = g.append("g").attr("class", "link-labels");

    const label = labelGroup.selectAll<SVGTextElement, LinkDatum>("text").data(
      linksData.filter((d) => d.description),
      (d) => `${d.sourceId}-${d.targetId}`,
    );

    label.exit().remove();
    const labelEnter = label
      .enter()
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", -5)
      .attr("font-size", "7px")
      .attr("font-weight", "600")
      .style("pointer-events", "none")
      .style("user-select", "none")
      .style("text-transform", "uppercase")
      .style("letter-spacing", "0.05em")
      .attr("fill", themeColors.labelFill)
      .attr("stroke", themeColors.background) // Halo effect
      .attr("stroke-width", 2)
      .attr("paint-order", "stroke")
      .style("transition", "opacity 0.3s ease, fill 0.3s ease");

    const labelMerged = labelEnter
      .merge(label)
      .text((d) => d.description || "")
      .attr("fill", (d) => {
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        const isConnected =
          sourceId === hoveredNodeId || targetId === hoveredNodeId;
        return hoveredNodeId && isConnected ? "#3b82f6" : themeColors.labelFill;
      })
      .attr("stroke", themeColors.background)
      .style("opacity", (d) => {
        if (!hoveredNodeId) return 0.6;
        const sourceId = typeof d.source === "string" ? d.source : d.source.id;
        const targetId = typeof d.target === "string" ? d.target : d.target.id;
        return sourceId === hoveredNodeId || targetId === hoveredNodeId
          ? 1
          : 0.1;
      });

    let nodeGroup = g.select<SVGGElement>("g.nodes");
    if (nodeGroup.empty()) nodeGroup = g.append("g").attr("class", "nodes");

    const node = nodeGroup
      .selectAll<SVGGElement, NodeDatum>("g.node")
      .data(nodesData, (d) => d.id)
      .on("mousedown", function (event, d) {
        if (!connectionModeRef.current) return;
        event.stopPropagation();
        event.preventDefault();

        const svgRect = svgRef.current?.getBoundingClientRect();
        if (!svgRect) return;

        const transform = d3.zoomTransform(svgRef.current!);
        const mouseX =
          (event.clientX - svgRect.left - transform.x) / transform.k;
        const mouseY =
          (event.clientY - svgRect.top - transform.y) / transform.k;

        setConnectionDrag({
          isDragging: true,
          sourceNodeId: d.id,
          sourceX: d.x ?? 0,
          sourceY: d.y ?? 0,
          currentX: mouseX,
          currentY: mouseY,
          targetNodeId: null,
        });
      });

    node.exit().remove();
    const nodeEnter = node
      .enter()
      .append("g")
      .attr("class", "node")
      .style("cursor", "pointer")
      .style("transition", "opacity 0.3s ease")
      .on("click", (event, d) => {
        event.stopPropagation();
        // Don't trigger click if in connection mode
        if (connectionModeRef.current) return;
        const clickedCard = cardsMap.get(d.id);
        if (clickedCard && onNodeClick) onNodeClick(clickedCard);
      })
      .on("mouseover", (event, d) => {
        if (isDraggingRef.current) return; // Prevent hover changes while dragging
        const card = cardsMap.get(d.id);
        if (card) {
          setTooltip({
            card,
            x: event.clientX,
            y: event.clientY,
          });
          setHoveredNodeId(d.id);
        }
      })
      .on("mousemove", (event) => {
        if (isDraggingRef.current) return; // Prevent tooltip movement while dragging
        setTooltip((prev) =>
          prev ? { ...prev, x: event.clientX, y: event.clientY } : null,
        );
      })
      .on("mouseout", () => {
        setTooltip(null);
        if (!isDraggingRef.current) {
          setHoveredNodeId(null);
        }
      })
      .call(
        d3
          .drag<SVGGElement, NodeDatum>()
          .filter(() => !connectionModeRef.current) // Only allow drag when NOT in connection mode
          .on("start", (event, d) => {
            isDraggingRef.current = true;
            setHoveredNodeId(d.id); // Lock highlight to dragged node
            if (!event.active) simulation.alphaTarget(0.01).restart();
            d.fx = d.x;
            d.fy = d.y;
            setTooltip(null); // Hide tooltip while dragging
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            isDraggingRef.current = false;
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
            setHoveredNodeId(null);
          }),
      )
      .on("mousedown", function (event, d) {
        if (!connectionModeRef.current) return;
        event.stopPropagation();
        event.preventDefault();

        const svgRect = svgRef.current?.getBoundingClientRect();
        if (!svgRect) return;

        const transform = d3.zoomTransform(svgRef.current!);
        const mouseX =
          (event.clientX - svgRect.left - transform.x) / transform.k;
        const mouseY =
          (event.clientY - svgRect.top - transform.y) / transform.k;

        setConnectionDrag({
          isDragging: true,
          sourceNodeId: d.id,
          sourceX: d.x ?? 0,
          sourceY: d.y ?? 0,
          currentX: mouseX,
          currentY: mouseY,
          targetNodeId: null,
        });
      });

    nodeEnter
      .append("circle")
      .attr("stroke", themeColors.nodeStroke)
      .attr("stroke-width", 2.5)
      .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))")
      .style(
        "transition",
        "stroke 0.3s ease, stroke-width 0.3s ease, fill 0.3s ease",
      );

    // Add icon inside node
    nodeEnter
      .append("text")
      .attr("class", "material-icons")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("fill", "#fff")
      .style("pointer-events", "none")
      .style("user-select", "none");

    // Add label below node
    nodeEnter
      .append("text")
      .attr("class", "label")
      .attr("text-anchor", "middle")
      .attr("font-size", "9px")
      .attr("font-weight", "800")
      .attr("fill", themeColors.labelFill)
      .style("pointer-events", "none")
      .style("user-select", "none")
      .style("letter-spacing", "0.05em")
      .style("text-transform", "uppercase")
      .style("transition", "fill 0.3s ease, font-weight 0.3s ease");

    const nodeMerged = nodeEnter
      .merge(node)
      .style("opacity", (d) => {
        if (connectionModeRef.current && !connectionDrag.isDragging) {
          // In connection mode (but not dragging), highlight all nodes
          return 1;
        }
        if (!hoveredNodeId && !connectionDrag.isDragging) return 1;
        if (connectionDrag.isDragging) {
          // During connection drag, highlight potential targets
          if (d.id === connectionDrag.sourceNodeId) return 1;
          if (d.id === connectionDrag.targetNodeId) return 0.8;
          return 0.4;
        }
        return connectedNodeIds.has(d.id) ? 1 : 0.4; // Softened from 0.15
      })
      .style("cursor", connectionModeRef.current ? "crosshair" : "pointer")
      .on("mouseenter", function (_event, d) {
        const currentDrag = connectionDragRef.current;
        if (currentDrag.isDragging && d.id !== currentDrag.sourceNodeId) {
          setConnectionDrag((prev) => ({ ...prev, targetNodeId: d.id }));
        }
      })
      .on("mouseleave", function () {
        if (connectionDragRef.current.isDragging) {
          setConnectionDrag((prev) => ({ ...prev, targetNodeId: null }));
        }
      });

    nodeMerged
      .select("circle")
      .attr("r", (d) => d.radius)
      .attr("fill", (d) => {
        if (colorMode === "tier") {
          const tierName = d.tierId
            .replace("tier-", "")
            .toUpperCase() as GovernanceTier;
          return TIER_COLORS[tierName]?.primary || "#94a3b8";
        }
        return CATEGORY_COLORS[d.category]?.primary || "#94a3b8";
      })
      .attr("stroke", (d) => {
        if (hoveredNodeId === d.id) return isDarkMode ? "#fff" : "#000";
        return themeColors.nodeStroke;
      })
      .attr("stroke-width", (d) => (hoveredNodeId === d.id ? 4 : 2.5));

    nodeMerged
      .select(".material-icons")
      .text((d) => TYPE_ICONS[d.type])
      .attr("font-size", (d) => `${d.radius * 0.8}px`);

    nodeMerged
      .select(".label")
      .text((d) => d.title)
      .attr("dy", (d) => d.radius + 14)
      .attr("fill", themeColors.labelFill)
      .style("font-weight", (d) => (hoveredNodeId === d.id ? "900" : "800"));

    simulation.on("tick", () => {
      linkMerged
        .attr("x1", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          const dx = t.x! - s.x!;
          const dy = t.y! - s.y!;
          const l = Math.sqrt(dx * dx + dy * dy);
          if (l === 0) return s.x!;
          return s.x! + (dx / l) * s.radius;
        })
        .attr("y1", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          const dx = t.x! - s.x!;
          const dy = t.y! - s.y!;
          const l = Math.sqrt(dx * dx + dy * dy);
          if (l === 0) return s.y!;
          return s.y! + (dy / l) * s.radius;
        })
        .attr("x2", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          const dx = t.x! - s.x!;
          const dy = t.y! - s.y!;
          const l = Math.sqrt(dx * dx + dy * dy);
          if (l === 0) return t.x!;
          return t.x! - (dx / l) * t.radius;
        })
        .attr("y2", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          const dx = t.x! - s.x!;
          const dy = t.y! - s.y!;
          const l = Math.sqrt(dx * dx + dy * dy);
          if (l === 0) return t.y!;
          return t.y! - (dy / l) * t.radius;
        });

      labelMerged
        .attr("x", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          return (s.x! + t.x!) / 2;
        })
        .attr("y", (d) => {
          const s = d.source as NodeDatum;
          const t = d.target as NodeDatum;
          return (s.y! + t.y!) / 2;
        });

      nodeMerged.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });
  }, [
    cards,
    connections,
    width,
    height,
    cardsMap,
    onNodeClick,
    isDarkMode,
    getConnections,
    addConnection,
    themeColors,
    colorMode,
    hoveredNodeId,
    connectionMode,
    connectionDrag.isDragging,
    connectionDrag.sourceNodeId,
    connectionDrag.targetNodeId,
    showTierGroups,
  ]);

  // Handle connection drag mouse move and up (when not using d3.drag)
  useEffect(() => {
    if (!connectionDrag.isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;

      const transform = d3.zoomTransform(svgRef.current!);
      const mouseX = (e.clientX - svgRect.left - transform.x) / transform.k;
      const mouseY = (e.clientY - svgRect.top - transform.y) / transform.k;

      setConnectionDrag((prev) => ({
        ...prev,
        currentX: mouseX,
        currentY: mouseY,
      }));
    };

    const handleMouseUp = () => {
      // Capture connection details from ref (not state) to get latest values
      const currentDrag = connectionDragRef.current;
      const sourceId = currentDrag.sourceNodeId;
      const targetId = currentDrag.targetNodeId;

      // Reset drag state
      setConnectionDrag({
        isDragging: false,
        sourceNodeId: null,
        sourceX: 0,
        sourceY: 0,
        currentX: 0,
        currentY: 0,
        targetNodeId: null,
      });

      // Create connection after state reset (outside of setState updater)
      if (sourceId && targetId && sourceId !== targetId) {
        addConnection(sourceId, targetId, "SOURCE_TO_TARGET");
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [connectionDrag.isDragging, addConnection]);

  // Helper to render metadata based on card type
  const renderMetadata = (card: Card) => {
    const items = [];
    const meta = card.metadata;

    if (meta.teamType) {
      items.push({
        label: "Team Type",
        value: TEAM_TYPE_LABELS[meta.teamType],
      });
    }
    if (meta.members && meta.members.length > 0) {
      items.push({ label: "Members", value: meta.members.join(", ") });
    }
    if (meta.frequency) {
      items.push({
        label: "Frequency",
        value: FREQUENCY_LABELS[meta.frequency],
      });
    }
    if (meta.attendees && meta.attendees.length > 0) {
      items.push({ label: "Attendees", value: meta.attendees.join(", ") });
    }
    if (meta.demandType) {
      items.push({
        label: "Demand Type",
        value: DEMAND_TYPE_LABELS[meta.demandType],
      });
    }

    if (items.length === 0) return null;

    return (
      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/50 space-y-1">
        {items.map((item, idx) => (
          <div key={idx} className="flex flex-col">
            <span className="text-[8px] font-black uppercase tracking-tighter text-slate-400 dark:text-slate-500">
              {item.label}
            </span>
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 leading-tight">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="dark-transition"
        style={{
          width: "100%",
          height: "100%",
          background: themeColors.background,
          borderRadius: "12px",
          outline: "none",
          boxSizing: "border-box",
          border: connectionMode ? "3px solid #3b82f6" : "none",
        }}
      />

      {/* Connection Mode Banner */}
      {connectionMode && (
        <div className="absolute top-0 left-0 right-0 z-40 pointer-events-none">
          <div className="mx-auto mt-2 w-fit bg-blue-500 text-white px-4 py-2 rounded-full shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2">
              <span className="material-icons text-lg">add_link</span>
              <span className="text-sm font-bold uppercase tracking-wide">
                Connection Mode Active
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Temporary Connection Line Overlay */}
      {connectionDrag.isDragging && (
        <svg
          className="absolute inset-0 pointer-events-none z-50"
          style={{ width: "100%", height: "100%" }}
        >
          <line
            x1={connectionDrag.sourceX}
            y1={connectionDrag.sourceY}
            x2={connectionDrag.currentX}
            y2={connectionDrag.currentY}
            stroke="#3b82f6"
            strokeWidth="2"
            strokeDasharray="5,5"
            className="drop-shadow-md"
          />
          <circle
            cx={connectionDrag.sourceX}
            cy={connectionDrag.sourceY}
            r="6"
            fill="#3b82f6"
            className="drop-shadow-md"
          />
        </svg>
      )}

      {/* Tooltip Overlay */}
      {tooltip && (
        <div
          className="fixed z-[2000] pointer-events-none transition-transform duration-75 ease-out"
          style={{
            left: tooltip.x + 15,
            top: tooltip.y + 15,
          }}
        >
          <div className="min-w-[180px] max-w-[240px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="flex items-center gap-2 mb-1">
              <div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    CATEGORY_COLORS[tooltip.card.category]?.primary,
                }}
              />
              <span className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500">
                {CATEGORY_LABELS[tooltip.card.category]}
              </span>
            </div>

            <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white leading-tight">
              {tooltip.card.title}
            </h4>

            {tooltip.card.description && (
              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 italic leading-snug line-clamp-2">
                {tooltip.card.description}
              </p>
            )}

            {renderMetadata(tooltip.card)}
          </div>
        </div>
      )}

      {/* Legend Overlay */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg pointer-events-none">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
            {colorMode === "category" ? "Categories" : "Governance Tiers"}
          </div>
          <div className="space-y-2">
            {colorMode === "category"
              ? Object.entries(CATEGORY_COLORS).map(([category, colors]) => (
                  <div key={category} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: colors.primary }}
                    />
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {category.replace(/_/g, " ").toLowerCase()}
                    </span>
                  </div>
                ))
              : Object.entries(TIER_COLORS).map(([tier, colors]) => (
                  <div key={tier} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rotate-45"
                      style={{ backgroundColor: colors.primary }}
                    />
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                      {tier}
                    </span>
                  </div>
                ))}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
            Object Types
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">
                groups
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                Teams / Units
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">
                lightbulb
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                Sources of Demand
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">
                event
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                Rituals / Meetings
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">
                assignment
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                Work Item Types
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">
                dashboard
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                Delivery Boards
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
        {/* Color Mode Toggle */}
        <div className="flex flex-col gap-1 mb-1 pb-1 border-b border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setColorMode("category")}
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              colorMode === "category"
                ? "bg-primary text-white shadow-sm"
                : "bg-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            }`}
            title="Color by Category"
          >
            <span className="material-icons text-lg">category</span>
          </button>
          <button
            onClick={() => setColorMode("tier")}
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              colorMode === "tier"
                ? "bg-primary text-white shadow-sm"
                : "bg-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            }`}
            title="Color by Tier"
          >
            <span className="material-icons text-lg">layers</span>
          </button>
        </div>

        {/* Connection Mode Toggle */}
        <div className="flex flex-col gap-1 mb-1 pb-1 border-b border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setConnectionMode(!connectionMode)}
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              connectionMode
                ? "bg-blue-500 text-white shadow-sm"
                : "bg-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            }`}
            title={
              connectionMode ? "Exit Connection Mode" : "Enable Connection Mode"
            }
          >
            <span className="material-icons text-lg">add_link</span>
          </button>
        </div>

        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!)
                .transition()
                .duration(300)
                .call(zoomBehaviorRef.current.scaleBy, 1.4);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 font-bold text-slate-600 dark:text-slate-200 transition-colors"
          title="Zoom In"
        >
          <span className="material-icons text-lg">add</span>
        </button>
        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!)
                .transition()
                .duration(300)
                .call(zoomBehaviorRef.current.scaleBy, 0.6);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 font-bold text-slate-600 dark:text-slate-200 transition-colors"
          title="Zoom Out"
        >
          <span className="material-icons text-lg">remove</span>
        </button>
        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!)
                .transition()
                .duration(300)
                .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 transition-colors"
          title="Reset View"
        >
          <span className="material-icons text-lg">restart_alt</span>
        </button>
      </div>
    </div>
  );
}

export default NetworkView;
