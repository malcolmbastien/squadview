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
      groupId: "group-be",
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: "Delivery Platform",
      description: "Shared deployment and runtime platform",
      metadata: {
        systemType: "PLATFORM",
        lifecycle: "ACTIVE",
        criticality: "HIGH",
        ownershipScope: "INTERNAL",
        vendor: "Internal",
        systemBoundary:
          "CI/CD, deployment pipeline, runtime hosting and observability for product teams.",
      },
    },
    {
      groupId: "group-be",
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: "Customer Data Platform",
      description: "Canonical customer profile and event store",
      metadata: {
        systemType: "DATA_STORE",
        lifecycle: "ACTIVE",
        criticality: "HIGH",
        ownershipScope: "INTERNAL",
        vendor: "Internal",
        systemBoundary:
          "Customer profile, consent and interaction events shared across product and sales.",
      },
    },
    {
      groupId: "group-be",
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: "Identity Service",
      description: "Authentication and authorization for customer-facing apps",
      metadata: {
        systemType: "APPLICATION",
        lifecycle: "ACTIVE",
        criticality: "HIGH",
        ownershipScope: "INTERNAL",
        vendor: "Internal",
        systemBoundary:
          "Login, session management, SSO and access tokens used by product teams.",
      },
    },
    {
      groupId: "group-sales-ops",
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: "CRM Platform",
      description: "Commercial CRM used by sales and account teams",
      metadata: {
        systemType: "EXTERNAL_SERVICE",
        lifecycle: "ACTIVE",
        criticality: "HIGH",
        ownershipScope: "EXTERNAL",
        vendor: "Salesforce",
        systemBoundary:
          "Pipeline, account and opportunity data managed by the vendor.",
      },
    },
    {
      groupId: "group-platform",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Data & Insights Team",
      metadata: {
        teamType: "PLATFORM",
        members: ["Analytics Engineers", "Data Analysts"],
      },
    },
    {
      groupId: "group-platform",
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: "Analytics Warehouse",
      description: "Shared reporting and metrics warehouse",
      metadata: {
        systemType: "DATA_STORE",
        lifecycle: "ACTIVE",
        criticality: "MEDIUM",
        ownershipScope: "INTERNAL",
        vendor: "Internal",
        systemBoundary:
          "Curated reporting models and historical metrics for leadership and operations.",
      },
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
    { sourceTitle: "API Platform Team", targetTitle: "Delivery Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.OWNS, description: "Owns the platform" },
    { sourceTitle: "Web Team", targetTitle: "Delivery Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Deploys frontend services" },
    { sourceTitle: "API Platform Team", targetTitle: "Delivery Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Operates the platform" },
    { sourceTitle: "API Platform Team", targetTitle: "Customer Data Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.OWNS, description: "Owns the customer data platform" },
    { sourceTitle: "API Platform Team", targetTitle: "Identity Service", direction: "SOURCE_TO_TARGET", type: ConnectionType.OWNS, description: "Owns identity and access" },
    { sourceTitle: "Sales Ops Team", targetTitle: "CRM Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.OWNS, description: "Accountable for the vendor relationship" },
    { sourceTitle: "Data & Insights Team", targetTitle: "Analytics Warehouse", direction: "SOURCE_TO_TARGET", type: ConnectionType.OWNS, description: "Owns reporting models" },
    { sourceTitle: "Web Team", targetTitle: "Customer Data Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Reads customer profiles" },
    { sourceTitle: "Sales Ops Team", targetTitle: "Customer Data Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Syncs account and contact data" },
    { sourceTitle: "Web Team", targetTitle: "Identity Service", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Authenticates customer sessions" },
    { sourceTitle: "Sales Ops Team", targetTitle: "CRM Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Runs the sales pipeline" },
    { sourceTitle: "C-Suite Leadership", targetTitle: "Analytics Warehouse", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Reviews portfolio metrics" },
    { sourceTitle: "Sales Ops Team", targetTitle: "Analytics Warehouse", direction: "SOURCE_TO_TARGET", type: ConnectionType.USES, description: "Builds operational reporting" },
    { sourceTitle: "Customer Data Platform", targetTitle: "Delivery Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Runs on the shared platform" },
    { sourceTitle: "Identity Service", targetTitle: "Customer Data Platform", direction: "SOURCE_TO_TARGET", type: ConnectionType.DEPENDS_ON, description: "Reads customer identity records" },
  ],
};
