import {
  Category,
  CardType,
  ConnectionDirection,
  ConnectionType,
} from '@/types';
import type { Card } from '@/types';

export interface SampleData {
  cards: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>[];
  connections: {
    sourceTitle: string;
    targetTitle: string;
    direction: ConnectionDirection;
    type?: ConnectionType;
    description?: string;
  }[];
}

export const SAMPLE_DATA: SampleData = {
  cards: [
    // --- EXECUTIVE ---
    {
      groupId: "group-executive",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "C-Suite Leadership",
      description: "Strategic decision makers",
      metadata: { members: ["CEO", "CFO", "CTO"], teamType: "ENABLING" },
    },
    {
      groupId: "group-executive",
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Board Meeting",
      metadata: {
        frequency: "QUARTERLY",
        attendees: ["CEO", "CFO", "Board"],
        purpose: "Align the organization on strategic direction and portfolio health.",
        outcome: "Decisions on strategy, funding and executive ownership.",
        informationNeeded: "Portfolio metrics, delivery trends, risk register.",
        decisions: "Strategic priorities and investment trade-offs; made by the board.",
        process: "Review metrics, discuss exceptions, decide priorities, record owners.",
      },
    },
    {
      groupId: "group-executive",
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Market Trends",
      metadata: { demandType: "MARKET", originGroupId: "group-executive" },
    },

    // --- SALES & MARKETING ---
    {
      groupId: "group-sales",
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Sales CRM",
      description: "Pipeline management",
      metadata: { boardType: "Kanban", status: "ACTIVE", wipLimit: 5 },
    },
    {
      groupId: "group-sales-ops",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Sales Ops Team",
      metadata: {},
    },
    {
      groupId: "group-marketing",
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Lead Generation",
      metadata: {},
    },

    // --- TECHNOLOGY ---
    {
      groupId: "group-fe",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Web Team",
      metadata: { teamType: "STREAM_ALIGNED", members: ["Frontend Engineers"] },
    },
    {
      groupId: "group-be",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "API Platform Team",
      metadata: { teamType: "PLATFORM", members: ["Backend Engineers"] },
    },
    {
      groupId: "group-platform",
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Cloud Infrastructure",
      metadata: {},
    },
    {
      groupId: "group-engineering",
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Engineering All-Hands",
      metadata: {
        frequency: "MONTHLY",
        attendees: ["Engineering"],
        purpose: "Share progress and reinforce a common direction.",
        outcome: "Shared context and committed follow-up actions.",
        informationNeeded: "Delivery highlights, incidents, roadmap changes.",
        decisions: "Local engineering priorities; made by Engineering leadership.",
        process: "Demo, metrics, open discussion, action items.",
      },
    },

    // --- PRODUCT ---
    {
      groupId: "group-ux",
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "User Research",
      metadata: {},
    },
    {
      groupId: "group-pm",
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Product Roadmap",
      metadata: {},
    },
    {
      groupId: "group-product",
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "User Feedback",
      metadata: {},
    },
  ],
  connections: [
    { sourceTitle: "Market Trends", targetTitle: "C-Suite Leadership", direction: "SOURCE_TO_TARGET", type: ConnectionType.INFORMS, description: "Informs Strategy" },
    { sourceTitle: "C-Suite Leadership", targetTitle: "Board Meeting", direction: "BIDIRECTIONAL", type: ConnectionType.HOSTS, description: "Reports to" },
    { sourceTitle: "Product Roadmap", targetTitle: "Web Team", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Guides Development" },
    { sourceTitle: "Product Roadmap", targetTitle: "API Platform Team", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Guides Development" },
    { sourceTitle: "User Feedback", targetTitle: "User Research", direction: "SOURCE_TO_TARGET", type: ConnectionType.INFORMS, description: "Triggers" },
    { sourceTitle: "Lead Generation", targetTitle: "Sales CRM", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Populates" },
    { sourceTitle: "API Platform Team", targetTitle: "Cloud Infrastructure", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Deploys to" },
    { sourceTitle: "Web Team", targetTitle: "Engineering All-Hands", direction: "BIDIRECTIONAL", type: ConnectionType.HOSTS, description: "Participates" },
    { sourceTitle: "API Platform Team", targetTitle: "Engineering All-Hands", direction: "BIDIRECTIONAL", type: ConnectionType.HOSTS, description: "Participates" },
  ],
};
