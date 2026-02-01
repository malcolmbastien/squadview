import { useEffect, useRef, useMemo, useCallback, useState } from "react";
import cytoscape from "cytoscape";
import cola from "cytoscape-cola";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useThemeStore } from "@/stores/themeStore";
import { CATEGORY_COLORS, TEAM_TYPE_LABELS } from "@/constants";
import { CardType } from "@/types";
import type { Card } from "@/types";

// Register the cola layout extension
cola(cytoscape);

interface NetworkViewProps {
  onNodeClick?: (card: Card) => void;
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

const TYPE_LABELS: Record<CardType, string> = {
  [CardType.TEAM]: "Team",
  [CardType.RITUAL]: "Ritual",
  [CardType.DEMAND]: "Demand",
  [CardType.WORK_ITEM]: "Work Item",
  [CardType.WORK]: "Work",
};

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
  },
  dark: {
    background: "#0f172a",
    edgeStroke: "#475569",
    edgeOpacity: 0.8,
    nodeStroke: "#1e293b",
    labelFill: "#e2e8f0",
    parentFill: "#1e293b",
    parentStroke: "#334155",
  },
};

// cytoscape-cola is registered below - it has no type declarations

export function NetworkView({ onNodeClick }: NetworkViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const layoutRef = useRef<cytoscape.Layouts | null>(null);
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
    [connectionsMap],
  );

  // Build Cytoscape elements (nodes and edges)
  const elements = useMemo(() => {
    const nodes: cytoscape.ElementDefinition[] = [];
    const edges: cytoscape.ElementDefinition[] = [];

    // Create parent nodes for groups
    const allGroups = Array.from(groupsMap.values());

    // First pass: identify which groups are actually used (have cards or child groups)
    const usedGroupIds = new Set<string>();

    // Mark groups that have cards
    cards.forEach((card) => {
      if (card.groupId) {
        usedGroupIds.add(card.groupId);
        // Also mark all parent groups as used
        let currentGroupId = card.groupId;
        while (currentGroupId) {
          const group = groupsMap.get(currentGroupId);
          if (group?.parentId) {
            usedGroupIds.add(group.parentId);
            currentGroupId = group.parentId;
          } else {
            break;
          }
        }
      }
    });

    // Mark groups that have child groups
    allGroups.forEach((group) => {
      if (group.parentId) {
        usedGroupIds.add(group.parentId);
      }
    });

    // Create compound parent nodes for groups
    // Sort groups by parentId to ensure parents are created before children
    const sortedGroups = [...allGroups].sort((a, b) => {
      if (a.parentId && !b.parentId) return 1;
      if (!a.parentId && b.parentId) return -1;
      return 0;
    });

    sortedGroups.forEach((group) => {
      // Only create parent nodes for groups that are actually used
      if (!usedGroupIds.has(group.id)) return;

      nodes.push({
        data: {
          id: `group-${group.id}`,
          label: group.name,
          color: group.color,
          // Use 'parent' property for compound nodes in Cytoscape
          parent: group.parentId ? `group-${group.parentId}` : undefined,
        },
        classes: "parent",
      });
    });

    // Create child nodes for cards
    cards.forEach((card) => {
      const connectionCount = getConnections(card.id).length;
      const radius = 24 + connectionCount * 1.5;

      nodes.push({
        data: {
          id: card.id,
          label: card.title,
          type: card.type,
          category: card.category,
          color: CATEGORY_COLORS[card.category]?.primary || "#94a3b8",
          radius: radius,
          parent: card.groupId ? `group-${card.groupId}` : undefined,
          cardData: card,
        },
        classes: "child",
      });
    });

    // Create edges for connections
    connections.forEach((conn) => {
      const sourceCard = cardsMap.get(conn.sourceCardId);
      const targetCard = cardsMap.get(conn.targetCardId);

      if (sourceCard && targetCard) {
        edges.push({
          data: {
            id: conn.id,
            source: conn.sourceCardId,
            target: conn.targetCardId,
            direction: conn.direction,
            description: conn.description,
          },
        });
      }
    });

    return [...nodes, ...edges];
  }, [cards, connections, groupsMap, cardsMap, getConnections]);

  // Initialize Cytoscape
  useEffect(() => {
    if (!containerRef.current) return;

    // Clean up existing instance
    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: elements,
      style: [
        {
          selector: "node.child",
          style: {
            "background-color": "data(color)",
            "border-width": 3,
            "border-color": isDarkMode ? "#1e293b" : "#ffffff",
            width: "data(radius)",
            height: "data(radius)",
            label: "data(label)",
            "font-size": "10px",
            "font-weight": "bold",
            "text-valign": "bottom",
            "text-halign": "center",
            "text-margin-y": 8,
            color: themeColors.labelFill,
            "text-background-color": isDarkMode ? "#0f172a" : "#f8fafc",
            "text-background-opacity": 0.9,
            "text-background-padding": "2px",
            "text-background-shape": "roundrectangle",
          },
        },
        {
          selector: "node.parent",
          style: {
            "background-color": (ele: cytoscape.NodeSingular) => {
              const color = ele.data("color");
              if (!color) return themeColors.parentFill;
              // Blend group color with background for appropriate contrast
              const hex = color.replace("#", "");
              const r = parseInt(hex.substring(0, 2), 16);
              const g = parseInt(hex.substring(2, 4), 16);
              const b = parseInt(hex.substring(4, 6), 16);
              if (isDarkMode) {
                // In dark mode: blend with dark background (#0f172a)
                const bgR = 15, bgG = 23, bgB = 42;
                const blendedR = Math.round(r * 0.15 + bgR * 0.85);
                const blendedG = Math.round(g * 0.15 + bgG * 0.85);
                const blendedB = Math.round(b * 0.15 + bgB * 0.85);
                return `rgb(${blendedR}, ${blendedG}, ${blendedB})`;
              } else {
                // In light mode: blend with white at 94%
                const blendedR = Math.round(r * 0.06 + 255 * 0.94);
                const blendedG = Math.round(g * 0.06 + 255 * 0.94);
                const blendedB = Math.round(b * 0.06 + 255 * 0.94);
                return `rgb(${blendedR}, ${blendedG}, ${blendedB})`;
              }
            },
            "border-width": 2,
            "border-color": (ele: cytoscape.NodeSingular) =>
              ele.data("color") || themeColors.parentStroke,
            "border-style": "dashed",
            label: "data(label)",
            "font-size": "11px",
            "font-weight": "bold",
            "text-valign": "top",
            "text-halign": "center",
            "text-margin-y": -10,
            color: (ele: cytoscape.NodeSingular) =>
              ele.data("color") || themeColors.labelFill,
            "text-transform": "uppercase",
            "text-background-opacity": 0,
            padding: "30px",
          },
        },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-color": themeColors.edgeStroke,
            "target-arrow-color": themeColors.edgeStroke,
            "source-arrow-color": themeColors.edgeStroke,
            "curve-style": "bezier",
            opacity: themeColors.edgeOpacity,
            // Edge labels
            label: "data(description)",
            "font-size": "9px",
            "font-weight": "normal",
            color: themeColors.labelFill,
            "text-background-color": isDarkMode ? "#0f172a" : "#f8fafc",
            "text-background-opacity": 0.9,
            "text-background-padding": "2px",
            "text-background-shape": "roundrectangle",
            "text-margin-y": -5,
            // Arrow styling - defaults that specific selectors will override
            "arrow-scale": 1.5,
            "target-arrow-fill": "filled",
            "source-arrow-fill": "filled",
            "target-arrow-shape": "none",
            "source-arrow-shape": "none",
            "target-distance-from-node": 8,
            "source-distance-from-node": 8,
          },
        },
        {
          selector: "edge[direction = 'SOURCE_TO_TARGET']",
          style: {
            "target-arrow-shape": "triangle",
            "source-arrow-shape": "none",
          },
        },
        {
          selector: "edge[direction = 'TARGET_TO_SOURCE']",
          style: {
            "source-arrow-shape": "triangle",
            "target-arrow-shape": "none",
          },
        },
        {
          selector: "edge[direction = 'BIDIRECTIONAL']",
          style: {
            "target-arrow-shape": "triangle",
            "source-arrow-shape": "triangle",
            "target-distance-from-node": 5,
            "source-distance-from-node": 5,
          },
        },
        {
          selector: "edge[direction = 'NEUTRAL']",
          style: {
            "target-arrow-shape": "none",
            "source-arrow-shape": "none",
          },
        },
        {
          selector: "edge[!description]",
          style: {
            label: "", // Hide label if no description
          },
        },
        {
          selector: ":selected",
          style: {
            "border-width": 4,
            "border-color": "#fbbf24",
          },
        },
        {
          selector: ".highlighted",
          style: {
            "border-width": 4,
            "border-color": "#fbbf24",
            "transition-property": "border-width, border-color",
            "transition-duration": 0.3,
          },
        },
      ],
      minZoom: 0.1,
      maxZoom: 4,
    });

    cyRef.current = cy;

    // Start the cola layout manually and store reference
    const layout = cy.layout({
      name: "cola",
      infinite: true,
      fit: false,
      padding: 50,
      nodeSpacing: 40,
      edgeLength: 120,
      maxSimulationTime: 3000,
      ungrabifyWhileSimulating: false,
      avoidOverlap: true,
      nodeDimensionsIncludeLabels: false,
      handleDisconnected: true,
      animate: true,
      refresh: 1,
      randomize: false,
      // Flow configuration for compound nodes
      //flow: { axis: "y", minSeparation: 60 },
      flow: undefined,
      alignment: undefined,
      gapInequalities: undefined,
      centerGraph: true,
    } as cytoscape.LayoutOptions & {
      flow?: { axis: "x" | "y"; minSeparation: number };
      alignment?: string;
      gapInequalities?: unknown;
      centerGraph?: boolean;
    });

    layoutRef.current = layout;
    layout.run();

    // Event handlers with guards to check if cytoscape instance is still valid
    const handleTap = (evt: cytoscape.EventObject) => {
      if (!cyRef.current || cyRef.current.destroyed()) return;
      const node = evt.target;
      const card = node.data("cardData") as Card;
      if (card && onNodeClick) {
        onNodeClick(card);
      }
    };

    const handleMouseOver = (evt: cytoscape.EventObject) => {
      if (!cyRef.current || cyRef.current.destroyed()) return;
      const node = evt.target;
      const card = node.data("cardData") as Card;
      if (card) {
        const renderedPosition = node.renderedPosition();
        const containerRect = containerRef.current?.getBoundingClientRect();
        if (containerRect) {
          setTooltip({
            card,
            x: containerRect.left + renderedPosition.x,
            y: containerRect.top + renderedPosition.y,
          });
        }
      }
    };

    const handleMouseOut = () => {
      if (!cyRef.current || cyRef.current.destroyed()) return;
      setTooltip(null);
    };

    cy.on("tap", "node.child", handleTap);
    cy.on("mouseover", "node.child", handleMouseOver);
    cy.on("mouseout", "node.child", handleMouseOut);

    // Cleanup
    return () => {
      // Clear tooltip state
      setTooltip(null);

      // Remove event listeners before destroying
      cy.off("tap", "node.child", handleTap);
      cy.off("mouseover", "node.child", handleMouseOver);
      cy.off("mouseout", "node.child", handleMouseOut);

      // Stop the layout first to prevent it from accessing destroyed elements
      if (layoutRef.current) {
        layoutRef.current.stop();
        layoutRef.current = null;
      }

      // Check if instance exists and is valid before destroying
      if (cyRef.current && !cyRef.current.destroyed()) {
        cyRef.current.destroy();
      }
      cyRef.current = null;
    };
  }, [elements, isDarkMode, themeColors, onNodeClick]);

  // Update styles when theme changes
  useEffect(() => {
    if (!cyRef.current) return;

    const cy = cyRef.current;
    cy.style()
      .selector("node.child")
      .style({
        "border-color": isDarkMode ? "#1e293b" : "#ffffff",
        color: themeColors.labelFill,
        "text-background-color": isDarkMode ? "#0f172a" : "#f8fafc",
      })
      .selector("node.parent")
      .style({
        "background-color": (ele: cytoscape.NodeSingular) => {
          const color = ele.data("color");
          if (!color) return themeColors.parentFill;
          // Blend group color with background for appropriate contrast
          const hex = color.replace("#", "");
          const r = parseInt(hex.substring(0, 2), 16);
          const g = parseInt(hex.substring(2, 4), 16);
          const b = parseInt(hex.substring(4, 6), 16);
          if (isDarkMode) {
            // In dark mode: blend with dark background (#0f172a)
            const bgR = 15, bgG = 23, bgB = 42;
            const blendedR = Math.round(r * 0.15 + bgR * 0.85);
            const blendedG = Math.round(g * 0.15 + bgG * 0.85);
            const blendedB = Math.round(b * 0.15 + bgB * 0.85);
            return `rgb(${blendedR}, ${blendedG}, ${blendedB})`;
          } else {
            // In light mode: blend with white at 94%
            const blendedR = Math.round(r * 0.06 + 255 * 0.94);
            const blendedG = Math.round(g * 0.06 + 255 * 0.94);
            const blendedB = Math.round(b * 0.06 + 255 * 0.94);
            return `rgb(${blendedR}, ${blendedG}, ${blendedB})`;
          }
        },
        "border-color": (ele: cytoscape.NodeSingular) =>
          ele.data("color") || themeColors.parentStroke,
        color: (ele: cytoscape.NodeSingular) =>
          ele.data("color") || themeColors.labelFill,
      })
      .selector("edge")
      .style({
        "line-color": themeColors.edgeStroke,
        "target-arrow-color": themeColors.edgeStroke,
        "source-arrow-color": themeColors.edgeStroke,
        opacity: themeColors.edgeOpacity,
        color: themeColors.labelFill,
        "text-background-color": isDarkMode ? "#0f172a" : "#f8fafc",
      })
      .update();
  }, [isDarkMode, themeColors]);

  // Render helpers
  const renderMetadata = (card: Card) => {
    const meta = card.metadata;
    if (!meta) return null;
    return (
      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/50 space-y-1">
        {meta.teamType && (
          <span className="block text-[8px] font-bold uppercase text-slate-400">
            Team Type
          </span>
        )}
        {meta.teamType && (
          <span className="block text-[10px] text-slate-600 dark:text-slate-300">
            {TEAM_TYPE_LABELS[meta.teamType]}
          </span>
        )}
      </div>
    );
  };

  const handleResetView = useCallback(() => {
    if (cyRef.current) {
      cyRef.current.animate({
        fit: {
          eles: cyRef.current.elements(),
          padding: 50,
        },
        duration: 300,
      });
    }
  }, []);

  // Get a sample color from CATEGORY_COLORS for the legend
  const legendColor = useMemo(() => {
    const firstCategory = Object.values(CATEGORY_COLORS)[0];
    return firstCategory?.primary || "#94a3b8";
  }, []);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        background: themeColors.background,
        borderRadius: "12px",
        overflow: "hidden",
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
        }}
      />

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
            <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
              {TYPE_LABELS[tooltip.card.type]}
            </div>
            {renderMetadata(tooltip.card)}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
        <button
          onClick={handleResetView}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 text-slate-600 dark:text-slate-200"
          title="Reset View"
        >
          <span className="material-icons text-lg">restart_alt</span>
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
        <h5 className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-2">
          Node Types
        </h5>
        <div className="space-y-1.5">
          {Object.entries(TYPE_ICONS).map(([type, icon]) => {
            const cardType = type as CardType;
            return (
              <div key={type} className="flex items-center gap-2">
                <span
                  className="material-icons text-sm"
                  style={{ color: legendColor }}
                >
                  {icon}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-slate-300">
                  {TYPE_LABELS[cardType]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default NetworkView;
