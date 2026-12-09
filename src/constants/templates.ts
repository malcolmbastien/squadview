/**
 * Built-in starter models. Each template is a versioned ExportPayload, so the
 * same parseImport()/applyImport() path is used for templates and manual JSON
 * imports. All dates are fixed at module load to keep the catalog stable.
 */

import {
  Category,
  CardType,
  ConnectionDirection,
  ConnectionType,
  DemandType,
  Frequency,
  SystemType,
} from '@/types';
import type { Card, Connection, Group } from '@/types';
import { EXPORT_VERSION } from '@/utils/dataPortability';
import type { ExportPayload } from '@/utils/dataPortability';

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  payload: ExportPayload;
}

const TEMPLATE_TIMESTAMPS = {
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};
const EXPORTED_AT = new Date('2026-01-01T00:00:00Z').toISOString();

/** Builds a payload with the exact shape produced by exportData(). */
function toPayload(
  groups: Group[],
  cards: Card[],
  connections: Connection[],
): ExportPayload {
  return {
    version: EXPORT_VERSION,
    exportedAt: EXPORTED_AT,
    groups,
    cards,
    connections,
    nodePositions: {},
    isDarkMode: false,
  };
}

const teamTopologiesGroups: Group[] = [
  {
    id: 'tt-root',
    name: 'Engineering Organization',
    color: '#6366f1',
    order: 0,
    description: 'Top-level ownership for the Team Topologies starter model',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-stream',
    name: 'Stream-Aligned Teams',
    color: '#14b8a6',
    order: 1,
    parentId: 'tt-root',
    description: 'Long-lived teams aligned to a value stream',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-enabling',
    name: 'Enabling Teams',
    color: '#f59e0b',
    order: 2,
    parentId: 'tt-root',
    description: 'Specialists who help stream teams build capability',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-platform',
    name: 'Platform Teams',
    color: '#8b5cf6',
    order: 3,
    parentId: 'tt-root',
    description: 'Teams providing self-service internal products',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-complex',
    name: 'Complicated-Subsystem Teams',
    color: '#64748b',
    order: 4,
    parentId: 'tt-root',
    description: 'Teams owning systems that need deep specialist knowledge',
    ...TEMPLATE_TIMESTAMPS,
  },
];

const teamTopologiesCards: Card[] = [
  {
    id: 'tt-demand-market',
    groupId: 'tt-root',
    category: Category.SOURCES_OF_DEMAND,
    type: CardType.DEMAND,
    title: 'Customer Requests',
    description: 'Feedback and needs coming directly from customers',
    metadata: { demandType: DemandType.MARKET },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-stream-checkout',
    groupId: 'tt-stream',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Checkout Stream Team',
    description: 'Owns the customer checkout experience end to end',
    metadata: {
      members: ['Alice', 'Ben', 'Carla'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-stream-onboarding',
    groupId: 'tt-stream',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Onboarding Stream Team',
    description: 'Owns activation and first-use journeys',
    metadata: {
      members: ['Dara', 'Eli', 'Farah'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-enabling-cloud',
    groupId: 'tt-enabling',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Cloud Enablement Team',
    description: 'Coaches stream teams on cloud operating practices',
    metadata: {
      members: ['Gina', 'Hugo'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-platform-core',
    groupId: 'tt-platform',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Core Platform Team',
    description: 'Provides deployment, identity and observability services',
    metadata: {
      members: ['Iris', 'Jonas', 'Kim'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-complex-payments',
    groupId: 'tt-complex',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Payments Engine Team',
    description: 'Owns the payments ledger and settlement subsystem',
    metadata: {
      members: ['Liam', 'Mina'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-system-platform',
    groupId: 'tt-platform',
    category: Category.SYSTEMS_PLATFORMS,
    type: CardType.SYSTEM,
    title: 'Internal Developer Platform',
    description: 'Self-service deployment, identity and observability',
    metadata: {
      systemType: SystemType.PLATFORM,
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-ritual-architecture',
    groupId: 'tt-root',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'Architecture Guild',
    description: 'Forum for cross-team technical decisions',
    metadata: {
      frequency: Frequency.BI_WEEKLY,
      attendees: ['Tech Leads', 'Platform Team', 'Enabling Team'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'tt-work-deploy',
    groupId: 'tt-root',
    category: Category.DELIVERY_BOARDS,
    type: CardType.WORK,
    title: 'Deployment Board',
    description: 'Shared view of changes moving to production',
    metadata: { boardType: 'Kanban', wipLimit: 5 },
    ...TEMPLATE_TIMESTAMPS,
  },
];

const teamTopologiesConnections: Connection[] = [
  {
    id: 'tt-c1',
    sourceCardId: 'tt-demand-market',
    targetCardId: 'tt-stream-checkout',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Customer feedback scopes the checkout stream',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c2',
    sourceCardId: 'tt-demand-market',
    targetCardId: 'tt-stream-onboarding',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Customer feedback scopes the onboarding stream',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c3',
    sourceCardId: 'tt-enabling-cloud',
    targetCardId: 'tt-stream-checkout',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.HOSTS,
    description: 'Enabling coaches the checkout team',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c4',
    sourceCardId: 'tt-platform-core',
    targetCardId: 'tt-stream-checkout',
    direction: ConnectionDirection.NEUTRAL,
    type: ConnectionType.DEPENDS_ON,
    description: 'Checkout consumes self-service platform APIs',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c5',
    sourceCardId: 'tt-platform-core',
    targetCardId: 'tt-stream-onboarding',
    direction: ConnectionDirection.NEUTRAL,
    type: ConnectionType.DEPENDS_ON,
    description: 'Onboarding consumes self-service platform APIs',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c6',
    sourceCardId: 'tt-complex-payments',
    targetCardId: 'tt-enabling-cloud',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.INFORMS,
    description: 'Shared payments domain expertise',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c7',
    sourceCardId: 'tt-stream-checkout',
    targetCardId: 'tt-ritual-architecture',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Brings architectural decisions to the guild',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c8',
    sourceCardId: 'tt-stream-onboarding',
    targetCardId: 'tt-work-deploy',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.MANAGES,
    description: 'Ships work through the deployment board',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c9',
    sourceCardId: 'tt-platform-core',
    targetCardId: 'tt-system-platform',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.OWNS,
    description: 'Owns the internal developer platform',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c10',
    sourceCardId: 'tt-stream-checkout',
    targetCardId: 'tt-system-platform',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.USES,
    description: 'Consumes self-service deployment',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'tt-c11',
    sourceCardId: 'tt-stream-onboarding',
    targetCardId: 'tt-system-platform',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.USES,
    description: 'Consumes self-service deployment',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
];

const flightLevelsGroups: Group[] = [
  {
    id: 'fl-l3',
    name: 'Level 3 – Strategy',
    color: '#0ea5e9',
    order: 0,
    description: 'Setting direction and adapting the organization',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-l2',
    name: 'Level 2 – Coordination',
    color: '#ec4899',
    order: 1,
    parentId: 'fl-l3',
    description: 'Translating strategy into coordinated initiatives',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-l1',
    name: 'Level 1 – Delivery',
    color: '#14b8a6',
    order: 2,
    parentId: 'fl-l2',
    description: 'Building and shipping customer value',
    ...TEMPLATE_TIMESTAMPS,
  },
];

const flightLevelsCards: Card[] = [
  {
    id: 'fl-demand-market',
    groupId: 'fl-l3',
    category: Category.SOURCES_OF_DEMAND,
    type: CardType.DEMAND,
    title: 'Market & Regulatory Demand',
    description: 'External expectations that shape strategic direction',
    metadata: { demandType: DemandType.REGULATORY },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-team-portfolio',
    groupId: 'fl-l3',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Strategy Team',
    description: 'Owns portfolio-level decision making',
    metadata: {
      members: ['CEO', 'CFO', 'Head of Product'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-ritual-strategy',
    groupId: 'fl-l3',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'Strategy Review',
    description: 'Quarterly review of direction and results',
    metadata: {
      frequency: Frequency.QUARTERLY,
      attendees: ['Executive Team', 'Business Unit Leads'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-demand-initiatives',
    groupId: 'fl-l2',
    category: Category.SOURCES_OF_DEMAND,
    type: CardType.DEMAND,
    title: 'Funding Initiatives',
    description: 'Strategic initiatives competing for investment',
    metadata: { demandType: DemandType.STRATEGIC },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-team-program',
    groupId: 'fl-l2',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Program Coordination Team',
    description: 'Aligns initiatives across delivery teams',
    metadata: {
      members: ['Program Manager', 'Architects'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-ritual-sync',
    groupId: 'fl-l2',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'Cross-Level Sync',
    description: 'Keeps coordination and delivery in step',
    metadata: {
      frequency: Frequency.BI_WEEKLY,
      attendees: ['Program Manager', 'Team Leads'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-team-delivery',
    groupId: 'fl-l1',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Delivery Team',
    description: 'Builds and validates customer-facing changes',
    metadata: {
      members: ['Developer', 'Tester', 'Product Owner'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-board-delivery',
    groupId: 'fl-l1',
    category: Category.DELIVERY_BOARDS,
    type: CardType.WORK,
    title: 'Delivery Board',
    description: 'Visualizes the team’s flow of work',
    metadata: { boardType: 'Sprint Kanban', wipLimit: 8 },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'fl-work-feature',
    groupId: 'fl-l1',
    category: Category.WORK_ITEMS,
    type: CardType.WORK_ITEM,
    title: 'Customer Journey Story',
    description: 'A representative item flowing through delivery',
    metadata: { status: 'Ready' },
    ...TEMPLATE_TIMESTAMPS,
  },
];

const flightLevelsConnections: Connection[] = [
  {
    id: 'fl-c1',
    sourceCardId: 'fl-demand-market',
    targetCardId: 'fl-team-portfolio',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'External demand informs the strategy team',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c2',
    sourceCardId: 'fl-team-portfolio',
    targetCardId: 'fl-ritual-strategy',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.MANAGES,
    description: 'Strategy team runs the strategy review',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c3',
    sourceCardId: 'fl-ritual-strategy',
    targetCardId: 'fl-demand-initiatives',
    direction: ConnectionDirection.NEUTRAL,
    type: ConnectionType.INFORMS,
    description: 'Strategy priorities become funding initiatives',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c4',
    sourceCardId: 'fl-demand-initiatives',
    targetCardId: 'fl-team-program',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Initiatives are coordinated by the program team',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c5',
    sourceCardId: 'fl-team-program',
    targetCardId: 'fl-ritual-sync',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.MANAGES,
    description: 'Program team facilitates cross-level sync',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c6',
    sourceCardId: 'fl-team-program',
    targetCardId: 'fl-team-delivery',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Coordination sets boundaries for delivery',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c7',
    sourceCardId: 'fl-team-delivery',
    targetCardId: 'fl-board-delivery',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.MANAGES,
    description: 'Delivery team manages its board',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'fl-c8',
    sourceCardId: 'fl-board-delivery',
    targetCardId: 'fl-work-feature',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.HOSTS,
    description: 'Board carries the work item through flow',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
];

const safeGroups: Group[] = [
  {
    id: 'safe-portfolio',
    name: 'Portfolio',
    color: '#6366f1',
    order: 0,
    description: 'Lean portfolio governance and epic ownership',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-program',
    name: 'Program (ART)',
    color: '#0ea5e9',
    order: 1,
    parentId: 'safe-portfolio',
    description: 'Agile Release Train coordinating value delivery',
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-team',
    name: 'Agile Teams',
    color: '#14b8a6',
    order: 2,
    parentId: 'safe-program',
    description: 'Cross-functional teams delivering increments',
    ...TEMPLATE_TIMESTAMPS,
  },
];

const safeCards: Card[] = [
  {
    id: 'safe-demand-vision',
    groupId: 'safe-portfolio',
    category: Category.SOURCES_OF_DEMAND,
    type: CardType.DEMAND,
    title: 'Portfolio Vision',
    description: 'Strategic themes and long-term direction',
    metadata: { demandType: DemandType.STRATEGIC },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-team-epic',
    groupId: 'safe-portfolio',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Epic Owners',
    description: 'Stewards portfolio epics and funding decisions',
    metadata: {
      members: ['Product Management', 'Enterprise Architects'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-ritual-pi-planning',
    groupId: 'safe-portfolio',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'PI Planning',
    description: 'Quarterly planning across the release train',
    metadata: {
      frequency: Frequency.QUARTERLY,
      attendees: ['Product Management', 'System Architects', 'RTE', 'Teams'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-demand-features',
    groupId: 'safe-program',
    category: Category.SOURCES_OF_DEMAND,
    type: CardType.DEMAND,
    title: 'Feature Intake',
    description: 'Customer and market demand entering the ART',
    metadata: { demandType: DemandType.MARKET },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-team-art',
    groupId: 'safe-program',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Agile Release Train',
    description: 'Organizes teams around a shared cadence and goal',
    metadata: {
      members: ['Release Train Engineer', 'Product Owner', 'System Architect'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-ritual-scrum-of-scrums',
    groupId: 'safe-program',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'Scrum of Scrums',
    description: 'Weekly synchronization across agile teams',
    metadata: {
      frequency: Frequency.WEEKLY,
      attendees: ['Scrum Masters', 'Product Owners'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-board-art',
    groupId: 'safe-program',
    category: Category.DELIVERY_BOARDS,
    type: CardType.WORK,
    title: 'ART Kanban',
    description: 'Visualizes features moving through the program',
    metadata: { boardType: 'SAFe Kanban', wipLimit: 12 },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-team-squad',
    groupId: 'safe-team',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title: 'Squad Alpha',
    description: 'Cross-functional team building customer features',
    metadata: {
      members: ['Developer', 'Tester', 'Product Owner'],
    },
    ...TEMPLATE_TIMESTAMPS,
  },
  {
    id: 'safe-work-feature',
    groupId: 'safe-team',
    category: Category.WORK_ITEMS,
    type: CardType.WORK_ITEM,
    title: 'Feature: Checkout Redesign',
    description: 'A representative feature delivered by Squad Alpha',
    metadata: { status: 'In Progress' },
    ...TEMPLATE_TIMESTAMPS,
  },
];

const safeConnections: Connection[] = [
  {
    id: 'safe-c1',
    sourceCardId: 'safe-demand-vision',
    targetCardId: 'safe-team-epic',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Portfolio vision shapes epics',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c2',
    sourceCardId: 'safe-team-epic',
    targetCardId: 'safe-ritual-pi-planning',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.MANAGES,
    description: 'Epic owners prepare and steer PI Planning',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c3',
    sourceCardId: 'safe-ritual-pi-planning',
    targetCardId: 'safe-demand-features',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Planning turns vision into feature intake',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c4',
    sourceCardId: 'safe-demand-features',
    targetCardId: 'safe-team-art',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.INFORMS,
    description: 'Features are pulled into the release train',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c5',
    sourceCardId: 'safe-team-art',
    targetCardId: 'safe-ritual-scrum-of-scrums',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.MANAGES,
    description: 'ART coordinates through Scrum of Scrums',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c6',
    sourceCardId: 'safe-team-art',
    targetCardId: 'safe-team-squad',
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type: ConnectionType.MANAGES,
    description: 'ART aligns squads on a shared mission',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c7',
    sourceCardId: 'safe-team-squad',
    targetCardId: 'safe-board-art',
    direction: ConnectionDirection.NEUTRAL,
    type: ConnectionType.DEPENDS_ON,
    description: 'Squad tracks features on the ART board',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  {
    id: 'safe-c8',
    sourceCardId: 'safe-board-art',
    targetCardId: 'safe-work-feature',
    direction: ConnectionDirection.BIDIRECTIONAL,
    type: ConnectionType.HOSTS,
    description: 'ART board carries the feature through flow',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
];

/**
 * Catalog of starters shown by the "New from template" picker. Payloads use
 * the same schema as exportData(), so validation and seeding are shared.
 */
export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'team-topologies',
    name: 'Team Topologies',
    description:
      'Stream-aligned, enabling, platform and complicated-subsystem teams with the connections that let them collaborate.',
    payload: toPayload(
      teamTopologiesGroups,
      teamTopologiesCards,
      teamTopologiesConnections,
    ),
  },
  {
    id: 'flight-levels',
    name: 'Flight Levels',
    description:
      'Three governance levels — strategy, coordination and delivery — with demand, rituals, teams and boards wired together.',
    payload: toPayload(
      flightLevelsGroups,
      flightLevelsCards,
      flightLevelsConnections,
    ),
  },
  {
    id: 'safe',
    name: 'SAFe',
    description:
      'Portfolio, program (ART) and agile team layers with PI Planning, Scrum of Scrums and a shared feature board.',
    payload: toPayload(safeGroups, safeCards, safeConnections),
  },
];
