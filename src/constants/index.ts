/**
 * Constants for SquadView
 * Colors, tier configurations, and other static values
 */

import { GovernanceTier, CardType, TeamType } from '@/types';

// Tier Colors
export const TIER_COLORS = {
  [GovernanceTier.STRATEGIC]: {
    primary: '#ef4444', // Red
    light: '#f87171',
    dark: '#b91c1c',
    border: '#ef4444',
  },
  [GovernanceTier.PORTFOLIO]: {
    primary: '#8b5cf6', // Violet
    light: '#a78bfa',
    dark: '#6d28d9',
    border: '#8b5cf6',
  },
  [GovernanceTier.TEAM]: {
    primary: '#06b6d4', // Cyan
    light: '#22d3ee',
    dark: '#0e7490',
    border: '#06b6d4',
  },
} as const;

// Card Type Badge Colors
export const CARD_TYPE_COLORS = {
  [CardType.DEMAND]: '#F4D03F', // Yellow/Gold
  [CardType.TEAM]: '#9B59B6', // Purple
  [CardType.RITUAL]: '#00BCD4', // Cyan
  [CardType.WORK]: '#2196F3', // Blue
} as const;

// Team Type Labels
export const TEAM_TYPE_LABELS = {
  [TeamType.STREAM_ALIGNED]: 'Stream-Aligned',
  [TeamType.ENABLING]: 'Enabling',
  [TeamType.PLATFORM]: 'Platform',
  [TeamType.COMPLICATED_SUBSYSTEM]: 'Complicated Subsystem',
} as const;

// Category Labels
export const CATEGORY_LABELS = {
  SOURCES_OF_DEMAND: 'Sources of Demand',
  TEAMS_UNITS: 'Teams / Units',
  RITUALS_MEETINGS: 'Rituals / Meetings',
  DELIVERY_BOARDS: 'Delivery Boards',
} as const;

// Tier Labels
export const TIER_LABELS = {
  [GovernanceTier.STRATEGIC]: 'Strategic Governance Tier',
  [GovernanceTier.PORTFOLIO]: 'Portfolio Governance Tier',
  [GovernanceTier.TEAM]: 'Team Governance Tier',
} as const;

// Tier Order
export const TIER_ORDER = [
  GovernanceTier.STRATEGIC,
  GovernanceTier.PORTFOLIO,
  GovernanceTier.TEAM,
] as const;

// Categories per Tier
export const CATEGORIES = [
  'SOURCES_OF_DEMAND',
  'TEAMS_UNITS',
  'RITUALS_MEETINGS',
  'DELIVERY_BOARDS',
] as const;

// Frequency Labels
export const FREQUENCY_LABELS = {
  DAILY: 'Daily',
  BI_WEEKLY: 'Bi-Weekly',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  AD_HOC: 'Ad-Hoc',
} as const;

// Demand Type Labels
export const DEMAND_TYPE_LABELS = {
  REGULATORY: 'Regulatory',
  MARKET: 'Market',
  STRATEGIC: 'Strategic',
  OPERATIONAL: 'Operational',
} as const;

// Default tier configurations
export const DEFAULT_TIERS = [
  {
    id: 'tier-strategic',
    name: GovernanceTier.STRATEGIC,
    order: 1,
    color: TIER_COLORS[GovernanceTier.STRATEGIC].primary,
    icon: 'diamond',
  },
  {
    id: 'tier-portfolio',
    name: GovernanceTier.PORTFOLIO,
    order: 2,
    color: TIER_COLORS[GovernanceTier.PORTFOLIO].primary,
    icon: 'diamond',
  },
  {
    id: 'tier-team',
    name: GovernanceTier.TEAM,
    order: 3,
    color: TIER_COLORS[GovernanceTier.TEAM].primary,
    icon: 'diamond',
  },
] as const;
