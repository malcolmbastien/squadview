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

// Category Colors (for card borders)
export const CATEGORY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: {
    primary: "#fbbf24", // Amber/Yellow
    light: "#fcd34d",
    dark: "#d97706",
    border: "#fbbf24",
  },
  [Category.TEAMS_UNITS]: {
    primary: "#8b5cf6", // Purple
    light: "#a78bfa",
    dark: "#7c3aed",
    border: "#8b5cf6",
  },
  [Category.RITUALS_MEETINGS]: {
    primary: "#3b82f6", // Blue
    light: "#60a5fa",
    dark: "#2563eb",
    border: "#3b82f6",
  },
  [Category.WORK_ITEMS]: {
    primary: "#f97316", // Orange
    light: "#fb923c",
    dark: "#ea580c",
    border: "#f97316",
  },
  [Category.DELIVERY_BOARDS]: {
    primary: "#10b981", // Green
    light: "#34d399",
    dark: "#059669",
    border: "#10b981",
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
  DEFAULT_EDGE_LENGTH: 180, // Increased from 120 to accommodate larger rectangular nodes
  MIN_EDGE_LENGTH: 140, // Increased from 100
  D3_FORCE_DISTANCE: 140, // Increased from 100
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
