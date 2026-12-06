/** Compute the blast radius of a destructive change without touching stores. */

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import type { Card, Connection, Group } from '@/types';
import { analyzeModelHealth, type HealthFinding } from './modelHealth';
import { calculateCriticality } from './networkMetrics';

export interface Impact {
  affectedCards: number;
  affectedConnections: number;
  newFindings: HealthFinding[];
  criticalityBefore: string;
  criticalityAfter: string;
}

function compare(
  beforeCards: Map<string, Card>,
  beforeConnections: Map<string, Connection>,
  groups: Map<string, Group>,
  afterCards: Map<string, Card>,
  afterConnections: Map<string, Connection>,
  afterGroups: Map<string, Group>
): Impact {
  const beforeFindings = analyzeModelHealth(beforeCards, beforeConnections, groups);
  const afterFindings = analyzeModelHealth(afterCards, afterConnections, afterGroups);
  const known = new Set(beforeFindings.map((finding) => finding.id));
  return {
    affectedCards: beforeCards.size - afterCards.size,
    affectedConnections: beforeConnections.size - afterConnections.size,
    newFindings: afterFindings.filter((finding) => !known.has(finding.id)),
    criticalityBefore: calculateCriticality(beforeCards, beforeConnections),
    criticalityAfter: calculateCriticality(afterCards, afterConnections),
  };
}

function withoutCard(cardId: string) {
  const cards = new Map(useCardStore.getState().cards);
  cards.delete(cardId);
  const connections = new Map(useCardStore.getState().connections);
  for (const [id, conn] of connections) {
    if (conn.sourceCardId === cardId || conn.targetCardId === cardId) connections.delete(id);
  }
  return { cards, connections };
}

export function previewCardDeletion(cardId: string): Impact {
  const originalCards = useCardStore.getState().cards;
  const originalConnections = useCardStore.getState().connections;
  const after = withoutCard(cardId);
  return compare(
    originalCards,
    originalConnections,
    useGroupStore.getState().groups,
    after.cards,
    after.connections,
    useGroupStore.getState().groups
  );
}

export function previewConnectionDeletion(connectionId: string): Impact {
  const originalCards = useCardStore.getState().cards;
  const originalConnections = useCardStore.getState().connections;
  const after = new Map(originalConnections);
  after.delete(connectionId);
  return compare(
    originalCards,
    originalConnections,
    useGroupStore.getState().groups,
    originalCards,
    after,
    useGroupStore.getState().groups
  );
}

export function previewGroupDeletion(groupId: string): Impact {
  const originalCards = useCardStore.getState().cards;
  const originalConnections = useCardStore.getState().connections;
  const originalGroups = useGroupStore.getState().groups;

  const descendants = new Set<string>([groupId]);
  let changed = true;
  while (changed) {
    changed = false;
    originalGroups.forEach((group) => {
      if (group.parentId && descendants.has(group.parentId) && !descendants.has(group.id)) {
        descendants.add(group.id);
        changed = true;
      }
    });
  }

  const afterGroups = new Map(originalGroups);
  descendants.forEach((id) => afterGroups.delete(id));
  const afterCards = new Map(originalCards);
  for (const [id, card] of afterCards) {
    if (descendants.has(card.groupId)) afterCards.delete(id);
  }
  const afterConnections = new Map(originalConnections);
  for (const [id, conn] of afterConnections) {
    if (!afterCards.has(conn.sourceCardId) || !afterCards.has(conn.targetCardId)) {
      afterConnections.delete(id);
    }
  }

  return compare(
    originalCards,
    originalConnections,
    originalGroups,
    afterCards,
    afterConnections,
    afterGroups
  );
}

export function impactDescription(impact: Impact): string {
  const parts = [
    `Removes ${impact.affectedCards} card(s) and ${impact.affectedConnections} connection(s).`,
  ];
  if (impact.criticalityBefore !== impact.criticalityAfter) {
    parts.push(
      `Criticality changes from ${impact.criticalityBefore} to ${impact.criticalityAfter}.`
    );
  }
  return parts.join(' ');
}
