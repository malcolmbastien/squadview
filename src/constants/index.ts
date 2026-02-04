/**
 * Constants for SquadView
 * Colors, tier configurations, and other static values
 */

import {
  GovernanceTier,
  CardType,
  TeamType,
  WorkItemType,
  Category,
} from "@/types";

// Category Colors (for card borders) - with mode-specific variants for readability
export const CATEGORY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: {
    primary: "#d97706", // Amber/Yellow - Updated per user request
    light: "#fcd34d",
    dark: "#d97706",
    border: "#d97706",
    // Network view node colors - light mode: bright yellow, dark mode: darker amber
    nodeLight: "#f59e0b", // amber-500
    nodeDark: "#b45309", // amber-700
    textLight: "#1e293b",
    textDark: "#fef3c7",
  },
  [Category.TEAMS_UNITS]: {
    primary: "#8b5cf6", // Purple
    light: "#a78bfa",
    dark: "#7c3aed",
    border: "#8b5cf6",
    // Network view node colors
    nodeLight: "#7c3aed", // violet-600 - slightly darker for better text contrast
    nodeDark: "#5b21b6", // violet-800 - darker for white text
    textLight: "#ffffff", // white - high contrast on violet
    textDark: "#ede9fe", // violet-100 - high contrast on dark violet
  },
  [Category.RITUALS_MEETINGS]: {
    primary: "#3b82f6", // Blue
    light: "#60a5fa",
    dark: "#2563eb",
    border: "#3b82f6",
    // Network view node colors
    nodeLight: "#2563eb", // blue-600 - darker for better text contrast
    nodeDark: "#1e40af", // blue-800 - darker for white text
    textLight: "#ffffff", // white - high contrast on blue
    textDark: "#dbeafe", // blue-100 - high contrast on dark blue
  },
  [Category.WORK_ITEMS]: {
    primary: "#f97316", // Orange
    light: "#fb923c",
    dark: "#ea580c",
    border: "#f97316",
    // Network view node colors
    nodeLight: "#ea580c", // orange-600 - darker for better text contrast
    nodeDark: "#9a3412", // orange-800 - darker for white text
    textLight: "#ffffff", // white - high contrast on orange
    textDark: "#ffedd5", // orange-100 - high contrast on dark orange
  },
  [Category.DELIVERY_BOARDS]: {
    primary: "#10b981", // Green
    light: "#34d399",
    dark: "#059669",
    border: "#10b981",
    // Network view node colors
    nodeLight: "#059669", // emerald-600 - darker for better text contrast
    nodeDark: "#065f46", // emerald-800 - darker for white text
    textLight: "#ffffff", // white - high contrast on green
    textDark: "#d1fae5", // emerald-100 - high contrast on dark green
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

// Team Type Labels
export const TEAM_TYPE_LABELS = {
  [TeamType.STREAM_ALIGNED]: "Stream-Aligned",
  [TeamType.ENABLING]: "Enabling",
  [TeamType.PLATFORM]: "Platform",
  [TeamType.COMPLICATED_SUBSYSTEM]: "Complicated Subsystem",
} as const;

// Category Labels
export const CATEGORY_LABELS = {
  SOURCES_OF_DEMAND: "Sources of Demand",
  TEAMS_UNITS: "Teams / Units",
  RITUALS_MEETINGS: "Rituals / Meetings",
  WORK_ITEMS: "Work Item Types",
  DELIVERY_BOARDS: "Delivery Boards",
} as const;

// Category Icons (Material Icons) - consistent with TeamDetailsPanel
export const CATEGORY_ICONS = {
  SOURCES_OF_DEMAND: "campaign",
  TEAMS_UNITS: "groups",
  RITUALS_MEETINGS: "calendar_month",
  WORK_ITEMS: "layers",
  DELIVERY_BOARDS: "view_kanban",
} as const;

// Category Colors - consistent with TeamDetailsPanel
export const CATEGORY_DISPLAY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: {
    icon: "text-blue-500",
    badgeBg: "bg-blue-100 dark:bg-blue-900/30",
    badgeText: "text-blue-700 dark:text-blue-400",
  },
  [Category.TEAMS_UNITS]: {
    icon: "text-emerald-500",
    badgeBg: "bg-emerald-100 dark:bg-emerald-900/30",
    badgeText: "text-emerald-700 dark:text-emerald-400",
  },
  [Category.RITUALS_MEETINGS]: {
    icon: "text-rose-500",
    badgeBg: "bg-rose-100 dark:bg-rose-900/30",
    badgeText: "text-rose-700 dark:text-rose-400",
  },
  [Category.WORK_ITEMS]: {
    icon: "text-slate-500",
    badgeBg: "bg-slate-200 dark:bg-slate-700",
    badgeText: "text-slate-700 dark:text-slate-300",
  },
  [Category.DELIVERY_BOARDS]: {
    icon: "text-indigo-500",
    badgeBg: "bg-indigo-100 dark:bg-indigo-900/30",
    badgeText: "text-indigo-700 dark:text-indigo-400",
  },
} as const;

// Tier Labels
export const TIER_LABELS = {
  [GovernanceTier.STRATEGIC]: "Strategic Governance Tier",
  [GovernanceTier.PORTFOLIO]: "Portfolio Governance Tier",
  [GovernanceTier.TEAM]: "Team Governance Tier",
} as const;

// Tier Order
export const TIER_ORDER = [
  GovernanceTier.STRATEGIC,
  GovernanceTier.PORTFOLIO,
  GovernanceTier.TEAM,
] as const;

// Categories per Tier
export const CATEGORIES = [
  "SOURCES_OF_DEMAND",
  "TEAMS_UNITS",
  "RITUALS_MEETINGS",
  "WORK_ITEMS",
  "DELIVERY_BOARDS",
] as const;

// Frequency Labels
export const FREQUENCY_LABELS = {
  DAILY: "Daily",
  BI_WEEKLY: "Bi-Weekly",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  AD_HOC: "Ad-Hoc",
} as const;

// Demand Type Labels
export const DEMAND_TYPE_LABELS = {
  REGULATORY: "Regulatory",
  MARKET: "Market",
  STRATEGIC: "Strategic",
  OPERATIONAL: "Operational",
} as const;

// Work Item Type Labels
export const WORK_ITEM_TYPE_LABELS = {
  [WorkItemType.PROJECT]: "Project",
  [WorkItemType.OKR]: "OKR",
  [WorkItemType.FEATURE]: "Feature",
  [WorkItemType.BUG_FIX]: "Bug Fix",
} as const;

// Layout Constants
export const LAYOUT_CONSTANTS = {
  DEFAULT_EDGE_LENGTH: 290, // Increased from 180 to prevent label overlap
  MIN_EDGE_LENGTH: 230, // Increased from 140
  D3_FORCE_DISTANCE: 230, // Increased from 140
} as const;

// Default tier configurations
export const DEFAULT_TIERS = [
  {
    id: "tier-strategic",
    name: GovernanceTier.STRATEGIC,
    order: 1,
    color: TIER_COLORS[GovernanceTier.STRATEGIC].primary,
    icon: "diamond",
  },
  {
    id: "tier-portfolio",
    name: GovernanceTier.PORTFOLIO,
    order: 2,
    color: TIER_COLORS[GovernanceTier.PORTFOLIO].primary,
    icon: "diamond",
  },
  {
    id: "tier-team",
    name: GovernanceTier.TEAM,
    order: 3,
    color: TIER_COLORS[GovernanceTier.TEAM].primary,
    icon: "diamond",
  },
] as const;
