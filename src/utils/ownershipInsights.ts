import { Category, ConnectionType, type Card, type Connection, type Group } from '@/types';

import { consumerTeams, ownerTeams } from './systemOwnership';

export interface SystemInsight {
  system: Card;
  owners: Card[];
  consumers: Card[];
  dependenciesOut: Card[];
  dependenciesIn: Card[];
  /** Number of consuming teams. */
  consumerCount: number;
  /** Number of systems this system depends on. */
  dependencyFanOut: number;
  /** Number of systems that depend on this system. */
  dependencyFanIn: number;
  groupName: string;
  groupPath: string;
}

export interface TeamInsight {
  team: Card;
  groupName: string;
  groupPath: string;
  owned: SystemInsight[];
  used: SystemInsight[];
  boundaryCrossings: SystemInsight[];
  ownedCount: number;
  overloaded: boolean;
}

export interface OwnershipInsightModel {
  systems: SystemInsight[];
  teams: TeamInsight[];
}

function buildGroupLookup(groups: Group[]) {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const pathName = (groupId: string | undefined): string => {
    const names: string[] = [];
    let id = groupId;
    while (id) {
      const group = byId.get(id);
      if (!group) break;
      names.unshift(group.name);
      id = group.parentId;
    }
    return names.join(' / ');
  };
  const directName = (groupId: string | undefined): string =>
    (groupId && byId.get(groupId)?.name) || 'No group';
  return { pathName, directName };
}

export function buildOwnershipInsights(
  cards: Map<string, Card>,
  connections: Iterable<Connection>,
  groups: Group[]
): OwnershipInsightModel {
  const connectionList = Array.from(connections);
  const { pathName, directName } = buildGroupLookup(groups);

  const systemCards = Array.from(cards.values())
    .filter((card) => card.category === Category.SYSTEMS_PLATFORMS)
    .sort((a, b) => a.title.localeCompare(b.title));
  const teamCards = Array.from(cards.values())
    .filter((card) => card.category === Category.TEAMS_UNITS)
    .sort((a, b) => a.title.localeCompare(b.title));

  const systemIds = new Set(systemCards.map((system) => system.id));
  const dependenciesOut = new Map<string, Card[]>();
  const dependenciesIn = new Map<string, Card[]>();

  connectionList.forEach((connection) => {
    if (connection.type !== ConnectionType.DEPENDS_ON) return;
    const source = cards.get(connection.sourceCardId);
    const target = cards.get(connection.targetCardId);
    if (!source || !target) return;
    if (!systemIds.has(source.id) || !systemIds.has(target.id)) return;
    dependenciesOut.set(source.id, [
      ...(dependenciesOut.get(source.id) ?? []),
      target,
    ]);
    dependenciesIn.set(target.id, [
      ...(dependenciesIn.get(target.id) ?? []),
      source,
    ]);
  });

  const systems: SystemInsight[] = systemCards.map((system) => {
    const owners = ownerTeams(system.id, cards, connectionList);
    const consumers = consumerTeams(system.id, cards, connectionList);
    const out = dependenciesOut.get(system.id) ?? [];
    const incoming = dependenciesIn.get(system.id) ?? [];
    return {
      system,
      owners,
      consumers,
      dependenciesOut: out,
      dependenciesIn: incoming,
      consumerCount: consumers.length,
      dependencyFanOut: out.length,
      dependencyFanIn: incoming.length,
      groupName: directName(system.groupId),
      groupPath: pathName(system.groupId),
    };
  });

  const teams: TeamInsight[] = teamCards.map((team) => {
    const owned = systems.filter((system) =>
      system.owners.some((owner) => owner.id === team.id)
    );
    const used = systems.filter((system) =>
      system.consumers.some((consumer) => consumer.id === team.id)
    );
    const ownedIds = new Set(owned.map((system) => system.system.id));
    const boundaryCrossings = used.filter(
      (system) => !ownedIds.has(system.system.id)
    );
    return {
      team,
      groupName: directName(team.groupId),
      groupPath: pathName(team.groupId),
      owned,
      used,
      boundaryCrossings,
      ownedCount: owned.length,
      overloaded: owned.length > 3,
    };
  });

  return { systems, teams };
}
