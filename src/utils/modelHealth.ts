/**
 * Pure, side-effect-free analysis of the organizational model.
 *
 * All relationship checks treat connections as undirected links: the app
 * stores inverse relationships for bidirectional links, and direction is not
 * part of the "is this card owned / fed / sourced?" question.
 */

import {
  CardType,
  Category,
  SystemOwnership,
} from '@/types';
import type { Card, Connection, Group } from '@/types';
import {
  consumerTeams,
  ownedSystems,
  ownerTeams,
} from '@/utils/systemOwnership';

export interface HealthFinding {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  cardIds: string[];
  groupIds: string[];
}

/** Undirected neighbours, restricted to cards that actually exist. */
function buildNeighbours(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): Map<string, Set<string>> {
  const neighbours = new Map<string, Set<string>>();
  cards.forEach((_card, id) => neighbours.set(id, new Set<string>()));

  connections.forEach((connection) => {
    // Self-loops are reported separately and must not count as a relationship.
    if (connection.sourceCardId === connection.targetCardId) return;
    neighbours.get(connection.sourceCardId)?.add(connection.targetCardId);
    neighbours.get(connection.targetCardId)?.add(connection.sourceCardId);
  });

  return neighbours;
}

function hasNeighbourOfType(
  cardId: string,
  type: CardType,
  cards: Map<string, Card>,
  neighbours: Map<string, Set<string>>
): boolean {
  const adjacent = neighbours.get(cardId);
  if (!adjacent) return false;
  for (const neighbourId of adjacent) {
    if (cards.get(neighbourId)?.type === type) return true;
  }
  return false;
}

function isDeliveryBoard(card: Card): boolean {
  return (
    card.type === CardType.WORK ||
    (card.category === Category.DELIVERY_BOARDS && card.type !== CardType.WORK_ITEM)
  );
}

/** One finding per distinct cycle, with the cycle path (closing node omitted). */
function findGroupCycles(groups: Map<string, Group>): string[][] {
  const cycles: string[][] = [];
  const reported = new Set<string>();

  groups.forEach((group) => {
    const path: string[] = [];
    const position = new Map<string, number>();
    let current: Group | undefined = group;

    while (current) {
      const start = position.get(current.id);
      if (start !== undefined) {
        const cycle = path.slice(start);
        const key = [...cycle].sort().join('|');
        if (!reported.has(key)) {
          reported.add(key);
          cycles.push(cycle);
        }
        break;
      }

      position.set(current.id, path.length);
      path.push(current.id);
      current = current.parentId ? groups.get(current.parentId) : undefined;
    }
  });

  return cycles;
}

function groupName(groups: Map<string, Group>, id: string): string {
  return groups.get(id)?.name ?? id;
}

export function analyzeModelHealth(
  cards: Map<string, Card>,
  connections: Map<string, Connection>,
  groups: Map<string, Group>
): HealthFinding[] {
  const findings: HealthFinding[] = [];
  const neighbours = buildNeighbours(cards, connections);

  cards.forEach((card) => {
    if (
      card.type === CardType.DEMAND &&
      !hasNeighbourOfType(card.id, CardType.TEAM, cards, neighbours)
    ) {
      findings.push({
        id: `unowned-demand:${card.id}`,
        severity: 'warning',
        message: `Demand "${card.title}" has no connection to a team, so it has no owner.`,
        cardIds: [card.id],
        groupIds: [],
      });
    }

    if (
      card.type === CardType.TEAM &&
      !hasNeighbourOfType(card.id, CardType.DEMAND, cards, neighbours)
    ) {
      findings.push({
        id: `no-demand-source:${card.id}`,
        severity: 'warning',
        message: `Team "${card.title}" has no connection to a demand source.`,
        cardIds: [card.id],
        groupIds: [],
      });
    }

    if (card.type === CardType.RITUAL) {
      const attendees = card.metadata.attendees;
      const frequency = card.metadata.frequency;
      const missingAttendees = !Array.isArray(attendees) || attendees.length === 0;
      const missingFrequency = typeof frequency !== 'string' || frequency.trim() === '';

      if (missingAttendees || missingFrequency) {
        const missing = [
          missingAttendees ? 'attendees' : '',
          missingFrequency ? 'frequency' : '',
        ].filter(Boolean);
        findings.push({
          id: `ritual-incomplete:${card.id}`,
          severity: 'warning',
          message: `Ritual "${card.title}" is missing ${missing.join(' and ')}.`,
          cardIds: [card.id],
          groupIds: [],
        });
      }
    }

    if (
      isDeliveryBoard(card) &&
      !hasNeighbourOfType(card.id, CardType.TEAM, cards, neighbours)
    ) {
      findings.push({
        id: `board-unfed:${card.id}`,
        severity: 'warning',
        message: `Delivery board "${card.title}" is not fed by a team.`,
        cardIds: [card.id],
        groupIds: [],
      });
    }

    if (card.category === Category.SYSTEMS_PLATFORMS) {
      const owners = ownerTeams(card.id, cards, connections.values());
      const consumers = consumerTeams(card.id, cards, connections.values());
      const external =
        card.metadata.ownershipScope === SystemOwnership.EXTERNAL;

      if (owners.length === 0) {
        findings.push({
          id: `system-unowned:${card.id}`,
          severity: external ? 'warning' : 'error',
          message: external
            ? `External system "${card.title}" has no accountable internal team.`
            : `System "${card.title}" has no owning team.`,
          cardIds: [card.id],
          groupIds: [],
        });
      } else if (owners.length > 1) {
        findings.push({
          id: `system-multi-owner:${card.id}`,
          severity: 'error',
          message: `System "${card.title}" has ${owners.length} owners; assign one accountable team.`,
          cardIds: [card.id, ...owners.map((owner) => owner.id)],
          groupIds: [],
        });
      }

      if (consumers.length === 0) {
        findings.push({
          id: `system-no-consumers:${card.id}`,
          severity: 'warning',
          message: `System "${card.title}" has no consuming teams.`,
          cardIds: [card.id],
          groupIds: [],
        });
      } else if (consumers.length >= 3) {
        findings.push({
          id: `system-high-fan-in:${card.id}`,
          severity: 'warning',
          message: `System "${card.title}" is used by ${consumers.length} teams; review its criticality and support model.`,
          cardIds: [card.id, ...consumers.map((team) => team.id)],
          groupIds: [],
        });
      }
    }

    if (card.type === CardType.TEAM) {
      const systems = ownedSystems(card.id, cards, connections.values());
      if (systems.length > 3) {
        findings.push({
          id: `team-system-overload:${card.id}`,
          severity: 'warning',
          message: `Team "${card.title}" owns ${systems.length} systems; review cognitive load and ownership boundaries.`,
          cardIds: [card.id, ...systems.map((system) => system.id)],
          groupIds: [],
        });
      }
    }

    if (!groups.has(card.groupId)) {
      findings.push({
        id: `orphan-card:${card.id}`,
        severity: 'warning',
        message: `Card "${card.title}" belongs to missing group "${card.groupId}".`,
        cardIds: [card.id],
        groupIds: [card.groupId],
      });
    }
  });

  const titles = new Map<string, Card[]>();
  cards.forEach((card) => {
    const key = card.title.trim().toLowerCase();
    const group = titles.get(key) ?? [];
    group.push(card);
    titles.set(key, group);
  });
  titles.forEach((duplicates, key) => {
    if (duplicates.length < 2) return;
    findings.push({
      id: `duplicate-title:${key}`,
      severity: 'warning',
      message: `Duplicate card title "${duplicates[0].title}" is used by ${duplicates.length} cards, which breaks title-based relationship seeding.`,
      cardIds: duplicates.map((card) => card.id),
      groupIds: [],
    });
  });

  findGroupCycles(groups).forEach((cycle) => {
    const names = cycle.map((id) => groupName(groups, id));
    findings.push({
      id: `group-cycle:${[...cycle].sort().join('|')}`,
      severity: 'error',
      message: `Group hierarchy cycle detected: ${[...names, names[0]].join(' → ')}.`,
      cardIds: [],
      groupIds: cycle,
    });
  });

  connections.forEach((connection) => {
    if (connection.sourceCardId !== connection.targetCardId) return;
    const title = cards.get(connection.sourceCardId)?.title ?? connection.sourceCardId;
    findings.push({
      id: `self-loop:${connection.id}`,
      severity: 'error',
      message: `Connection "${connection.id}" is a self-loop on card "${title}".`,
      cardIds: [connection.sourceCardId],
      groupIds: [],
    });
  });

  return findings;
}
