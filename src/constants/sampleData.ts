import { Category, CardType, ConnectionDirection } from '@/types';
import type { Card } from '@/types';

export interface SampleData {
  cards: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>[];
  connections: {
    sourceTitle: string;
    targetTitle: string;
    direction: ConnectionDirection;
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
      metadata: {},
    },
    {
      groupId: "group-executive",
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Board Meeting",
      metadata: { frequency: "QUARTERLY" },
    },
    {
      groupId: "group-executive",
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Market Trends",
      metadata: {},
    },

    // --- SALES & MARKETING ---
    {
      groupId: "group-sales",
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Sales CRM",
      description: "Pipeline management",
      metadata: {},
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
      metadata: {},
    },
    {
      groupId: "group-be",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "API Platform Team",
      metadata: {},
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
      metadata: { frequency: "MONTHLY" },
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
    { sourceTitle: "Market Trends", targetTitle: "C-Suite Leadership", direction: "SOURCE_TO_TARGET", description: "Informs Strategy" },
    { sourceTitle: "C-Suite Leadership", targetTitle: "Board Meeting", direction: "BIDIRECTIONAL", description: "Reports to" },
    { sourceTitle: "Product Roadmap", targetTitle: "Web Team", direction: "SOURCE_TO_TARGET", description: "Guides Development" },
    { sourceTitle: "Product Roadmap", targetTitle: "API Platform Team", direction: "SOURCE_TO_TARGET", description: "Guides Development" },
    { sourceTitle: "User Feedback", targetTitle: "User Research", direction: "SOURCE_TO_TARGET", description: "Triggers" },
    { sourceTitle: "Lead Generation", targetTitle: "Sales CRM", direction: "SOURCE_TO_TARGET", description: "Populates" },
    { sourceTitle: "API Platform Team", targetTitle: "Cloud Infrastructure", direction: "SOURCE_TO_TARGET", description: "Deploys to" },
    { sourceTitle: "Web Team", targetTitle: "Engineering All-Hands", direction: "BIDIRECTIONAL", description: "Participates" },
    { sourceTitle: "API Platform Team", targetTitle: "Engineering All-Hands", direction: "BIDIRECTIONAL", description: "Participates" },
  ],
};
