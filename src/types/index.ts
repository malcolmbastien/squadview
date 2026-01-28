/**
 * Core type definitions for SquadView
 * Based on PRD specifications
 */

// Governance Tier Enum
export enum GovernanceTier {
  STRATEGIC = 'STRATEGIC',
  PORTFOLIO = 'PORTFOLIO',
  TEAM = 'TEAM',
}

// Category Enum
export enum Category {
  SOURCES_OF_DEMAND = 'SOURCES_OF_DEMAND',
  TEAMS_UNITS = 'TEAMS_UNITS',
  RITUALS_MEETINGS = 'RITUALS_MEETINGS',
  DELIVERY_BOARDS = 'DELIVERY_BOARDS',
}

// Card Type Enum
export enum CardType {
  DEMAND = 'DEMAND',
  TEAM = 'TEAM',
  RITUAL = 'RITUAL',
  WORK = 'WORK',
}

// Team Type Enum
export enum TeamType {
  STREAM_ALIGNED = 'STREAM_ALIGNED',
  ENABLING = 'ENABLING',
  PLATFORM = 'PLATFORM',
  COMPLICATED_SUBSYSTEM = 'COMPLICATED_SUBSYSTEM',
}

// Frequency Enum for Rituals
export enum Frequency {
  DAILY = 'DAILY',
  BI_WEEKLY = 'BI_WEEKLY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  AD_HOC = 'AD_HOC',
}

// Demand Type Enum
export enum DemandType {
  REGULATORY = 'REGULATORY',
  MARKET = 'MARKET',
  STRATEGIC = 'STRATEGIC',
  OPERATIONAL = 'OPERATIONAL',
}

// Work Status Enum
export enum WorkStatus {
  ACTIVE = 'ACTIVE',
  PLANNED = 'PLANNED',
  ARCHIVED = 'ARCHIVED',
}

// Connection Strength Enum
export enum ConnectionStrength {
  STRONG = 'STRONG',
  WEAK = 'WEAK',
}

// Connection Type Enum
export enum ConnectionType {
  ATTENDS = 'ATTENDS',
  HOSTED_BY = 'HOSTED_BY',
  INFORMS = 'INFORMS',
  INFORMED_BY = 'INFORMED_BY',
  DEPENDS_ON = 'DEPENDS_ON',
  REQUIRED_BY = 'REQUIRED_BY',
  MANAGES = 'MANAGES',
  MANAGED_BY = 'MANAGED_BY',
}

// Tier (Governance Level)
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
  originTier?: string;
  demandType?: DemandType;
  
  // WORK cards
  boardType?: string;
  status?: WorkStatus;
}

// Card (Primary Entity)
export interface Card {
  id: string;
  tierId: string;
  category: Category;
  type: CardType;
  title: string;
  description?: string;
  metadata: CardMetadata;
  createdAt: Date;
  updatedAt: Date;
}

// Connection (Bidirectional Relationship)
export interface Connection {
  id: string;
  sourceCardId: string;
  targetCardId: string;
  strength: ConnectionStrength;
  type: ConnectionType;
  createdAt: Date;
}

// Connection with inverse relationship info
export interface ConnectionWithInverse extends Connection {
  inverseType: ConnectionType;
}

// Network View Mode
export enum NetworkViewMode {
  NATURAL_FLOW = 'NATURAL_FLOW',
  STRATEGIC_CLUSTERS = 'STRATEGIC_CLUSTERS',
  PORTFOLIO_GROUPS = 'PORTFOLIO_GROUPS',
  EXECUTION_DENSITY = 'EXECUTION_DENSITY',
}

// Force Scale
export enum ForceScale {
  LOOSE = 'LOOSE',
  TENSE = 'TENSE',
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
