/**
 * Shared constants for SquadView.
 * CATEGORY_COLORS is the single source of truth for category colors in both
 * the Modeller (Card.tsx) and Graph (WebColaView.tsx) views.
 */

import { Category } from "@/types";

export const CATEGORY_COLORS = {
  [Category.SOURCES_OF_DEMAND]: { primary: "#0ea5e9" },
  [Category.TEAMS_UNITS]: { primary: "#14b8a6" },
  [Category.RITUALS_MEETINGS]: { primary: "#ec4899" },
  [Category.WORK_ITEMS]: { primary: "#64748b" },
  [Category.DELIVERY_BOARDS]: { primary: "#8b5cf6" },
  [Category.SYSTEMS_PLATFORMS]: { primary: "#6366f1" },
} as const;

// Category Labels
export const CATEGORY_LABELS = {
  SOURCES_OF_DEMAND: "Sources of Demand",
  TEAMS_UNITS: "Teams / Units",
  RITUALS_MEETINGS: "Rituals / Meetings",
  WORK_ITEMS: "Work Item Types",
  DELIVERY_BOARDS: "Delivery Boards",
  SYSTEMS_PLATFORMS: "Systems / Platforms",
} as const;

// Singular Category Labels (for Graph view nodes)
export const CATEGORY_LABELS_SINGULAR = {
  SOURCES_OF_DEMAND: "Source of Demand",
  TEAMS_UNITS: "Team / Unit",
  RITUALS_MEETINGS: "Ritual / Meeting",
  WORK_ITEMS: "Work Item Type",
  DELIVERY_BOARDS: "Delivery Board",
  SYSTEMS_PLATFORMS: "System / Platform",
} as const;

// Category Icons (Material Icons)
export const CATEGORY_ICONS = {
  SOURCES_OF_DEMAND: "record_voice_over",
  TEAMS_UNITS: "group",
  RITUALS_MEETINGS: "calendar_today",
  WORK_ITEMS: "layers",
  DELIVERY_BOARDS: "view_kanban",
  SYSTEMS_PLATFORMS: "dns",
} as const;

// Category display colors for badges/icons (Tailwind classes)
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
  [Category.SYSTEMS_PLATFORMS]: {
    icon: "text-indigo-500",
    badgeBg: "bg-indigo-100 dark:bg-indigo-900/30",
    badgeText: "text-indigo-700 dark:text-indigo-400",
  },
} as const;

// Layout Constants
export const LAYOUT_CONSTANTS = {
  /** Desired centre-to-centre distance between connected nodes. */
  DEFAULT_EDGE_LENGTH: 520,
  /** Extra layout space around each node so boxes never sit flush. */
  NODE_HORIZONTAL_GAP: 170,
  NODE_VERTICAL_GAP: 100,
  /** Breathing room between a group boundary and its contents. */
  GROUP_PADDING: 48,
} as const;
