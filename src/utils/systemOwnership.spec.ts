import { describe, expect, it } from 'vitest';
import {
  Category,
  CardType,
  ConnectionDirection,
  ConnectionType,
  type Card,
  type Connection,
} from '@/types';
import {
  consumerTeams,
  isSystem,
  ownedSystems,
  ownerTeams,
  usedSystems,
} from './systemOwnership';

const date = new Date(0);

function card(
  id: string,
  category: Category,
  title: string
): Card {
  return {
    id,
    groupId: 'group-1',
    category,
    type:
      category === Category.SYSTEMS_PLATFORMS
        ? CardType.SYSTEM
        : CardType.TEAM,
    title,
    metadata: {},
    createdAt: date,
    updatedAt: date,
  };
}

function connection(
  id: string,
  sourceCardId: string,
  targetCardId: string,
  type: ConnectionType
): Connection {
  return {
    id,
    sourceCardId,
    targetCardId,
    direction: ConnectionDirection.SOURCE_TO_TARGET,
    type,
    createdAt: date,
  };
}

describe('system ownership helpers', () => {
  const team = card('team-1', Category.TEAMS_UNITS, 'Platform Team');
  const consumer = card('team-2', Category.TEAMS_UNITS, 'Web Team');
  const system = card('system-1', Category.SYSTEMS_PLATFORMS, 'Delivery Platform');
  const cards = new Map([
    [team.id, team],
    [consumer.id, consumer],
    [system.id, system],
  ]);
  const connections = [
    connection('c1', team.id, system.id, ConnectionType.OWNS),
    connection('c2', consumer.id, system.id, ConnectionType.USES),
  ];

  it('finds a system owner', () => {
    expect(ownerTeams(system.id, cards, connections).map((c) => c.title)).toEqual([
      'Platform Team',
    ]);
  });

  it('finds system consumers', () => {
    expect(
      consumerTeams(system.id, cards, connections).map((c) => c.title)
    ).toEqual(['Web Team']);
  });

  it('finds systems a team owns and uses', () => {
    expect(ownedSystems(team.id, cards, connections)).toEqual([system]);
    expect(usedSystems(consumer.id, cards, connections)).toEqual([system]);
  });

  it('ignores non-ownership connections', () => {
    const unrelated = connection(
      'c3',
      consumer.id,
      system.id,
      ConnectionType.DEPENDS_ON
    );
    expect(ownerTeams(system.id, cards, [unrelated])).toEqual([]);
  });

  it('identifies system cards', () => {
    expect(isSystem(system)).toBe(true);
    expect(isSystem(team)).toBe(false);
  });
});
