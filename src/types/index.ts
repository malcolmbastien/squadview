/**
 * Core type definitions for SquadView
 * Based on PRD specifications
 */

// Group (User-Defined Groups) - Replaces fixed Governance Tier
export interface Group {
  id: string;
  name: string;
  color: string; // hex code
  order: number; // Display order for arrangement
  parentId?: string; // Optional parent group for hierarchy
  icon?: string; // Optional icon identifier
  description?: string; // Optional description of the group
  createdAt: Date;
  updatedAt: Date;
}

// Legacy: Governance Tier Type (Deprecated - use Groups instead)
/** @deprecated Use Group interface instead */
export const GovernanceTier = {
  STRATEGIC: 'STRATEGIC',
  PORTFOLIO: 'PORTFOLIO',
  TEAM: 'TEAM',
} as const;
/** @deprecated Use Group interface instead */
export type GovernanceTier = typeof GovernanceTier[keyof typeof GovernanceTier];

// Category Type
export const Category = {
  SOURCES_OF_DEMAND: 'SOURCES_OF_DEMAND',
  TEAMS_UNITS: 'TEAMS_UNITS',
  RITUALS_MEETINGS: 'RITUALS_MEETINGS',
  WORK_ITEMS: 'WORK_ITEMS',
  DELIVERY_BOARDS: 'DELIVERY_BOARDS',
} as const;
export type Category = typeof Category[keyof typeof Category];

// Card Type
export const CardType = {
  DEMAND: 'DEMAND',
  TEAM: 'TEAM',
  RITUAL: 'RITUAL',
  WORK_ITEM: 'WORK_ITEM',
  WORK: 'WORK',
} as const;
export type CardType = typeof CardType[keyof typeof CardType];

// Work Item Type
export const WorkItemType = {
  PROJECT: 'PROJECT',
  OKR: 'OKR',
  FEATURE: 'FEATURE',
  BUG_FIX: 'BUG_FIX',
} as const;
export type WorkItemType = typeof WorkItemType[keyof typeof WorkItemType];

// Team Type
export const TeamType = {
  STREAM_ALIGNED: 'STREAM_ALIGNED',
  ENABLING: 'ENABLING',
  PLATFORM: 'PLATFORM',
  COMPLICATED_SUBSYSTEM: 'COMPLICATED_SUBSYSTEM',
} as const;
export type TeamType = typeof TeamType[keyof typeof TeamType];

// Frequency Type for Rituals
export const Frequency = {
  DAILY: 'DAILY',
  BI_WEEKLY: 'BI_WEEKLY',
  WEEKLY: 'WEEKLY',
  MONTHLY: 'MONTHLY',
  QUARTERLY: 'QUARTERLY',
  AD_HOC: 'AD_HOC',
} as const;
export type Frequency = typeof Frequency[keyof typeof Frequency];

// Demand Type
export const DemandType = {
  REGULATORY: 'REGULATORY',
  MARKET: 'MARKET',
  STRATEGIC: 'STRATEGIC',
  OPERATIONAL: 'OPERATIONAL',
} as const;
export type DemandType = typeof DemandType[keyof typeof DemandType];

// Connection Type
export const ConnectionType = {
  MANAGES: 'MANAGES',
  HOSTS: 'HOSTS',
  INFORMS: 'INFORMS',
  DEPENDS_ON: 'DEPENDS_ON',
} as const;
export type ConnectionType = typeof ConnectionType[keyof typeof ConnectionType];

// Connection Strength
export const ConnectionStrength = {
  STRONG: 'STRONG',
  WEAK: 'WEAK',
} as const;
export type ConnectionStrength = typeof ConnectionStrength[keyof typeof ConnectionStrength];

// Network View Mode
export const NetworkViewMode = {
  NATURAL_FLOW: 'NATURAL_FLOW',
  STRATEGIC_CLUSTERS: 'STRATEGIC_CLUSTERS',
  PORTFOLIO_GROUPS: 'PORTFOLIO_GROUPS',
  EXECUTION_DENSITY: 'EXECUTION_DENSITY',
} as const;
export type NetworkViewMode = typeof NetworkViewMode[keyof typeof NetworkViewMode];

// Force Scale
export const ForceScale = {
  LOOSE: 'LOOSE',
  TENSE: 'TENSE',
} as const;
export type ForceScale = typeof ForceScale[keyof typeof ForceScale];

// Legacy: Tier (Governance Level) - Deprecated, use Group instead
/** @deprecated Use Group interface instead */
export interface Tier {
  id: string;
  name: GovernanceTier;
  order: number; // 1, 2, 3
  color: string; // hex code
  icon: string; // diamond variant
}

// Card Metadata (Type-specific fields)
export interface CardMetadata {
  // TEAM cards
  members?: string[];
  teamType?: TeamType;

  // RITUAL cards
  frequency?: Frequency;
  attendees?: string[];

  // DEMAND cards
  originGroupId?: string; // Renamed from originTier
  demandType?: DemandType;
}

// Card (Primary Entity)
export interface Card {
  id: string;
  groupId: string; // Changed from tierId - references Group
  category: Category;
  type: CardType;
  title: string;
  description?: string;
  metadata: CardMetadata;
  createdAt: Date;
  updatedAt: Date;
}

// Connection Direction
export const ConnectionDirection = {
  SOURCE_TO_TARGET: 'SOURCE_TO_TARGET', // A -> B
  TARGET_TO_SOURCE: 'TARGET_TO_SOURCE', // A <- B
  BIDIRECTIONAL: 'BIDIRECTIONAL',       // A <-> B
  NEUTRAL: 'NEUTRAL',                   // A - B
} as const;
export type ConnectionDirection = typeof ConnectionDirection[keyof typeof ConnectionDirection];

// Connection (Primary Relationship)
export interface Connection {
  id: string;
  sourceCardId: string;
  targetCardId: string;
  direction: ConnectionDirection;
  type?: ConnectionType;
  description?: string;
  strength?: ConnectionStrength;
  createdAt: Date;
}

// Network Metrics
export interface NetworkMetrics {
  clustering: number; // 0.000-1.000
  avgPath: number; // X.XX
  density: 'Low' | 'Medium' | 'Medium-High' | 'High';
  criticality: 'Stable' | 'Volatile' | 'Critical';
}

// Result type for operations that can fail
export type Result<T, E = Error> =
  | { success: true; data: T }
  | { success: false; error: E };

// Helper type for group hierarchy
export interface GroupWithChildren extends Group {
  children: GroupWithChildren[];
  level: number; // Nesting level (0 = root, 1 = child, etc.)
}

// Migration helper type
export interface TierToGroupMigration {
  oldTierId: string;
  newGroupId: string;
  tierName: GovernanceTier;
}
