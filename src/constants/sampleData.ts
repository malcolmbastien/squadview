import { Category, CardType, ConnectionDirection, ConnectionType, ConnectionStrength } from '@/types';
import type { Card } from '@/types';
import { DEFAULT_TIERS } from './index';

export interface SampleData {
  cards: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>[];
  connections: {
    sourceTitle: string;
    targetTitle: string;
    direction: ConnectionDirection;
    type?: ConnectionType;
    strength?: ConnectionStrength;
    description?: string;
  }[];
}

export const SAMPLE_DATA: SampleData = {
  cards: [
    // --- STRATEGIC TIER ---
    {
      tierId: DEFAULT_TIERS[0].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Business Strategy",
      description: "New market opportunities",
      metadata: { demandType: "MARKET" },
    },
    {
      tierId: DEFAULT_TIERS[0].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Executive Team",
      description: "C-level leadership team",
      metadata: { members: ["CEO", "CPO", "CTO"], teamType: "STREAM_ALIGNED" },
    },
    {
      tierId: DEFAULT_TIERS[0].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Quarterly Planning",
      description: "Strategic planning session",
      metadata: { frequency: "QUARTERLY", attendees: ["CEO", "CPO", "CTO"] },
    },
    {
      tierId: DEFAULT_TIERS[0].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Strategy Board",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[0].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Strategic Objectives",
      metadata: {},
    },
    // --- PORTFOLIO TIER ---
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "OKRS",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Regulatory",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Business Team",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Platform Team",
      description: "Infrastructure and platform team",
      metadata: { members: ["Platform Lead", "SRE", "Devops"], teamType: "PLATFORM" },
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Business Update",
      metadata: { frequency: "MONTHLY" },
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Portfolio Review",
      metadata: { frequency: "WEEKLY" },
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Portfolio Board",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[1].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Programs",
      metadata: {},
    },
    // --- TEAM TIER ---
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Customer Feedback",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "OKRS (Team)",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Product Roadmap",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Penetration Team",
      description: "API and services team",
      metadata: { members: ["BE Lead", "BE Dev 1", "BE Dev 2"], teamType: "COMPLICATED_SUBSYSTEM" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Services Team",
      description: "UI/UX implementation team",
      metadata: { members: ["FE Lead", "FE Dev 1", "FE Dev 2"], teamType: "STREAM_ALIGNED" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Backlog Review",
      metadata: { frequency: "MONTHLY" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Customer Demo",
      metadata: { frequency: "WEEKLY" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Daily Standup",
      metadata: { frequency: "DAILY" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Gemba",
      metadata: { frequency: "WEEKLY" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Sprint Planning",
      metadata: { frequency: "BI_WEEKLY" },
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Sprint Board",
      description: "Active sprint board",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Bug Fixes",
      metadata: {},
    },
    {
      tierId: DEFAULT_TIERS[2].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Features",
      metadata: {},
    },
  ],
  connections: [
    // Strategic Connections
    { sourceTitle: "Business Strategy", targetTitle: "Executive Team", direction: "TARGET_TO_SOURCE", description: "Sourced from" },
    { sourceTitle: "Business Strategy", targetTitle: "Strategic Objectives", direction: "SOURCE_TO_TARGET", description: "Defines" },
    { sourceTitle: "Executive Team", targetTitle: "Quarterly Planning", direction: "BIDIRECTIONAL", description: "Participates in" },
    { sourceTitle: "Executive Team", targetTitle: "Platform Team", direction: "SOURCE_TO_TARGET", description: "Sponsors" },
    { sourceTitle: "Executive Team", targetTitle: "OKRS", direction: "SOURCE_TO_TARGET", description: "Owns" },
    { sourceTitle: "Quarterly Planning", targetTitle: "Strategy Board", direction: "SOURCE_TO_TARGET", description: "Updates" },
    { sourceTitle: "Strategy Board", targetTitle: "Programs", direction: "SOURCE_TO_TARGET", description: "Tracks" },
    { sourceTitle: "Strategy Board", targetTitle: "Strategic Objectives", direction: "SOURCE_TO_TARGET", description: "Visualizes" },

    // Portfolio Connections
    { sourceTitle: "OKRS", targetTitle: "Platform Team", direction: "SOURCE_TO_TARGET", description: "Guides" },
    { sourceTitle: "Regulatory", targetTitle: "Platform Team", direction: "SOURCE_TO_TARGET", description: "Governs" },
    { sourceTitle: "Business Team", targetTitle: "Business Update", direction: "BIDIRECTIONAL", description: "Presents at" },
    { sourceTitle: "Platform Team", targetTitle: "Portfolio Review", direction: "BIDIRECTIONAL", description: "Reviews at" },
    { sourceTitle: "Platform Team", targetTitle: "OKRS (Team)", direction: "SOURCE_TO_TARGET", description: "Enables" },
    { sourceTitle: "Business Update", targetTitle: "Services Team", direction: "SOURCE_TO_TARGET", description: "Informs" },
    { sourceTitle: "Portfolio Review", targetTitle: "Portfolio Board", direction: "SOURCE_TO_TARGET", description: "Syncs with" },
    { sourceTitle: "Portfolio Board", targetTitle: "Programs", direction: "SOURCE_TO_TARGET", description: "Visualizes" },
    { sourceTitle: "Portfolio Board", targetTitle: "Features", direction: "SOURCE_TO_TARGET", description: "Tracks" },
    { sourceTitle: "Programs", targetTitle: "Strategy Board", direction: "TARGET_TO_SOURCE", description: "Rolls up to" },

    // Team Connections
    { sourceTitle: "Customer Feedback", targetTitle: "Bug Fixes", direction: "SOURCE_TO_TARGET", description: "Identifies" },
    { sourceTitle: "Customer Feedback", targetTitle: "Features", direction: "SOURCE_TO_TARGET", description: "Requests" },
    { sourceTitle: "OKRS (Team)", targetTitle: "Features", direction: "SOURCE_TO_TARGET", description: "Drives" },
    { sourceTitle: "Product Roadmap", targetTitle: "Features", direction: "SOURCE_TO_TARGET", description: "Contains" },
    { sourceTitle: "Penetration Team", targetTitle: "Services Team", direction: "NEUTRAL", description: "Collaborates with" },
    { sourceTitle: "Services Team", targetTitle: "Sprint Board", direction: "SOURCE_TO_TARGET", description: "Updates" },
    { sourceTitle: "Services Team", targetTitle: "Backlog Review", direction: "BIDIRECTIONAL", description: "Attends" },
    { sourceTitle: "Services Team", targetTitle: "Customer Demo", direction: "BIDIRECTIONAL", description: "Presents" },
    { sourceTitle: "Services Team", targetTitle: "Daily Standup", direction: "BIDIRECTIONAL", description: "Syncs" },
    { sourceTitle: "Services Team", targetTitle: "Gemba", direction: "BIDIRECTIONAL", description: "Participates" },
    { sourceTitle: "Services Team", targetTitle: "Sprint Planning", direction: "BIDIRECTIONAL", description: "Plans at" },
    { sourceTitle: "Gemba", targetTitle: "Business Team", direction: "SOURCE_TO_TARGET", description: "Connects to" },
    { sourceTitle: "Sprint Board", targetTitle: "Bug Fixes", direction: "SOURCE_TO_TARGET", description: "Tracks" },
    { sourceTitle: "Sprint Board", targetTitle: "Features", direction: "SOURCE_TO_TARGET", description: "Tracks" },
    { sourceTitle: "Features", targetTitle: "Portfolio Board", direction: "TARGET_TO_SOURCE", description: "Rolls up to" },
  ],
};
