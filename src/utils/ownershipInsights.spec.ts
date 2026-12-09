import { describe, expect, it } from 'vitest';

import {
  CardType,
  Category,
  ConnectionType,
  type Card,
  type Connection,
  type Group,
} from '@/types';

import { buildOwnershipInsights } from './ownershipInsights';

const date = new Date(0);

function makeGroup(id: string, name: string, parentId?: string): Group {
  return {
    id,
    name,
    parentId,
    color: '#000000',
    order: 0,
    createdAt: date,
    updatedAt: date,
  };
}

function makeCard(
  id: string,
  category: Category,
  type: CardType,
  title: string,
  groupId = 'g-engineering',
  metadata: Card['metadata'] = {}
): Card {
  return {
    id,
    groupId,
    category,
    type,
    title,
    metadata,
    createdAt: date,
    updatedAt: date,
  };
}

function makeConnection(
  id: string,
  sourceCardId: string,
  targetCardId: string,
  type: ConnectionType
): Connection {
  return {
    id,
    sourceCardId,
    targetCardId,
    direction: 'SOURCE_TO_TARGET',
    type,
    createdAt: date,
  };
}

function model(
  cards: Card[],
  connections: Connection[],
  groups: Group[] = [
    makeGroup('g-engineering', 'Engineering'),
    makeGroup('g-product', 'Product'),
  ]
) {
  return buildOwnershipInsights(
    new Map(cards.map((card) => [card.id, card])),
    connections,
    groups
  );
}

function team(id: string, title: string, groupId = 'g-engineering') {
  return makeCard(id, Category.TEAMS_UNITS, CardType.TEAM, title, groupId);
}

function system(id: string, title: string, groupId = 'g-engineering') {
  return makeCard(
    id,
    Category.SYSTEMS_PLATFORMS,
    CardType.SYSTEM,
    title,
    groupId,
    { systemType: 'PLATFORM' }
  );
}

describe('buildOwnershipInsights', () => {
  it('summarises owners, consumers and system dependencies', () => {
    const cards = [
      team('t-a', 'Team A'),
      team('t-b', 'Team B'),
      system('s-a', 'System A'),
      system('s-b', 'System B'),
    ];
    const connections = [
      makeConnection('own-a', 't-a', 's-a', ConnectionType.OWNS),
      makeConnection('use-b', 't-b', 's-a', ConnectionType.USES),
      makeConnection('dep-ab', 's-a', 's-b', ConnectionType.DEPENDS_ON),
    ];

    const result = model(cards, connections);
    const a = result.systems.find((item) => item.system.id === 's-a');
    const b = result.systems.find((item) => item.system.id === 's-b');

    expect(a?.owners.map((owner) => owner.id)).toEqual(['t-a']);
    expect(a?.consumers.map((consumer) => consumer.id)).toEqual(['t-b']);
    expect(a?.consumerCount).toBe(1);
    expect(a?.dependencyFanOut).toBe(1);
    expect(a?.dependenciesOut.map((item) => item.id)).toEqual(['s-b']);
    expect(b?.dependencyFanIn).toBe(1);
    expect(b?.dependenciesIn.map((item) => item.id)).toEqual(['s-a']);
  });

  it('summarises team ownership, usage and overload', () => {
    const cards = [
      team('t-a', 'Team A'),
      team('t-b', 'Team B'),
      ...Array.from({ length: 4 }, (_, index) =>
        system(`s-a-${index}`, `A System ${index}`)
      ),
      system('s-b', 'B System'),
    ];
    const connections = [
      ...Array.from({ length: 4 }, (_, index) =>
        makeConnection(`own-${index}`, 't-a', `s-a-${index}`, ConnectionType.OWNS)
      ),
      makeConnection('own-b', 't-b', 's-b', ConnectionType.OWNS),
      makeConnection('use-b', 't-a', 's-b', ConnectionType.USES),
    ];

    const result = model(cards, connections);
    const teamA = result.teams.find((item) => item.team.id === 't-a');

    expect(teamA?.ownedCount).toBe(4);
    expect(teamA?.overloaded).toBe(true);
    expect(teamA?.boundaryCrossings.map((item) => item.system.id)).toEqual([
      's-b',
    ]);
  });

  it('builds group paths for systems and teams', () => {
    const groups = [
      makeGroup('g-tech', 'Technology'),
      makeGroup('g-eng', 'Engineering', 'g-tech'),
    ];
    const cards = [
      team('t-a', 'Team A', 'g-eng'),
      system('s-1', 'One', 'g-eng'),
    ];

    const result = model(cards, [], groups);
    expect(result.systems[0]?.groupPath).toBe('Technology / Engineering');
    expect(result.teams[0]?.groupPath).toBe('Technology / Engineering');
  });
});
