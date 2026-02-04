/**
 * Constants for SquadView
 * Colors, tier configurations, and other static values
 */

import { GovernanceTier, CardType, Category } from "@/types";

// Category Colors (for card borders) - with mode-specific variants for readability
export const CATEGORY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: {
    primary: "#0ea5e9",
    light: "#7dd3fc",
    dark: "#0284c7",
    border: "#0ea5e9",
    nodeLight: "#0284c7",
    nodeDark: "#075985",
    textLight: "#ffffff",
    textDark: "#e0f2fe",
  },
  [Category.TEAMS_UNITS]: {
    primary: "#14b8a6",
    light: "#5eead4",
    dark: "#0d9488",
    border: "#14b8a6",
    nodeLight: "#0d9488",
    nodeDark: "#115e59",
    textLight: "#ffffff",
    textDark: "#ccfbf1",
  },
  [Category.RITUALS_MEETINGS]: {
    primary: "#ec4899",
    light: "#f9a8d4",
    dark: "#db2777",
    border: "#ec4899",
    nodeLight: "#db2777",
    nodeDark: "#9d174d",
    textLight: "#ffffff",
    textDark: "#fce7f3",
  },
  [Category.WORK_ITEMS]: {
    primary: "#64748b",
    light: "#cbd5e1",
    dark: "#475569",
    border: "#64748b",
    nodeLight: "#475569",
    nodeDark: "#1e293b",
    textLight: "#ffffff",
    textDark: "#f1f5f9",
  },
  [Category.DELIVERY_BOARDS]: {
    primary: "#8b5cf6",
    light: "#c4b5fd",
    dark: "#7c3aed",
    border: "#8b5cf6",
    nodeLight: "#7c3aed",
    nodeDark: "#5b21b6",
    textLight: "#ffffff",
    textDark: "#ede9fe",
  },
} as const;

// Tier Colors (legacy - kept for reference)
export const TIER_COLORS = {
  [GovernanceTier.STRATEGIC]: {
    primary: "#ef4444", // Red
    light: "#f87171",
    dark: "#b91c1c",
    border: "#ef4444",
  },
  [GovernanceTier.PORTFOLIO]: {
    primary: "#8b5cf6", // Violet
    light: "#a78bfa",
    dark: "#6d28d9",
    border: "#8b5cf6",
  },
  [GovernanceTier.TEAM]: {
    primary: "#06b6d4", // Cyan
    light: "#22d3ee",
    dark: "#0e7490",
    border: "#06b6d4",
  },
} as const;

// Card Type Badge Colors
export const CARD_TYPE_COLORS = {
  [CardType.DEMAND]: "#F4D03F", // Yellow/Gold
  [CardType.TEAM]: "#9B59B6", // Purple
  [CardType.RITUAL]: "#00BCD4", // Cyan
  [CardType.WORK_ITEM]: "#FF9800", // Orange
  [CardType.WORK]: "#2196F3", // Blue
} as const;

// Category Labels
export const CATEGORY_LABELS = {
  SOURCES_OF_DEMAND: "Sources of Demand",
  TEAMS_UNITS: "Teams / Units",
  RITUALS_MEETINGS: "Rituals / Meetings",
  WORK_ITEMS: "Work Item Types",
  DELIVERY_BOARDS: "Delivery Boards",
} as const;

// Singular Category Labels (for Graph view nodes)
export const CATEGORY_LABELS_SINGULAR = {
  SOURCES_OF_DEMAND: "Source of Demand",
  TEAMS_UNITS: "Team / Unit",
  RITUALS_MEETINGS: "Ritual / Meeting",
  WORK_ITEMS: "Work Item Type",
  DELIVERY_BOARDS: "Delivery Board",
} as const;

// Category Icons (Material Icons) - consistent with TeamDetailsPanel
export const CATEGORY_ICONS = {
  SOURCES_OF_DEMAND: "record_voice_over",
  TEAMS_UNITS: "group",
  RITUALS_MEETINGS: "calendar_today",
  WORK_ITEMS: "layers",
  DELIVERY_BOARDS: "view_kanban",
} as const;

// Category Colors - consistent with TeamDetailsPanel
export const CATEGORY_DISPLAY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: {
    icon: "text-sky-500",
    badgeBg: "bg-sky-100 dark:bg-sky-900/30",
    badgeText: "text-sky-700 dark:text-sky-400",
  },
  [Category.TEAMS_UNITS]: {
    icon: "text-teal-500",
    badgeBg: "bg-teal-100 dark:bg-teal-900/30",
    badgeText: "text-teal-700 dark:text-teal-400",
  },
  [Category.RITUALS_MEETINGS]: {
    icon: "text-pink-500",
    badgeBg: "bg-pink-100 dark:bg-pink-900/30",
    badgeText: "text-pink-700 dark:text-pink-400",
  },
  [Category.WORK_ITEMS]: {
    icon: "text-slate-500",
    badgeBg: "bg-slate-200 dark:bg-slate-700",
    badgeText: "text-slate-700 dark:text-slate-300",
  },
  [Category.DELIVERY_BOARDS]: {
    icon: "text-violet-500",
    badgeBg: "bg-violet-100 dark:bg-violet-900/30",
    badgeText: "text-violet-700 dark:text-violet-400",
  },
} as const;

// Categories per Tier
export const CATEGORIES = [
  "SOURCES_OF_DEMAND",
  "TEAMS_UNITS",
  "RITUALS_MEETINGS",
  "WORK_ITEMS",
  "DELIVERY_BOARDS",
] as const;

// Layout Constants
export const LAYOUT_CONSTANTS = {
  DEFAULT_EDGE_LENGTH: 290, // Increased from 180 to prevent label overlap
  MIN_EDGE_LENGTH: 230, // Increased from 140
  D3_FORCE_DISTANCE: 230, // Increased from 140
} as const;
