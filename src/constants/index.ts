/**
 * Constants for SquadView
 * Colors, tier configurations, and other static values
 */

import { GovernanceTier, CardType, TeamType } from '@/types';

// Tier Colors
export const TIER_COLORS = {
  [GovernanceTier.STRATEGIC]: {
    primary: '#E74C3C', // Red/Orange
    light: '#F39C12',
    dark: '#C0392B',
    border: '#E74C3C',
  },
  [GovernanceTier.PORTFOLIO]: {
    primary: '#9B59B6', // Purple
    light: '#BB8FCE',
    dark: '#7D3C98',
    border: '#9B59B6',
  },
  [GovernanceTier.TEAM]: {
    primary: '#00BCD4', // Teal/Cyan
    light: '#4DD0E1',
    dark: '#0097A7',
    border: '#00BCD4',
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

// Connection Type Inverse Mapping
export const CONNECTION_INVERSE: Record<string, string> = {
  ATTENDS: 'HOSTED_BY',
  HOSTED_BY: 'ATTENDS',
  INFORMS: 'INFORMED_BY',
  INFORMED_BY: 'INFORMS',
  DEPENDS_ON: 'REQUIRED_BY',
  REQUIRED_BY: 'DEPENDS_ON',
  MANAGES: 'MANAGED_BY',
  MANAGED_BY: 'MANAGES',
} as const;

// Connection Type Labels
export const CONNECTION_TYPE_LABELS = {
  ATTENDS: 'attends',
  HOSTED_BY: 'hosted by',
  INFORMS: 'informs',
  INFORMED_BY: 'informed by',
  DEPENDS_ON: 'depends on',
  REQUIRED_BY: 'required by',
  MANAGES: 'manages',
  MANAGED_BY: 'managed by',
} as const;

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

// Work Status Labels
export const WORK_STATUS_LABELS = {
  ACTIVE: 'Active',
  PLANNED: 'Planned',
  ARCHIVED: 'Archived',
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
