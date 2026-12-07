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

// Category Type
export const Category = {
  SOURCES_OF_DEMAND: 'SOURCES_OF_DEMAND',
  TEAMS_UNITS: 'TEAMS_UNITS',
  RITUALS_MEETINGS: 'RITUALS_MEETINGS',
  WORK_ITEMS: 'WORK_ITEMS',
  DELIVERY_BOARDS: 'DELIVERY_BOARDS',
  SYSTEMS_PLATFORMS: 'SYSTEMS_PLATFORMS',
} as const;
export type Category = typeof Category[keyof typeof Category];

// Card Type
export const CardType = {
  DEMAND: 'DEMAND',
  TEAM: 'TEAM',
  RITUAL: 'RITUAL',
  WORK_ITEM: 'WORK_ITEM',
  WORK: 'WORK',
  SYSTEM: 'SYSTEM',
} as const;
export type CardType = typeof CardType[keyof typeof CardType];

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
  OWNS: 'OWNS',
  USES: 'USES',
} as const;
export type ConnectionType = typeof ConnectionType[keyof typeof ConnectionType];

// System Types
export const SystemType = {
  PLATFORM: 'PLATFORM',
  APPLICATION: 'APPLICATION',
  DATA_STORE: 'DATA_STORE',
  EXTERNAL_SERVICE: 'EXTERNAL_SERVICE',
  TOOL: 'TOOL',
} as const;
export type SystemType = typeof SystemType[keyof typeof SystemType];

export const SystemLifecycle = {
  PLANNED: 'PLANNED',
  ACTIVE: 'ACTIVE',
  DEPRECATED: 'DEPRECATED',
} as const;
export type SystemLifecycle = typeof SystemLifecycle[keyof typeof SystemLifecycle];

export const SystemCriticality = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;
export type SystemCriticality = typeof SystemCriticality[keyof typeof SystemCriticality];

export const SystemOwnership = {
  INTERNAL: 'INTERNAL',
  EXTERNAL: 'EXTERNAL',
} as const;
export type SystemOwnership = typeof SystemOwnership[keyof typeof SystemOwnership];

export type LayoutMode = "force";

// Card Metadata (Type-specific fields)
export interface CardMetadata {
  // TEAM cards
  members?: string[];
  teamType?: TeamType;

  // RITUAL cards
  frequency?: Frequency;
  attendees?: string[];

  // Ritual brief (RITUAL cards)
  purpose?: string;
  outcome?: string;
  informationNeeded?: string;
  decisions?: string;
  process?: string;

  // DEMAND cards
  originGroupId?: string; // Renamed from originTier
  demandType?: DemandType;

  // WORK / WORK_ITEM cards
  boardType?: string;
  status?: string;
  wipLimit?: number;

  // SYSTEM / PLATFORM cards
  systemType?: SystemType;
  lifecycle?: SystemLifecycle;
  criticality?: SystemCriticality;
  ownershipScope?: SystemOwnership;
  vendor?: string;
  systemBoundary?: string;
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


