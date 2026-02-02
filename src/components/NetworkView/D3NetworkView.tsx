import { useEffect, useRef, useMemo, useCallback, memo } from "react";
import * as d3 from "d3";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { CATEGORY_COLORS, LAYOUT_CONSTANTS } from "@/constants";
import type { Card, Connection, Group } from "@/types";

interface D3NetworkViewProps {
  onNodeClick?: (card: Card) => void;
}

// D3 node type extending Card with D3-specific properties
interface D3Node extends d3.SimulationNodeDatum {
  id: string;
  card: Card;
  group: Group;
  radius: number;
  connectionCount: number;
}

// D3 link type extending Connection with D3-specific properties
interface D3Link extends d3.SimulationLinkDatum<D3Node> {
  id: string;
  connection: Connection;
  source: string | D3Node;
  target: string | D3Node;
}

// D3 group type for visualization
interface D3Group {
  id: string;
  group: Group;
  nodes: D3Node[];
  parent?: D3Group;
  children: D3Group[];
  level: number;
  x: number;
  y: number;
  width: number;
  height: number;
  targetX: number;
  targetY: number;
  // Bounds relative to parent (for nested rendering)
  relativeX: number;
  relativeY: number;
  // Visual nesting properties
  nestDepth: number;
  isLeaf: boolean;
  // Internal render elements
  renderElements?: {
    container: d3.Selection<SVGGElement, unknown, null, undefined>;
    rect: d3.Selection<SVGRectElement, unknown, null, undefined>;
  };
}

// Colors for light/dark mode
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

// Padding for group boundaries
const GROUP_PADDING = 75; // Increased to allow for a gap between group boundaries
const MIN_GROUP_WIDTH = 240;
const MIN_GROUP_HEIGHT = 160;

export const D3NetworkView = memo(function D3NetworkView({ onNodeClick }: D3NetworkViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<D3Node, D3Link> | null>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const gRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const groupsRef = useRef<D3Group[]>([]);

  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const groupsMap = useGroupStore((state) => state.groups);
  const getGroupHierarchy = useGroupStore((state) => state.getGroupHierarchy);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  const cards = useMemo(() => Array.from(cardsMap.values()) as Card[], [cardsMap]);
  const connections = useMemo(() => Array.from(connectionsMap.values()) as Connection[], [connectionsMap]);

  // Build D3 data structures with groups
  const { nodes, links, groups, rootGroups } = useMemo(() => {
    // Create nodes
    const nodes: D3Node[] = cards.map((card) => {
      const connectionCount = getConnections(card.id).length;
      const group = groupsMap.get(card.groupId);
      return {
        id: card.id,
        card,
        group: group || ({ id: "", name: "", color: "#94a3b8", order: 0, createdAt: new Date(), updatedAt: new Date() } as Group),
        radius: 20 + connectionCount * 2,
        connectionCount,
        x: undefined,
        y: undefined,
        vx: undefined,
        vy: undefined,
        fx: undefined,
        fy: undefined,
      };
    });

    // Create links
    const links: D3Link[] = connections
      .filter((conn) => cardsMap.has(conn.sourceCardId) && cardsMap.has(conn.targetCardId))
      .map((conn) => ({
        id: conn.id,
        connection: conn,
        source: conn.sourceCardId,
        target: conn.targetCardId,
      }));

    // Build group hierarchy
    const groupHierarchy = getGroupHierarchy();
    const d3Groups: D3Group[] = [];
    const groupMap = new Map<string, D3Group>();

    const buildGroupTree = (groupData: Group, level: number, parent?: D3Group): D3Group => {
      const groupNodes = nodes.filter((n) => n.card.groupId === groupData.id);
      
      const d3Group: D3Group = {
        id: `group-${groupData.id}`,
        group: groupData,
        nodes: groupNodes,
        parent,
        children: [],
        level,
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        width: MIN_GROUP_WIDTH,
        height: MIN_GROUP_HEIGHT,
        relativeX: 0,
        relativeY: 0,
        nestDepth: level,
        isLeaf: true,
      };

      groupMap.set(groupData.id, d3Group);
      d3Groups.push(d3Group);

      // Build children recursively
      const childGroups = groupHierarchy
        .find((g) => g.id === groupData.id)?.children || [];
      
      for (const childGroup of childGroups) {
        const childD3Group = buildGroupTree(childGroup, level + 1, d3Group);
        d3Group.children.push(childD3Group);
      }

      // Mark as non-leaf if it has children
      d3Group.isLeaf = d3Group.children.length === 0;

      return d3Group;
    };

    // Build tree starting from root groups
    const rootGroupsList: D3Group[] = [];
    const rootGroupsData = (Array.from(groupsMap.values()) as Group[]).filter((g) => !g.parentId);
    for (const rootGroup of rootGroupsData) {
      const group = buildGroupTree(rootGroup, 0, undefined);
      rootGroupsList.push(group);
    }

    // Calculate required sizes for each group based on its content
    const calculateGroupSize = (group: D3Group): { width: number; height: number } => {
      // Base size for empty groups
      let minWidth = MIN_GROUP_WIDTH;
      let minHeight = MIN_GROUP_HEIGHT;
      
      // Account for direct nodes
      if (group.nodes.length > 0) {
        const nodeSpace = Math.sqrt(group.nodes.length) * 80;
        minWidth = Math.max(minWidth, nodeSpace + GROUP_PADDING * 2);
        minHeight = Math.max(minHeight, nodeSpace + GROUP_PADDING * 2);
      }
      
      // Account for children (recursive)
      if (group.children.length > 0) {
        let childrenWidth = 0;
        let childrenHeight = 0;
        
        group.children.forEach((child) => {
          const childSize = calculateGroupSize(child);
          childrenWidth += childSize.width + GROUP_PADDING;
          childrenHeight = Math.max(childrenHeight, childSize.height);
        });
        
        // Parent must be large enough to contain all children side by side
        minWidth = Math.max(minWidth, childrenWidth + GROUP_PADDING * 2);
        minHeight = Math.max(minHeight, childrenHeight + GROUP_PADDING * 3); // Extra padding for label
      }
      
      return { width: minWidth, height: minHeight };
    };
    
    // Calculate sizes bottom-up
    const updateGroupSizes = (group: D3Group) => {
      group.children.forEach(updateGroupSizes);
      const size = calculateGroupSize(group);
      group.width = size.width;
      group.height = size.height;
    };
    rootGroupsList.forEach(updateGroupSizes);
    
    // Position root groups (spread horizontally with enough space)
    let currentX = GROUP_PADDING;
    
    rootGroupsList.forEach((group) => {
      group.targetX = currentX + group.width / 2;
      group.targetY = group.height / 2 + GROUP_PADDING;
      group.x = group.targetX;
      group.y = group.targetY;
      group.relativeX = group.x;
      group.relativeY = group.y;
      currentX += group.width + GROUP_PADDING * 2;
    });

    // Position child groups within parent bounds (nested layout)
    const positionChildGroups = (parentGroup: D3Group) => {
      if (parentGroup.children.length === 0) return;

      // Calculate total width needed for children
      const totalChildWidth = parentGroup.children.reduce((sum, child) => sum + child.width, 0);
      const spacing = (parentGroup.width - GROUP_PADDING * 2 - totalChildWidth) / (parentGroup.children.length + 1);
      
      let currentChildX = parentGroup.x - parentGroup.width / 2 + GROUP_PADDING + spacing;
      
      parentGroup.children.forEach((child) => {
        // Position child centered in its allocated space
        child.targetX = currentChildX + child.width / 2;
        // Child Y is within parent, with offset for parent label
        child.targetY = parentGroup.y + GROUP_PADDING / 2;
        child.x = child.targetX;
        child.y = child.targetY;
        
        // Calculate position relative to parent for nested rendering
        child.relativeX = child.x - parentGroup.x;
        child.relativeY = child.y - parentGroup.y;
        
        // Recursively position grandchildren
        positionChildGroups(child);
        
        currentChildX += child.width + spacing;
      });
    };

    rootGroupsList.forEach((root) => positionChildGroups(root));

    // Assign initial node positions within their groups (with nesting awareness)
    nodes.forEach((node) => {
      const group = groupMap.get(node.card.groupId);
      if (group) {
        // Position within the group's bounds, accounting for nesting
        const offsetRange = Math.min(group.width, group.height) * 0.3;
        node.x = group.x + (Math.random() - 0.5) * offsetRange;
        node.y = group.y + (Math.random() - 0.5) * offsetRange;
      }
    });

    groupsRef.current = d3Groups;
    return { nodes, links, groups: d3Groups, rootGroups: rootGroupsList };
  }, [cards, connections, groupsMap, cardsMap, getConnections, getGroupHierarchy]);

  // Create a stable key for the simulation to prevent restarts on non-topological changes
  const layoutKey = useMemo(() => {
    const nodeIds = nodes.map(n => n.id).sort().join(',');
    const linkIds = links.map(l => l.id).sort().join(',');
    const groupIds = groups.map(g => g.id).sort().join(',');
    return `${nodeIds}|${linkIds}|${groupIds}|${isDarkMode}`;
  }, [nodes, links, groups, isDarkMode]);

  // Calculate group boundaries based on node positions
  const updateGroupBoundaries = useCallback((groups: D3Group[]) => {
    // First pass: calculate from nodes
    groups.forEach((group) => {
      if (group.nodes.length === 0 && group.children.length === 0) {
        group.width = MIN_GROUP_WIDTH;
        group.height = MIN_GROUP_HEIGHT;
        return;
      }

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

      // Include nodes
      group.nodes.forEach((node) => {
        const x = node.x || group.x;
        const y = node.y || group.y;
        const r = node.radius;
        minX = Math.min(minX, x - r);
        maxX = Math.max(maxX, x + r);
        minY = Math.min(minY, y - r);
        maxY = Math.max(maxY, y + r);
      });

      // Include children
      group.children.forEach((child) => {
        minX = Math.min(minX, child.x - child.width / 2);
        maxX = Math.max(maxX, child.x + child.width / 2);
        minY = Math.min(minY, child.y - child.height / 2);
        maxY = Math.max(maxY, child.y + child.height / 2);
      });

      if (minX !== Infinity) {
        group.x = (minX + maxX) / 2;
        group.y = (minY + maxY) / 2;
        group.width = Math.max(maxX - minX + GROUP_PADDING * 2, MIN_GROUP_WIDTH);
        group.height = Math.max(maxY - minY + GROUP_PADDING * 2, MIN_GROUP_HEIGHT);
      }
    });

    // Second pass: ensure parents encompass children
    const updateParentFromChildren = (group: D3Group) => {
      if (group.children.length === 0) return;

      // Update children first (bottom-up)
      group.children.forEach(updateParentFromChildren);

      // Calculate bounds from children
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      let hasValidChild = false;

      group.children.forEach((child) => {
        minX = Math.min(minX, child.x - child.width / 2);
        maxX = Math.max(maxX, child.x + child.width / 2);
        minY = Math.min(minY, child.y - child.height / 2);
        maxY = Math.max(maxY, child.y + child.height / 2);
        hasValidChild = true;
      });

      // Also include nodes
      group.nodes.forEach((node) => {
        const x = node.x || group.x;
        const y = node.y || group.y;
        const r = node.radius;
        minX = Math.min(minX, x - r);
        maxX = Math.max(maxX, x + r);
        minY = Math.min(minY, y - r);
        maxY = Math.max(maxY, y + r);
        hasValidChild = true;
      });

      if (hasValidChild && minX !== Infinity) {
        // Expand parent to encompass children
        group.width = Math.max(maxX - minX + GROUP_PADDING * 2, group.width);
        group.height = Math.max(maxY - minY + GROUP_PADDING * 2, group.height);
        
        // Recenter parent
        const contentCenterX = (minX + maxX) / 2;
        const contentCenterY = (minY + maxY) / 2;
        group.x = contentCenterX;
        group.y = contentCenterY;
      }
    };

    // Update from leaves to root
    rootGroups.forEach(updateParentFromChildren);
  }, [rootGroups]);

  // Initialize D3 visualization
  useEffect(() => {
    if (!containerRef.current || !svgRef.current) return;

    const container = containerRef.current;
    const svg = d3.select(svgRef.current);
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Clear existing content
    svg.selectAll("*").remove();

    // Set SVG dimensions
    svg.attr("width", width).attr("height", height);

    // Create main group for zoom/pan
    const g = svg.append("g");
    gRef.current = g;

    // Create zoom behavior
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
    
    defs.append("marker")
      .attr("id", "arrowhead-end")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10) // Tip of the arrow at the end of the line
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

    defs.append("marker")
      .attr("id", "arrowhead-start")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10) // Tip of the arrow at the start of the line
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto-start-reverse")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", themeColors.edgeStroke);

    // Create groups layer (drawn first, behind nodes)
    const groupsGroup = g.append("g").attr("class", "groups");

    // Create links group
    const linksGroup = g.append("g").attr("class", "links");

    // Create nodes group (drawn last, on top)
    const nodesGroup = g.append("g").attr("class", "nodes");

    // Recursive function to render groups hierarchically
    const renderGroup = (parentSelection: d3.Selection<SVGGElement, unknown, null, undefined>, group: D3Group, isRoot: boolean) => {
      // Create group container
      const groupContainer = parentSelection
        .append("g")
        .attr("class", `group-boundary level-${group.level}`)
        .attr("data-id", group.id);

      // Calculate visual properties based on nesting level
      const nestDepth = group.nestDepth;
      const opacity = Math.max(0.3, 1 - nestDepth * 0.15);
      const strokeWidth = Math.max(1, 3 - nestDepth * 0.5);
      const cornerRadius = Math.max(4, 8 - nestDepth);
      
      // Blend color based on nesting level (lighter for deeper nesting)
      const baseColor = group.group.color || "#94a3b8";
      const hex = baseColor.replace("#", "");
      const r = parseInt(hex.substring(0, 2), 16);
      const gVal = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      
      // Create fill color (more transparent for deeper nesting)
      let fillColor: string;
      if (isDarkMode) {
        const bgR = 15, bgG = 23, bgB = 42;
        const blendFactor = Math.max(0.05, 0.15 - nestDepth * 0.03);
        fillColor = `rgb(${Math.round(r * blendFactor + bgR * (1 - blendFactor))}, ${Math.round(gVal * blendFactor + bgG * (1 - blendFactor))}, ${Math.round(b * blendFactor + bgB * (1 - blendFactor))})`;
      } else {
        const blendFactor = Math.max(0.02, 0.06 - nestDepth * 0.01);
        fillColor = `rgb(${Math.round(r * blendFactor + 255 * (1 - blendFactor))}, ${Math.round(gVal * blendFactor + 255 * (1 - blendFactor))}, ${Math.round(b * blendFactor + 255 * (1 - blendFactor))})`;
      }

      // Group rectangle
      const groupRect = groupContainer
        .append("rect")
        .attr("rx", cornerRadius)
        .attr("ry", cornerRadius)
        .attr("fill", fillColor)
        .attr("stroke", baseColor)
        .attr("stroke-width", strokeWidth)
        .attr("stroke-dasharray", group.children.length > 0 ? "5,5" : "none")
        .attr("opacity", opacity);

      // Group label (only for root groups or groups with children)
      if (isRoot || group.children.length > 0) {
        groupContainer
          .append("text")
          .attr("class", "group-label")
          .attr("text-anchor", isRoot ? "middle" : "start")
          .attr("font-size", `${Math.max(9, 11 - nestDepth)}px`)
          .attr("font-weight", isRoot ? "bold" : "normal")
          .attr("fill", baseColor)
          .attr("text-transform", isRoot ? "uppercase" : "none")
          .text(group.group.name);
      }

      // Store references for updates
      group.renderElements = {
        container: groupContainer,
        rect: groupRect,
      };

      // Recursively render children
      group.children.forEach((child) => {
        renderGroup(groupContainer, child, false);
      });

      return groupContainer;
    };

    // Render all root groups
    rootGroups.forEach((rootGroup) => {
      renderGroup(groupsGroup, rootGroup, true);
    });



    // Draw links
    const linkElements = linksGroup
      .selectAll<SVGLineElement, D3Link>("line")
      .data(links)
      .join("line")
      .attr("stroke", themeColors.edgeStroke)
      .attr("stroke-opacity", themeColors.edgeOpacity)
      .attr("stroke-width", 2)
      .attr("class", "link")
      .attr("data-id", (d) => d.id)
      .attr("marker-end", (d) => {
        const dir = d.connection.direction;
        return (dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-end)" : "none";
      })
      .attr("marker-start", (d) => {
        const dir = d.connection.direction;
        return (dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-start)" : "none";
      });

    // Draw link labels (for descriptions)
    const linkLabels = linksGroup
      .selectAll<SVGTextElement, D3Link>("text.link-label")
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
      .selectAll<SVGGElement, D3Node>("g.node")
      .data(nodes)
      .join("g")
      .attr("class", "node")
      .attr("data-id", (d) => d.id)
      .style("cursor", "pointer");

    // Node circles
    nodeElements
      .append("circle")
      .attr("r", (d) => d.radius)
      .attr("fill", (d) => CATEGORY_COLORS[d.card.category]?.primary || "#94a3b8")
      .attr("stroke", themeColors.nodeStroke)
      .attr("stroke-width", 3);

    // Node labels
    nodeElements
      .append("text")
      .attr("dy", (d) => d.radius + 15)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .attr("fill", themeColors.labelFill)
      .style("pointer-events", "none")
      .text((d) => d.card.title);

    // Add drag behavior with proper typing
    const dragBehavior = d3
      .drag<SVGGElement, D3Node>()
      .on("start", (event, d) => {
        if (!d || !simulationRef.current) return;
        if (!event.active) simulationRef.current.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        if (!d || !simulationRef.current) return;
        // Use event.x/y directly from the drag event
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!d || !simulationRef.current) return;
        if (!event.active) simulationRef.current.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeElements.call(dragBehavior);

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

        // Find connected nodes and links
        const connectedNodeIds = new Set<string>();
        const connectedLinkIds = new Set<string>();

        links.forEach((link) => {
          const sourceId = typeof link.source === "string" ? link.source : link.source.id;
          const targetId = typeof link.target === "string" ? link.target : link.target.id;

          if (sourceId === hoveredNodeId || targetId === hoveredNodeId) {
            connectedLinkIds.add(link.id);
            connectedNodeIds.add(sourceId);
            connectedNodeIds.add(targetId);
          }
        });

        // Dim/Highlight nodes
        nodeElements.each(function (nodeData) {
          const element = d3.select(this);
          if (nodeData.id === hoveredNodeId || connectedNodeIds.has(nodeData.id)) {
            element.select("circle").attr("stroke", themeColors.highlight).attr("stroke-width", 4);
            element.style("opacity", 1);
          } else {
            element.style("opacity", 0.2);
          }
        });

        // Dim/Highlight links
        linkElements.each(function (linkData) {
          const element = d3.select(this);
          if (connectedLinkIds.has(linkData.id)) {
            element.attr("stroke", themeColors.highlight).attr("stroke-width", 4).attr("stroke-opacity", 1);
          } else {
            element.attr("stroke-opacity", 0.1);
          }
        });

        // Update link labels
        linkLabels.style("opacity", (labelData) => {
          const sourceId = typeof labelData.source === "string" ? labelData.source : labelData.source.id;
          const targetId = typeof labelData.target === "string" ? labelData.target : labelData.target.id;
          return sourceId === hoveredNodeId || targetId === hoveredNodeId ? 1 : 0.1;
        });
      })
      .on("mouseleave", () => {
        // Reset nodes
        nodeElements.each(function () {
          const element = d3.select(this);
          element.select("circle").attr("stroke", themeColors.nodeStroke).attr("stroke-width", 3);
          element.style("opacity", 1);
        });

        // Reset links
        linkElements
          .attr("stroke", themeColors.edgeStroke)
          .attr("stroke-width", 2)
          .attr("stroke-opacity", themeColors.edgeOpacity);

        // Reset link labels
        linkLabels.style("opacity", 1);
      });

    // Create force simulation
    const simulation = d3
      .forceSimulation<D3Node>(nodes)
      .force(
        "link",
        d3
          .forceLink<D3Node, D3Link>(links)
          .id((d) => d.id)
          .distance(LAYOUT_CONSTANTS.MIN_EDGE_LENGTH)
          .strength(0.6)
      )
      .force("charge", d3.forceManyBody().strength(-500))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force(
        "collision",
        d3.forceCollide<D3Node>().radius((d) => d.radius + 15)
      )
      .force(
        "groupAttract",
        d3.forceX<D3Node>((d) => {
          const group = groups.find((g) => g.group.id === d.card.groupId);
          return group ? group.x : width / 2;
        }).strength(0.03) // Reduced from 0.15 to prevent violent feedback
      )
      .force(
        "groupAttractY",
        d3.forceY<D3Node>((d) => {
          const group = groups.find((g) => g.group.id === d.card.groupId);
          return group ? group.y : height / 2;
        }).strength(0.03) // Reduced from 0.15 to prevent violent feedback
      )

    simulationRef.current = simulation;

    // Update positions on tick - simplified to avoid jank
    simulation.on("tick", () => {
      const getIntersect = (source: string | D3Node, target: string | D3Node, isTarget: boolean) => {
        const s = typeof source === "string" ? { x: 0, y: 0, radius: 0 } as D3Node : source;
        const t = typeof target === "string" ? { x: 0, y: 0, radius: 0 } as D3Node : target;
        
        const node = isTarget ? t : s;
        const other = isTarget ? s : t;
        
        const nx = node.x ?? 0;
        const ny = node.y ?? 0;
        const ox = other.x ?? 0;
        const oy = other.y ?? 0;

        const dx = ox - nx;
        const dy = oy - ny;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist === 0) return { x: nx, y: ny };
        
        const radius = (node.radius || 0) + 2; // Add small buffer for stroke
        return {
          x: nx + (dx * radius / dist),
          y: ny + (dy * radius / dist)
        };
      };

      // Update node positions with guards for undefined values
      nodeElements.attr("transform", (d) => {
        const x = d?.x ?? 0;
        const y = d?.y ?? 0;
        return `translate(${x},${y})`;
      });

      // Update links with circle intersection
      linkElements
        .attr("x1", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (typeof d.source === "string" ? 0 : d.source.x || 0) : p1.x;
        })
        .attr("y1", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (typeof d.source === "string" ? 0 : d.source.y || 0) : p1.y;
        })
        .attr("x2", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (typeof d.target === "string" ? 0 : d.target.x || 0) : p2.x;
        })
        .attr("y2", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          return dist < 15 ? (typeof d.target === "string" ? 0 : d.target.y || 0) : p2.y;
        })
        .attr("marker-end", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          const dir = d.connection.direction;
          if (dist < 20) return "none";
          return (dir === "SOURCE_TO_TARGET" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-end)" : "none";
        })
        .attr("marker-start", (d) => {
          const p1 = getIntersect(d.source, d.target, false);
          const p2 = getIntersect(d.source, d.target, true);
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          const dir = d.connection.direction;
          if (dist < 20) return "none";
          return (dir === "TARGET_TO_SOURCE" || dir === "BIDIRECTIONAL") ? "url(#arrowhead-start)" : "none";
        });

      // Update link labels
      linkLabels
        .attr("x", (d) => {
          const sx = typeof d.source === "string" ? 0 : d.source.x || 0;
          const tx = typeof d.target === "string" ? 0 : d.target.x || 0;
          return (sx + tx) / 2;
        })
        .attr("y", (d) => {
          const sy = typeof d.source === "string" ? 0 : d.source.y || 0;
          const ty = typeof d.target === "string" ? 0 : d.target.y || 0;
          return (sy + ty) / 2;
        });
    });

    // Only update group boundaries ONCE when simulation ends
    simulation.on("end", () => {
      updateGroupBoundaries(groups);
      
      // Recursive function to update all group positions
      const updateGroupPositions = (group: D3Group) => {
        if (group.renderElements?.rect) {
          const rect = group.renderElements.rect;

          // Animate the rectangle using the group properties directly with a small inset for gaps
          rect
            .transition()
            .duration(300)
            .attr("x", group.x - group.width / 2 + 15)
            .attr("y", group.y - group.height / 2 + 15)
            .attr("width", Math.max(0, group.width - 30))
            .attr("height", Math.max(0, group.height - 30));

          // Position the label if it exists
          const label = group.renderElements.container.select<SVGTextElement>(
            ".group-label",
          );
          if (!label.empty()) {
            const isRoot = group.level === 0;
            label
              .transition()
              .duration(300)
              .attr("x", isRoot ? group.x : group.x - group.width / 2 + 25)
              .attr("y", group.y - group.height / 2 + 35);
          }
        }

        // Update child groups
        group.children.forEach((child) => updateGroupPositions(child));
      };

      // Update all root groups
      rootGroups.forEach((root) => updateGroupPositions(root));
    });

    // Cleanup
    return () => {
      simulation.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, onNodeClick, updateGroupBoundaries]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current || !svgRef.current || !simulationRef.current) return;

      const container = containerRef.current;
      const width = container.clientWidth;
      const height = container.clientHeight;

      d3.select(svgRef.current).attr("width", width).attr("height", height);

      simulationRef.current.force("center", d3.forceCenter(width / 2, height / 2));
      simulationRef.current.alpha(0.3).restart();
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
      <svg
        ref={svgRef}
        style={{
          width: "100%",
          height: "100%",
        }}
      />

      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10 min-w-[160px]">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
            D3 Force Layout
          </label>
          <span className="text-[8px] text-slate-400 dark:text-slate-500 italic">
            Groups with containment & overlap prevention
          </span>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-600 my-1" />

        <button
          onClick={handleResetView}
          className="w-full h-8 flex items-center justify-center gap-1 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200 text-[11px]"
          title="Reset View"
        >
          <span className="material-icons text-sm">restart_alt</span>
          <span>Reset View</span>
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10 max-w-[240px]">
        <h5 className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-2">
          Visual Guide
        </h5>
        <div className="space-y-1.5 text-[10px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded border-2 border-dashed" style={{ borderColor: themeColors.parentStroke, background: themeColors.parentFill }} />
            <span>Group boundaries (root groups don't overlap)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded border-2 border-dashed ml-2" style={{ borderColor: themeColors.parentStroke, background: themeColors.parentFill, opacity: 0.7 }} />
            <span>Child groups (contained within parent, siblings don't overlap)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full" style={{ background: CATEGORY_COLORS.TEAMS_UNITS?.primary || '#8b5cf6' }} />
            <span>Cards (colored by category)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-slate-400" />
            <span>Connections</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-600 text-[9px] text-slate-500">
            Parent nodes can extend into child group areas. Child nodes stay within parent boundaries.
          </div>
        </div>
      </div>
    </div>
  );
});

export default D3NetworkView;
