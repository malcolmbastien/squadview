import { useCallback, useEffect, useRef, useMemo, useState } from "react";
import * as d3 from "d3";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { useNetworkStore } from "@/stores/networkStore";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  TEAM_TYPE_LABELS,
  FREQUENCY_LABELS,
  DEMAND_TYPE_LABELS,
} from "@/constants";
import { CardType, Category, ConnectionDirection } from "@/types";
import type { Card, Group } from "@/types";

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  category: Category;
  groupId: string;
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

type ColorMode = "category" | "group";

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
  const isDraggingRef = useRef(false);
  const draggedNodeRef = useRef<NodeDatum | null>(null);
  const prevDataRef = useRef({ nodeCount: 0, linkCount: 0 });
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<
    SVGSVGElement,
    unknown
  > | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("category");
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const isUnmountingRef = useRef(false);
  const hasFittedViewRef = useRef(false);
  useEffect(() => {
    return () => {
      isUnmountingRef.current = true;
    };
  }, []);

  // Fit view to show all nodes
  const fitView = useCallback(() => {
    if (
      !svgRef.current ||
      !zoomBehaviorRef.current ||
      nodesRef.current.length === 0
    )
      return;

    const svg = d3.select(svgRef.current);
    const nodes = nodesRef.current;

    // Calculate bounds of all nodes
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    nodes.forEach((d) => {
      if (d.x !== undefined && d.y !== undefined) {
        minX = Math.min(minX, d.x - d.radius);
        minY = Math.min(minY, d.y - d.radius);
        maxX = Math.max(maxX, d.x + d.radius);
        maxY = Math.max(maxY, d.y + d.radius);
      }
    });

    if (minX === Infinity) return; // No valid positions yet

    // Add padding (generous padding for breathing room)
    const padding = 120;
    minX -= padding;
    minY -= padding;
    maxX += padding;
    maxY += padding;

    // Calculate scale and translation
    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;
    const scale = Math.min(width / graphWidth, height / graphHeight, 1); // Don't zoom in beyond 100%
    const translateX = (width - graphWidth * scale) / 2 - minX * scale;
    const translateY = (height - graphHeight * scale) / 2 - minY * scale;

    // Apply transform
    const transform = d3.zoomIdentity
      .translate(translateX, translateY)
      .scale(scale);
    svg
      .transition()
      .duration(500)
      .call(zoomBehaviorRef.current.transform, transform);
  }, [width, height]);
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
  const isDarkModeRef = useRef(isDarkMode);
  useEffect(() => {
    isDarkModeRef.current = isDarkMode;
  }, [isDarkMode]);

  const setNodePosition = useNetworkStore((state) => state.setNodePosition);
  const setNodePositions = useNetworkStore((state) => state.setNodePositions);

  // Safety net: cleanup drag state if it gets stuck (drag breaks)
  useEffect(() => {
    const handlePointerUp = () => {
      // If we're still marked as dragging but pointer is up, clean up
      if (isDraggingRef.current && draggedNodeRef.current) {
        const node = draggedNodeRef.current;
        const sim = simulationRef.current;
        isDraggingRef.current = false;
        draggedNodeRef.current = null;
        if (sim) sim.alphaTarget(0);
        node.fx = undefined;
        node.fy = undefined;
        setHoveredNodeId(null);
        if (node.x !== undefined && node.y !== undefined) {
          setNodePosition(node.id, { x: node.x, y: node.y });
        }
      }
    };

    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);

    return () => {
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [setNodePosition]);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(
    () => Array.from(connectionsMap.values()),
    [connectionsMap],
  );

  const connectedNodeIds = useMemo(() => {
    if (!hoveredNodeId) return new Set<string>();
    const set = new Set<string>([hoveredNodeId]);
    connections.forEach((conn) => {
      if (conn.sourceCardId === hoveredNodeId) set.add(conn.targetCardId);
      if (conn.targetCardId === hoveredNodeId) set.add(conn.sourceCardId);
    });
    return set;
  }, [hoveredNodeId, connections]);

  // Fit view on initial load (positions are pre-calculated so we can fit immediately)
  useEffect(() => {
    if (!cards.length || hasFittedViewRef.current) return;

    // Try to fit view with retry logic - waits for zoom to be ready
    const attemptFit = () => {
      if (isUnmountingRef.current) return;

      // Check if zoom behavior is initialized and nodes have positions
      if (zoomBehaviorRef.current && nodesRef.current.length > 0) {
        // Positions are pre-calculated, so we can fit immediately
        fitView();
        hasFittedViewRef.current = true;
        return;
      }

      // Retry after a short delay if not ready yet
      setTimeout(attemptFit, 100);
    };

    // Start immediately since positions are pre-calculated
    const timer = setTimeout(attemptFit, 100);

    return () => clearTimeout(timer);
  }, [cards.length, fitView]);

  // Save all positions on unmount to persist state when switching views
  useEffect(() => {
    return () => {
      if (!isUnmountingRef.current) return;
      const positions: Record<string, { x: number; y: number }> = {};
      nodesRef.current.forEach((node) => {
        if (node.x !== undefined && node.y !== undefined) {
          positions[node.id] = { x: node.x, y: node.y };
        }
      });
      if (Object.keys(positions).length > 0) {
        setNodePositions(positions);
      }
    };
  }, [setNodePositions]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    // Initialize simulation if not already done
    if (!simulationRef.current) {
      simulationRef.current = d3
        .forceSimulation<NodeDatum, LinkDatum>()
        .force(
          "link",
          d3
            .forceLink<NodeDatum, LinkDatum>()
            .id((d) => d.id)
            .distance(220),
        )
        .force("charge", d3.forceManyBody().strength(-3500))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force(
          "collision",
          d3
            .forceCollide()
            .radius((d) => (d as NodeDatum).radius + 80)
            .iterations(3),
        )
        .force(
          "tierY",
          d3
            .forceY<NodeDatum>((d) => {
              if (!showTierGroups) return height / 2;

              // Get groups hierarchy to find root group index and sibling order
              const groupsMap = useGroupStore.getState().groups;
              const allGroups = Array.from(groupsMap.values());
              const rootGroups = allGroups
                .filter((g) => !g.parentId)
                .sort((a, b) => a.order - b.order);

              // Find the root ancestor and vertical order offset
              let currentId: string | undefined = d.groupId;
              let rootGroupId = currentId;
              let hierarchyOffset = 0;
              const visited = new Set<string>();

              while (currentId && !visited.has(currentId)) {
                visited.add(currentId);
                const group = groupsMap.get(currentId);
                if (!group) break;

                // Accumulate order to influence vertical stacking within the hierarchy
                hierarchyOffset += group.order * 50;
                if (!group.parentId) {
                  rootGroupId = currentId;
                  break;
                }
                currentId = group.parentId;
              }

              const groupIndex = rootGroups.findIndex(
                (g) => g.id === rootGroupId,
              );
              if (groupIndex === -1) return height / 2;

              // Space root groups vertically
              const gapSize = 100;
              const availableHeight = height - gapSize * 2;
              const bandHeight =
                availableHeight / Math.max(1, rootGroups.length);

              const rootY = gapSize + bandHeight * groupIndex + bandHeight / 2;

              // Add offset for sub-groups to prevent them from all pulling to the same root center
              return rootY + hierarchyOffset;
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
        .alphaDecay(0.04)
        .velocityDecay(0.6);

      // Initialize zoom
      const zoom = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on("zoom", (event) => {
          d3.select(containerRef.current).attr("transform", event.transform);
        });

      d3.select(svgRef.current).call(zoom);
      zoomBehaviorRef.current = zoom;
    }

    const g = d3.select(containerRef.current);
    const simulation = simulationRef.current;

    // Update center force with current dimensions
    simulation.force("center", d3.forceCenter(width / 2, height / 2));

    const existingNodesById = new Map(nodesRef.current.map((d) => [d.id, d]));
    const newlyPositioned = new Map<string, { x: number; y: number }>();
    const currentStoredPositions = useNetworkStore.getState().nodePositions;

    // Reuse existing objects if possible to keep simulation and drag state stable
    const nodesData: NodeDatum[] = cards.map((card, index) => {
      const existing = existingNodesById.get(card.id);
      const stored = currentStoredPositions[card.id];

      if (existing) {
        // Update data properties but keep simulation properties (x, y, vx, vy, fx, fy)
        Object.assign(existing, card);
        existing.radius = 24 + getConnections(card.id).length * 1.5;
        return existing;
      }

      // New node: determine position
      let x = stored?.x;
      let y = stored?.y;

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

    // Pre-calculate positions: run simulation synchronously to settle nodes before first render
    const hasNewNodes = nodesData.some((d) => !existingNodesById.has(d.id));
    if (hasNewNodes && nodesData.length > 0) {
      // Create a temporary simulation to pre-calculate positions
      const tempSimulation = d3
        .forceSimulation<NodeDatum, LinkDatum>(nodesData)
        .force(
          "link",
          d3
            .forceLink<NodeDatum, LinkDatum>(linksData)
            .id((d) => d.id)
            .distance(220),
        )
        .force("charge", d3.forceManyBody().strength(-3500))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force(
          "collision",
          d3
            .forceCollide()
            .radius((d) => (d as NodeDatum).radius + 80)
            .iterations(3),
        )
        .force(
          "tierY",
          d3
            .forceY<NodeDatum>((d) => {
              if (!showTierGroups) return height / 2;
              const groupsMap = useGroupStore.getState().groups;
              const allGroups = Array.from(groupsMap.values());
              const rootGroups = allGroups
                .filter((g) => !g.parentId)
                .sort((a, b) => a.order - b.order);
              let currentId: string | undefined = d.groupId;
              let rootGroupId = currentId;
              let hierarchyOffset = 0;
              const visited = new Set<string>();
              while (currentId && !visited.has(currentId)) {
                visited.add(currentId);
                const group = groupsMap.get(currentId);
                if (!group) break;
                hierarchyOffset += group.order * 50;
                if (!group.parentId) {
                  rootGroupId = currentId;
                  break;
                }
                currentId = group.parentId;
              }
              const groupIndex = rootGroups.findIndex(
                (g) => g.id === rootGroupId,
              );
              if (groupIndex === -1) return height / 2;
              const gapSize = 100;
              const availableHeight = height - gapSize * 2;
              const bandHeight =
                availableHeight / Math.max(1, rootGroups.length);
              const rootY = gapSize + bandHeight * groupIndex + bandHeight / 2;
              return rootY + hierarchyOffset;
            })
            .strength(showTierGroups ? 0.5 : 0),
        )
        .force(
          "tierX",
          d3
            .forceX<NodeDatum>(() => {
              if (!showTierGroups) return width / 2;
              return width / 2;
            })
            .strength(showTierGroups ? 0.05 : 0),
        )
        .alphaDecay(0.04)
        .velocityDecay(0.6)
        .stop();

      // Run the simulation for 300 iterations to settle positions
      for (let i = 0; i < 300; i++) {
        tempSimulation.tick();
      }

      // Copy the calculated positions back to our nodes and lock them
      nodesData.forEach((node) => {
        const tempNode = tempSimulation.nodes().find((n) => n.id === node.id);
        if (tempNode && tempNode.x !== undefined && tempNode.y !== undefined) {
          node.x = tempNode.x;
          node.y = tempNode.y;
          node.fx = tempNode.x; // Lock position
          node.fy = tempNode.y; // Lock position
          node.vx = 0;
          node.vy = 0;
        }
      });
    }

    simulation.nodes(nodesData);
    const linkForce =
      simulation.force<d3.ForceLink<NodeDatum, LinkDatum>>("link");
    if (linkForce) linkForce.links(linksData);

    const isNewBatch = nodesData.some((d) => !existingNodesById.has(d.id));

    const dataChanged =
      nodesData.length !== prevDataRef.current.nodeCount ||
      linksData.length !== prevDataRef.current.linkCount;

    // Restart simulation with appropriate energy
    if (isNewBatch || dataChanged) {
      if (hasNewNodes && nodesData.length > 0) {
        // Positions were pre-calculated and locked with fx/fy
        // Start simulation but positions won't change until we unlock
        simulation.alpha(0.1).restart();
      } else {
        // No pre-calculation needed, start with normal energy
        simulation.alpha(1).restart();
      }
    } else {
      // Moderate nudge if they already have positions
      simulation.alpha(0.5).restart();
    }

    prevDataRef.current = {
      nodeCount: nodesData.length,
      linkCount: linksData.length,
    };

    // Unlock nodes after initial render (so they can be affected by forces)
    if (hasNewNodes && nodesData.length > 0) {
      setTimeout(() => {
        nodesData.forEach((node) => {
          node.fx = undefined;
          node.fy = undefined;
        });
      }, 100);
    }

    // Render tier groups (background rectangles)
    if (showTierGroups) {
      let tierGroupContainer = g.select<SVGGElement>("g.tier-groups");
      if (tierGroupContainer.empty()) {
        tierGroupContainer = g
          .insert("g", "g.links")
          .attr("class", "tier-groups");
      }

      // Group nodes by tier
      // 1. Group nodes by their group ID
      const nodesByGroup = d3.group(nodesData, (d) => d.groupId);

      // 2. Get all groups from the store and build a hierarchy
      const groupsMap = useGroupStore.getState().groups;
      const allGroups = Array.from(groupsMap.values());

      interface GroupNode {
        id: string;
        group: Group;
        children: GroupNode[];
        level: number;
      }

      const buildTree = (
        parentId: string | undefined,
        level: number,
      ): GroupNode[] => {
        return allGroups
          .filter((g) => g.parentId === parentId)
          .sort((a, b) => a.order - b.order)
          .map((g) => ({
            id: g.id,
            group: g,
            children: buildTree(g.id, level + 1),
            level,
          }));
      };

      const groupTree = buildTree(undefined, 0);

      // Flatten tree for D3 data binding (parents first, then children)
      const flattenTree = (
        nodes: GroupNode[],
      ): Array<{
        groupId: string;
        name: string;
        color: string;
        nodes: NodeDatum[];
        level: number;
        parentId: string | undefined;
        childrenIds: string[];
        allDescendantGroupIds: string[];
        order: number;
      }> => {
        return nodes.reduce(
          (acc, node) => {
            const flattenedChildren = flattenTree(node.children);
            const allDescendantGroupIds = [
              ...flattenedChildren.map((c) => c.groupId),
            ];

            acc.push({
              groupId: node.id,
              name: node.group.name,
              color: node.group.color,
              nodes: nodesByGroup.get(node.id) || [],
              level: node.level,
              parentId: node.group.parentId,
              childrenIds: node.children.map((c) => c.id),
              allDescendantGroupIds,
              order: node.group.order,
            });
            return [...acc, ...flattenedChildren];
          },
          [] as Array<{
            groupId: string;
            name: string;
            color: string;
            nodes: NodeDatum[];
            level: number;
            parentId: string | undefined;
            childrenIds: string[];
            allDescendantGroupIds: string[];
            order: number;
          }>,
        );
      };

      const groupVisualizations = flattenTree(groupTree);

      const groupElements = tierGroupContainer
        .selectAll<SVGGElement, (typeof groupVisualizations)[0]>("g.tier-group")
        .data(groupVisualizations, (d) => d.groupId);

      groupElements.exit().remove();

      const groupElementsEnter = groupElements
        .enter()
        .append("g")
        .attr("class", "tier-group");

      // Add background rectangle
      groupElementsEnter
        .append("rect")
        .attr("class", "tier-bg")
        .attr("rx", 16)
        .attr("ry", 16);

      // Add tier label
      groupElementsEnter
        .append("text")
        .attr("class", "tier-label")
        .attr("font-size", "11px")
        .attr("font-weight", "900")
        .style("text-transform", "uppercase")
        .style("letter-spacing", "0.15em")
        .style("pointer-events", "none")
        .style("user-select", "none");

      const groupElementsMerged = groupElementsEnter.merge(groupElements);

      // Store bounding boxes for overlap detection
      const groupBounds = new Map<
        string,
        { minY: number; maxY: number; minX: number; maxX: number }
      >();
      // Track which groups are currently being "invaded" by a parent node for visual feedback
      const invadedGroups = new Set<string>();

      // Update positions on tick
      simulation.on("tick.tierGroups", () => {
        invadedGroups.clear();

        // Track which group is being dragged into for boundary expansion
        const draggedNode = draggedNodeRef.current;
        const targetGroupForExpansion = new Set<string>();
        
        if (draggedNode && draggedNode.x !== undefined && draggedNode.y !== undefined) {
          // Find the dragged node's group visualization to check descendants
          const draggedGroupVis = groupVisualizations.find(
            (gv) => gv.groupId === draggedNode.groupId
          );
          // Get all descendant IDs of the dragged node's group (if any)
          const draggedGroupDescendants = new Set(
            draggedGroupVis?.allDescendantGroupIds || []
          );
          
          // Find which group(s) the dragged node is approaching or entering
          groupVisualizations.forEach((groupVis) => {
            if (groupVis.groupId === draggedNode.groupId) return; // Skip own group
            
            // Calculate the group's current bounds based on its nodes
            const groupNodes = groupVis.nodes;
            if (groupNodes.length === 0) return;
            
            const padding = 120; // Larger padding for approach detection
            const minX = (d3.min(groupNodes, (n) => n.x) as unknown as number) - padding;
            const maxX = (d3.max(groupNodes, (n) => n.x) as unknown as number) + padding;
            const minY = (d3.min(groupNodes, (n) => n.y) as unknown as number) - padding;
            const maxY = (d3.max(groupNodes, (n) => n.y) as unknown as number) + padding;
            
            // Check if dragged node is near or inside this group's area
            const nodeRadius = draggedNode.radius || 24;
            const isApproaching =
              draggedNode.x! > minX - nodeRadius &&
              draggedNode.x! < maxX + nodeRadius &&
              draggedNode.y! > minY - nodeRadius &&
              draggedNode.y! < maxY + nodeRadius;
            
            if (isApproaching) {
              // Mark as invaded for visual feedback (red border)
              invadedGroups.add(groupVis.groupId);
              
              // Only expand if NOT a child/descendant of the dragged node's group
              // This prevents oscillation when dragging parents onto children
              const isChildGroup = draggedGroupDescendants.has(groupVis.groupId);
              if (!isChildGroup) {
                targetGroupForExpansion.add(groupVis.groupId);
              }
            }
          });
        }

        // 0. Pre-pass: Group Cohesion - Pull nodes towards their group's mean position
        // This prevents groups from becoming abnormally large
        const groupCentroids = new Map<string, { x: number; y: number }>();
        const groupNodeCounts = new Map<string, number>();

        // Calculate centroids
        nodesData.forEach((n) => {
          if (n.x === undefined || n.y === undefined) return;
          const current = groupCentroids.get(n.groupId) || { x: 0, y: 0 };
          const count = groupNodeCounts.get(n.groupId) || 0;
          groupCentroids.set(n.groupId, {
            x: current.x + n.x,
            y: current.y + n.y,
          });
          groupNodeCounts.set(n.groupId, count + 1);
        });

        groupCentroids.forEach((sum, groupId) => {
          const count = groupNodeCounts.get(groupId)!;
          groupCentroids.set(groupId, { x: sum.x / count, y: sum.y / count });
        });

        // Apply cohesion force
        nodesData.forEach((n) => {
          if (n.x === undefined || n.y === undefined || n.fx) return; // Don't pull if dragging
          const centroid = groupCentroids.get(n.groupId);
          if (centroid) {
            const cohesionStrength = 0.04; // Reduced from 0.15 to allow nodes to expand within their groups
            n.vx = (n.vx || 0) + (centroid.x - n.x) * cohesionStrength;
            n.vy = (n.vy || 0) + (centroid.y - n.y) * cohesionStrength;
          }
        });

        // 0.1. Boundary force - keep nodes within the view
        nodesData.forEach((n) => {
          if (n.x === undefined || n.y === undefined || n.fx) return;
          const margin = 50;
          const k = 0.1;
          if (n.x < margin) n.vx = (n.vx || 0) + (margin - n.x) * k;
          if (n.x > width - margin)
            n.vx = (n.vx || 0) + (width - margin - n.x) * k;
          if (n.y < margin) n.vy = (n.vy || 0) + (margin - n.y) * k;
          if (n.y > height - margin)
            n.vy = (n.vy || 0) + (height - margin - n.y) * k;
        });

        // First pass: calculate "own" bounding boxes (nodes only)
        groupVisualizations.forEach((d) => {
          if (d.nodes.length === 0) {
            groupBounds.set(d.groupId, { minY: 0, maxY: 0, minX: 0, maxX: 0 });
            return;
          }

          // Check if this group should expand to accommodate dragged node
          const shouldExpand = targetGroupForExpansion.has(d.groupId);
          const basePadding = shouldExpand ? 160 : 100; // Much larger padding when expanding
          
          // If expanding, also include the dragged node's position in bounds calculation
          let nodesToConsider = d.nodes;
          if (shouldExpand && draggedNode) {
            // Create a temporary node datum for the dragged node to include in bounds
            const draggedNodeDatum = { ...draggedNode, x: draggedNode.x!, y: draggedNode.y! };
            nodesToConsider = [...d.nodes, draggedNodeDatum as NodeDatum];
          }

          const minX =
            (d3.min(nodesToConsider, (n) => n.x) as unknown as number) - basePadding;
          const maxX =
            (d3.max(nodesToConsider, (n) => n.x) as unknown as number) + basePadding;
          const minY =
            (d3.min(nodesToConsider, (n) => n.y) as unknown as number) - basePadding;
          const maxY =
            (d3.max(nodesToConsider, (n) => n.y) as unknown as number) + basePadding;

          groupBounds.set(d.groupId, { minY, maxY, minX, maxX });
        });

        // Second pass: Expand parents to include children (bottom-up)
        const reversedGroups = [...groupVisualizations].reverse();
        reversedGroups.forEach((d) => {
          if (d.parentId) {
            const childBounds = groupBounds.get(d.groupId)!;
            const parentBounds = groupBounds.get(d.parentId);
            if (parentBounds && childBounds.maxY !== 0) {
              const p = parentBounds as {
                minY: number;
                maxY: number;
                minX: number;
                maxX: number;
              };
              const c = childBounds as {
                minY: number;
                maxY: number;
                minX: number;
                maxX: number;
              };

              if (p.maxY === 0) {
                p.minY = c.minY - 40;
                p.maxY = c.maxY + 20;
                p.minX = c.minX - 20;
                p.maxX = c.maxX + 20;
              } else {
                p.minY = Math.min(p.minY, c.minY - 40);
                p.maxY = Math.max(p.maxY, c.maxY + 20);
                p.minX = Math.min(p.minX, c.minX - 20);
                p.maxX = Math.max(p.maxX, c.maxX + 20);
              }
            }
          }
        });

        // Third pass: Exclusion rule - push parent nodes out of child group areas
        groupVisualizations.forEach((groupVis) => {
          if (groupVis.childrenIds.length === 0) return;

          // Find nodes belonging specifically to this parent group
          const parentSpecificNodes = nodesData.filter(
            (n) => n.groupId === groupVis.groupId,
          );
          if (parentSpecificNodes.length === 0) return;

          // For each child group, push parent nodes out of its boundary
          groupVis.childrenIds.forEach((childId) => {
            const childBounds = groupBounds.get(childId);
            if (!childBounds || childBounds.maxY === 0) return;

            parentSpecificNodes.forEach((n) => {
              if (n.x === undefined || n.y === undefined) return;

              // Check if node is inside child boundary (or very close)
              const nodeRadius = n.radius || 24;
              const buffer = 15;
              const margin = nodeRadius + buffer;

              if (
                n.x > childBounds.minX - margin &&
                n.x < childBounds.maxX + margin &&
                n.y > childBounds.minY - margin &&
                n.y < childBounds.maxY + margin
              ) {
                // Node is invading this child group - mark for visual feedback
                // Only show red alert if user is actively dragging a node
                // AND the dragged node is from a different group than the child being invaded
                const isUserDragging = isDraggingRef.current && n.fx !== null && n.fx !== undefined;
                if (isUserDragging && n.groupId !== childId) {
                  invadedGroups.add(childId);
                }

                // Calculate distances to edges (including margin)
                const dxMin = n.x - (childBounds.minX - margin);
                const dxMax = childBounds.maxX + margin - n.x;
                const dyMin = n.y - (childBounds.minY - margin);
                const dyMax = childBounds.maxY + margin - n.y;

                const minDist = Math.min(dxMin, dxMax, dyMin, dyMax);

                // Push to the nearest edge with much higher strength
                // If it's being dragged (n.fx is a number), we use a slightly lower strength
                // to allow some "overlap" visual feedback, but still push hard.
                const pushStrength =
                  n.fx !== null && n.fx !== undefined ? 0.3 : 0.8;

                if (minDist === dxMin) {
                  n.x -= dxMin * pushStrength;
                  if (n.vx !== undefined) n.vx -= dxMin * 0.1;
                } else if (minDist === dxMax) {
                  n.x += dxMax * pushStrength;
                  if (n.vx !== undefined) n.vx += dxMax * 0.1;
                } else if (minDist === dyMin) {
                  n.y -= dyMin * pushStrength;
                  if (n.vy !== undefined) n.vy -= dyMin * 0.1;
                } else {
                  n.y += dyMax * pushStrength;
                  if (n.vy !== undefined) n.vy += dyMax * 0.1;
                }
              }
            });
          });
        });

        // Fourth pass: Push sibling groups apart vertically to prevent overlap
        const groupsByParent = d3.group(groupVisualizations, (g) => g.parentId);
        const minGap = 40;

        groupsByParent.forEach((siblings) => {
          if (siblings.length < 2) return;

          // Sort siblings by their current vertical position (center Y)
          const siblingsWithCenters = siblings
            .map((s) => {
              const bounds = groupBounds.get(s.groupId);
              const centerY = bounds ? (bounds.minY + bounds.maxY) / 2 : 0;
              return { group: s, centerY, bounds };
            })
            .sort((a, b) => a.centerY - b.centerY);

          // Push overlapping siblings apart
          for (let i = 0; i < siblingsWithCenters.length - 1; i++) {
            const current = siblingsWithCenters[i];
            const next = siblingsWithCenters[i + 1];

            if (!current.bounds || !next.bounds) continue;

            // Calculate overlap between these two groups
            const currentBottom = current.bounds.maxY;
            const nextTop = next.bounds.minY;
            const overlap = currentBottom + minGap - nextTop;

            if (overlap > 0) {
              // Get all node IDs for both groups
              const currentIds = new Set([
                current.group.groupId,
                ...current.group.allDescendantGroupIds,
              ]);
              const nextIds = new Set([
                next.group.groupId,
                ...next.group.allDescendantGroupIds,
              ]);

              // Apply both position and velocity adjustments for faster separation
              const maxPositionPush = Math.min(overlap * 0.3, 5); // Cap position change
              const velocityStrength = 0.15;

              nodesData.forEach((n) => {
                if (n.fx !== undefined && n.fx !== null) return; // Don't push dragged nodes
                if (currentIds.has(n.groupId)) {
                  if (n.y !== undefined) n.y -= maxPositionPush;
                  if (n.vy !== undefined) n.vy -= overlap * velocityStrength;
                } else if (nextIds.has(n.groupId)) {
                  if (n.y !== undefined) n.y += maxPositionPush;
                  if (n.vy !== undefined) n.vy += overlap * velocityStrength;
                }
              });
            }
          }
        });

        // Fifth pass: During drag, push approached groups away from the dragged node's group
        // This prevents groups from ever overlapping when dragging between them
        if (draggedNode && draggedNode.x !== undefined && draggedNode.y !== undefined) {
          const draggedGroupVis = groupVisualizations.find(
            (gv) => gv.groupId === draggedNode.groupId
          );
          const draggedGroupBounds = draggedGroupVis 
            ? groupBounds.get(draggedGroupVis.groupId)
            : null;
          
          if (draggedGroupBounds && draggedGroupBounds.maxY !== 0) {
            // Calculate dragged group's center
            const draggedCenterX = (draggedGroupBounds.minX + draggedGroupBounds.maxX) / 2;
            const draggedCenterY = (draggedGroupBounds.minY + draggedGroupBounds.maxY) / 2;
            
            // Find all non-child groups that are close to the dragged node
            groupVisualizations.forEach((targetGroupVis) => {
              if (targetGroupVis.groupId === draggedNode.groupId) return; // Skip own group
              if (draggedGroupVis?.allDescendantGroupIds?.includes(targetGroupVis.groupId)) return; // Skip children
              
              const targetBounds = groupBounds.get(targetGroupVis.groupId);
              if (!targetBounds || targetBounds.maxY === 0) return;
              
              // Calculate distance between group centers
              const targetCenterX = (targetBounds.minX + targetBounds.maxX) / 2;
              const targetCenterY = (targetBounds.minY + targetBounds.maxY) / 2;
              
              const dx = targetCenterX - draggedCenterX;
              const dy = targetCenterY - draggedCenterY;
              const distance = Math.sqrt(dx * dx + dy * dy);
              
              // Calculate group "sizes" (approximate radius)
              const draggedSize = Math.max(
                draggedGroupBounds.maxX - draggedGroupBounds.minX,
                draggedGroupBounds.maxY - draggedGroupBounds.minY
              ) / 2;
              const targetSize = Math.max(
                targetBounds.maxX - targetBounds.minX,
                targetBounds.maxY - targetBounds.minY
              ) / 2;
              
              // Minimum distance groups should maintain
              const minDistance = draggedSize + targetSize + 60; // 60px buffer
              
              // If groups are too close (or overlapping), push target away
              if (distance < minDistance && distance > 0) {
                // Calculate push direction (normalized)
                const pushX = dx / distance;
                const pushY = dy / distance;
                
                // Calculate how much to push (stronger when closer)
                const pushAmount = (minDistance - distance) * 0.15;
                const velocityPush = pushAmount * 0.1;
                
                // Get all node IDs for the target group
                const targetIds = new Set([
                  targetGroupVis.groupId,
                  ...targetGroupVis.allDescendantGroupIds,
                ]);
                
                // Push target group nodes away
                nodesData.forEach((n) => {
                  if (n.fx !== undefined && n.fx !== null) return; // Don't push dragged node
                  if (targetIds.has(n.groupId)) {
                    if (n.x !== undefined) n.x += pushX * pushAmount;
                    if (n.y !== undefined) n.y += pushY * pushAmount;
                    if (n.vx !== undefined) n.vx += pushX * velocityPush;
                    if (n.vy !== undefined) n.vy += pushY * velocityPush;
                  }
                });
              }
            });
          }
        }

        // Fifth pass: render the bounding boxes
        groupElementsMerged.each(function (d) {
          const group = d3.select(this);
          const rect = group.select("rect.tier-bg");
          const label = group.select("text.tier-label");

          const bounds = groupBounds.get(d.groupId);
          if (!bounds || bounds.maxY === 0) {
            rect.style("display", "none");
            label.style("display", "none");
            return;
          }

          const width = bounds.maxX - bounds.minX;
          const height = bounds.maxY - bounds.minY;
          const isInvaded = invadedGroups.has(d.groupId);

          rect
            .style("display", "block")
            .attr("x", bounds.minX)
            .attr("y", bounds.minY)
            .attr("width", width)
            .attr("height", height)
            .attr("fill", () => {
              if (isInvaded)
                return isDarkModeRef.current ? "#ef444430" : "#ef444420";
              // Use the group's color with subtle transparency as background
              return isDarkModeRef.current ? `${d.color}18` : `${d.color}10`;
            })
            .attr("stroke", isInvaded ? "#ef4444" : d.color)
            .attr("stroke-width", () => {
              if (isInvaded) return 3;
              return d.parentId ? 1 : 2;
            })
            .attr("stroke-opacity", () => {
              if (isInvaded) return 0.8;
              return d.parentId ? 0.3 : 0.5;
            })
            .attr("stroke-dasharray", () => {
              if (isInvaded) return "none";
              return d.parentId ? "4,4" : "8,4";
            });

          label
            .style("display", "block")
            .text(d.name)
            .attr("x", bounds.minX + (d.parentId ? 10 : width / 2))
            .attr("y", bounds.minY + 24)
            .attr("text-anchor", d.parentId ? "start" : "middle")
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
      .attr("stroke-width", 2) // Bolder default lines
      .style("transition", "stroke-opacity 0.3s ease, stroke-width 0.3s ease");

    const linkMerged = linkEnter.merge(link);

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
      .attr("stroke-width", 2)
      .attr("paint-order", "stroke")
      .style("transition", "opacity 0.3s ease, fill 0.3s ease");

    const labelMerged = labelEnter
      .merge(label)
      .text((d) => d.description || "");

    let nodeGroup = g.select<SVGGElement>("g.nodes");
    if (nodeGroup.empty()) nodeGroup = g.append("g").attr("class", "nodes");

    const node = nodeGroup
      .selectAll<SVGGElement, NodeDatum>("g.node")
      .data(nodesData, (d) => d.id);

    node.exit().remove();
    const nodeEnter = node
      .enter()
      .append("g")
      .attr("class", "node")
      .style("cursor", "pointer")
      .style("transition", "opacity 0.3s ease");

    // Add larger transparent hit area first (for better drag UX)
    nodeEnter
      .append("circle")
      .attr("class", "hit-area")
      .attr("r", (d) => d.radius + 15) // 15px larger than visible node
      .attr("fill", "transparent")
      .style("cursor", "pointer");

    nodeEnter
      .append("circle")
      .attr("class", "visible")
      .attr("stroke-width", 2.5)
      .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))")
      .style(
        "transition",
        "stroke 0.3s ease, stroke-width 0.3s ease, fill 0.3s ease",
      )
      .style("pointer-events", "none"); // Let hit-area handle events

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
      .style("pointer-events", "none")
      .style("user-select", "none")
      .style("letter-spacing", "0.05em")
      .style("text-transform", "uppercase")
      .style("transition", "fill 0.3s ease, font-weight 0.3s ease");

    const nodeMerged = nodeEnter.merge(node);

    // Apply all behaviors and listeners to the merged selection (both new and existing nodes)
    nodeMerged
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
      })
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
      })
      .call(
        d3
          .drag<SVGGElement, NodeDatum>()
          .filter((event) => {
            // Only allow drag when NOT in connection mode
            if (connectionModeRef.current) return false;
            // Must be left mouse button (button === 0)
            return event.button === 0;
          })
          .on("start", (event, d) => {
            isDraggingRef.current = true;
            draggedNodeRef.current = d;
            setHoveredNodeId(d.id); // Lock highlight to dragged node
            // Prevent text selection and other default behaviors
            event.sourceEvent.preventDefault();
            event.sourceEvent.stopPropagation();
            // Unlock from fixed position so it can be dragged
            d.fx = undefined;
            d.fy = undefined;
            // Keep simulation warm during drag (prevents cooling but lets other nodes move)
            simulation.alphaTarget(0.1);
            if (!event.active) simulation.alpha(0.1).restart();
            setTooltip(null); // Hide tooltip while dragging
          })
          .on("drag", (event, d) => {
            d.x = event.x;
            d.y = event.y;
            // Manually update visual position (bypass simulation tick)
            nodeMerged.attr("transform", (node) =>
              node.id === d.id
                ? `translate(${d.x ?? 0},${d.y ?? 0})`
                : `translate(${node.x ?? 0},${node.y ?? 0})`,
            );
            // Update connected links
            linkMerged
              .attr("x1", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const isSource = s.id === d.id;
                const sx = isSource ? d.x! : s.x!;
                const sy = isSource ? d.y! : s.y!;
                const tx = t.id === d.id ? d.x! : t.x!;
                const ty = t.id === d.id ? d.y! : t.y!;
                const dx = tx - sx;
                const dy = ty - sy;
                const length = Math.sqrt(dx * dx + dy * dy);
                if (length === 0) return sx;
                return sx + (dx / length) * s.radius;
              })
              .attr("y1", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const isSource = s.id === d.id;
                const sx = isSource ? d.x! : s.x!;
                const sy = isSource ? d.y! : s.y!;
                const tx = t.id === d.id ? d.x! : t.x!;
                const ty = t.id === d.id ? d.y! : t.y!;
                const dx = tx - sx;
                const dy = ty - sy;
                const length = Math.sqrt(dx * dx + dy * dy);
                if (length === 0) return sy;
                return sy + (dy / length) * s.radius;
              })
              .attr("x2", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const isTarget = t.id === d.id;
                const sx = s.id === d.id ? d.x! : s.x!;
                const sy = s.id === d.id ? d.y! : s.y!;
                const tx = isTarget ? d.x! : t.x!;
                const ty = isTarget ? d.y! : t.y!;
                const dx = tx - sx;
                const dy = ty - sy;
                const length = Math.sqrt(dx * dx + dy * dy);
                if (length === 0) return tx;
                return tx - (dx / length) * t.radius;
              })
              .attr("y2", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const isTarget = t.id === d.id;
                const sx = s.id === d.id ? d.x! : s.x!;
                const sy = s.id === d.id ? d.y! : s.y!;
                const tx = isTarget ? d.x! : t.x!;
                const ty = isTarget ? d.y! : t.y!;
                const dx = tx - sx;
                const dy = ty - sy;
                const length = Math.sqrt(dx * dx + dy * dy);
                if (length === 0) return ty;
                return ty - (dy / length) * t.radius;
              });
            // Update link labels
            labelMerged
              .attr("x", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const sx = s.id === d.id ? d.x! : s.x!;
                const tx = t.id === d.id ? d.x! : t.x!;
                return (sx + tx) / 2;
              })
              .attr("y", (l) => {
                const s = l.source as NodeDatum;
                const t = l.target as NodeDatum;
                const sy = s.id === d.id ? d.y! : s.y!;
                const ty = t.id === d.id ? d.y! : t.y!;
                return (sy + ty) / 2;
              });
            // Prevent panning while dragging
            event.sourceEvent.stopPropagation();
          })
          .on("end", (_event, d) => {
            isDraggingRef.current = false;
            draggedNodeRef.current = null;
            // Allow simulation to cool down naturally
            simulation.alphaTarget(0);
            // Persist position
            if (d.x !== undefined && d.y !== undefined) {
              setNodePosition(d.id, { x: d.x, y: d.y });
            }
            setHoveredNodeId(null);
          }),
      );

    nodeMerged
      .select("circle.visible")
      .attr("r", (d) => d.radius)
      .attr("fill", (d) => {
        if (colorMode === "group") {
          const groupsMap = useGroupStore.getState().groups;
          const group = groupsMap.get(d.groupId);
          return group?.color || "#94a3b8";
        }
        return CATEGORY_COLORS[d.category]?.primary || "#94a3b8";
      });

    // Update hit-area radius to match
    nodeMerged.select("circle.hit-area").attr("r", (d) => d.radius + 15);

    nodeMerged
      .select(".material-icons")
      .text((d) => TYPE_ICONS[d.type])
      .attr("font-size", (d) => `${d.radius * 0.8}px`);

    nodeMerged
      .select(".label")
      .text((d) => d.title)
      .attr("dy", (d) => d.radius + 14);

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
    getConnections,
    addConnection,
    colorMode,
    showTierGroups,
    setNodePositions,
    setNodePosition,
  ]);

  // Secondary useEffect for visual-only updates (opacity, stroke, markers)
  // This runs when hover or connection state changes, without resetting the simulation
  useEffect(() => {
    if (!containerRef.current) return;
    const g = d3.select(containerRef.current);

    // Update Links
    const links = g.selectAll<SVGLineElement, LinkDatum>("g.links line");
    links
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
        return isConnected ? 4 : 2;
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
          return highlight
            ? "url(#arrowhead-highlight-start)"
            : isDarkMode
              ? "url(#arrowhead-dark-start)"
              : "url(#arrowhead-light-start)";
        }
        return null;
      });

    // Update Link Labels
    const labels = g.selectAll<SVGTextElement, LinkDatum>("g.link-labels text");
    labels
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

    // Update Nodes
    const nodes = g.selectAll<SVGGElement, NodeDatum>("g.nodes g.node");
    nodes
      .style("opacity", (d) => {
        if (connectionMode && !connectionDrag.isDragging) return 1;
        if (!hoveredNodeId && !connectionDrag.isDragging) return 1;
        if (connectionDrag.isDragging) {
          if (d.id === connectionDrag.sourceNodeId) return 1;
          if (d.id === connectionDrag.targetNodeId) return 0.8;
          return 0.4;
        }
        return connectedNodeIds.has(d.id) ? 1 : 0.4;
      })
      .style("cursor", connectionMode ? "crosshair" : "pointer");

    nodes
      .select("circle.visible")
      .attr("stroke", (d) => {
        if (hoveredNodeId === d.id) return isDarkMode ? "#fff" : "#000";
        return themeColors.nodeStroke;
      })
      .attr("stroke-width", (d) => (hoveredNodeId === d.id ? 4 : 2.5));

    nodes
      .select(".label")
      .attr("fill", themeColors.labelFill)
      .style("font-weight", (d) => (hoveredNodeId === d.id ? "900" : "800"));
  }, [
    hoveredNodeId,
    connectedNodeIds,
    connectionDrag,
    connectionMode,
    isDarkMode,
    themeColors,
    cards,
    connections,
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
      >
        <defs>
          <marker
            id="arrowhead-light"
            viewBox="0 -5 10 10"
            refX={10}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M0,-5L10,0L0,5" fill={COLORS.light.linkStroke} />
          </marker>
          <marker
            id="arrowhead-dark"
            viewBox="0 -5 10 10"
            refX={10}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M0,-5L10,0L0,5" fill={COLORS.dark.linkStroke} />
          </marker>
          <marker
            id="arrowhead-highlight"
            viewBox="0 -5 10 10"
            refX={10}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M0,-5L10,0L0,5" fill="#3b82f6" />
          </marker>
          <marker
            id="arrowhead-light-start"
            viewBox="0 -5 10 10"
            refX={0}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M10,-5L0,0L10,5" fill={COLORS.light.linkStroke} />
          </marker>
          <marker
            id="arrowhead-dark-start"
            viewBox="0 -5 10 10"
            refX={0}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M10,-5L0,0L10,5" fill={COLORS.dark.linkStroke} />
          </marker>
          <marker
            id="arrowhead-highlight-start"
            viewBox="0 -5 10 10"
            refX={0}
            refY={0}
            markerWidth={6}
            markerHeight={6}
            orient="auto"
          >
            <path d="M10,-5L0,0L10,5" fill="#3b82f6" />
          </marker>
        </defs>
        <g ref={containerRef} className="network-container" />
      </svg>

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
            {colorMode === "category" ? "Categories" : "Groups"}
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
              : Array.from(useGroupStore.getState().groups.values())
                  .sort((a, b) => a.order - b.order)
                  .map((group) => (
                    <div key={group.id} className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rotate-45"
                        style={{ backgroundColor: group.color }}
                      />
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                        {group.name}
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
            onClick={() => setColorMode("group")}
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              colorMode === "group"
                ? "bg-primary text-white shadow-sm"
                : "bg-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            }`}
            title="Color by Group"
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
          onClick={() => fitView()}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 transition-colors"
          title="Fit to View"
        >
          <span className="material-icons text-lg">fit_screen</span>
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
