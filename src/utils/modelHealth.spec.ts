import { describe, expect, it } from 'vitest';

import { CardType, Category, ConnectionDirection, ConnectionType, Frequency, SystemOwnership } from '@/types';
import type { Card, Connection, Group } from '@/types';

import { analyzeModelHealth } from './modelHealth';
import type { HealthFinding } from './modelHealth';

const CATEGORY_BY_TYPE: Record<CardType, Category> = {
  [CardType.DEMAND]: Category.SOURCES_OF_DEMAND,
  [CardType.TEAM]: Category.TEAMS_UNITS,
  [CardType.RITUAL]: Category.RITUALS_MEETINGS,
  [CardType.WORK]: Category.DELIVERY_BOARDS,
  [CardType.WORK_ITEM]: Category.WORK_ITEMS,
  [CardType.SYSTEM]: Category.SYSTEMS_PLATFORMS,
};

function makeCard(id: string, type: CardType, overrides: Partial<Card> = {}): Card {
  return {
    id,
    groupId: 'group-1',
    category: CATEGORY_BY_TYPE[type],
    type,
    title: id,
    metadata: {},
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

function makeConnection(
  id: string,
  sourceCardId: string,
  targetCardId: string,
  direction: ConnectionDirection = ConnectionDirection.BIDIRECTIONAL,
  type?: ConnectionType
): Connection {
  return { id, sourceCardId, targetCardId, direction, type, createdAt: new Date(0) };
}

function makeGroup(id: string, parentId?: string, name = id): Group {
  return {
    id,
    name,
    color: '#000000',
    order: 0,
    parentId,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function analyze(
  cards: Card[],
  connections: Connection[] = [],
  groups: Group[] = [makeGroup('group-1', undefined, 'Group One')]
): HealthFinding[] {
  return analyzeModelHealth(
    new Map(cards.map((card) => [card.id, card])),
    new Map(connections.map((connection) => [connection.id, connection])),
    new Map(groups.map((group) => [group.id, group]))
  );
}

describe('analyzeModelHealth', () => {
  it('returns a clean state for a fully wired model', () => {
    const demand = makeCard('demand', CardType.DEMAND);
    const team = makeCard('team', CardType.TEAM);
    const ritual = makeCard('ritual', CardType.RITUAL, {
      metadata: { attendees: ['alice'], frequency: Frequency.WEEKLY },
    });
    const board = makeCard('board', CardType.WORK);
    const workItem = makeCard('work-item', CardType.WORK_ITEM);

    expect(
      analyze(
        [demand, team, ritual, board, workItem],
        [
          makeConnection('c1', demand.id, team.id),
          makeConnection('c2', team.id, board.id),
        ]
      )
    ).toEqual([]);
  });

  it('flags a demand card with no connection to a team', () => {
    const demand = makeCard('demand', CardType.DEMAND);
    const other = makeCard('other', CardType.WORK_ITEM);

    const findings = analyze(
      [demand, other],
      [makeConnection('c1', demand.id, other.id)]
    );

    expect(findings).toEqual([
      expect.objectContaining({
        id: 'unowned-demand:demand',
        severity: 'warning',
        cardIds: ['demand'],
      }),
    ]);
    expect(findings[0].message).toContain('team');
  });

  it('flags a team card with no connection to any demand card', () => {
    const team = makeCard('team', CardType.TEAM);
    const board = makeCard('board', CardType.WORK);

    const findings = analyze(
      [team, board],
      [makeConnection('c1', team.id, board.id)]
    );

    expect(findings).toEqual([
      expect.objectContaining({
        id: 'no-demand-source:team',
        severity: 'warning',
        cardIds: ['team'],
      }),
    ]);
    expect(findings[0].message).toContain('demand');
  });

  it('flags rituals missing attendees, missing frequency, or both', () => {
    const noAttendees = makeCard('ritual-1', CardType.RITUAL, {
      metadata: { frequency: Frequency.WEEKLY },
    });
    const noFrequency = makeCard('ritual-2', CardType.RITUAL, {
      metadata: { attendees: ['alice'], frequency: '' as unknown as Frequency },
    });
    const neither = makeCard('ritual-3', CardType.RITUAL, {
      metadata: { attendees: [] },
    });

    const findings = analyze([noAttendees, noFrequency, neither]);
    const byId = new Map(findings.map((finding) => [finding.id, finding]));

    expect(byId.get('ritual-incomplete:ritual-1')?.message).toContain('attendees');
    expect(byId.get('ritual-incomplete:ritual-2')?.message).toContain('frequency');
    expect(byId.get('ritual-incomplete:ritual-3')?.message).toContain('attendees');
    expect(byId.get('ritual-incomplete:ritual-3')?.message).toContain('frequency');
  });

  it('flags a delivery board not fed by a team and accepts one that is', () => {
    const board = makeCard('board', CardType.WORK);
    const team = makeCard('team', CardType.TEAM);
    const demand = makeCard('demand', CardType.DEMAND, { title: 'Demand' });

    const unfed = analyze([board, team, demand]);
    expect(unfed.some((finding) => finding.id === 'board-unfed:board')).toBe(true);

    const fed = analyze(
      [board, team, demand],
      [makeConnection('c1', team.id, board.id, ConnectionDirection.SOURCE_TO_TARGET)]
    );
    expect(fed.some((finding) => finding.id === 'board-unfed:board')).toBe(false);
  });

  it('flags a card whose group is missing from the groups map', () => {
    const orphan = makeCard('orphan', CardType.TEAM, { groupId: 'missing-group' });

    const finding = analyze([orphan]).find((item) => item.id === 'orphan-card:orphan');
    expect(finding).toEqual(
      expect.objectContaining({
        id: 'orphan-card:orphan',
        severity: 'warning',
        cardIds: ['orphan'],
        groupIds: ['missing-group'],
      })
    );
  });

  it('flags duplicated card titles once, with all involved card ids', () => {
    const first = makeCard('a', CardType.DEMAND, { title: 'Same Title' });
    const second = makeCard('b', CardType.DEMAND, { title: 'Same Title' });

    const findings = analyze([first, second]).filter((item) =>
      item.id.startsWith('duplicate-title:')
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]).toEqual(
      expect.objectContaining({
        id: 'duplicate-title:same title',
        severity: 'warning',
        cardIds: ['a', 'b'],
      })
    );
  });

  it('flags a cycle in the group hierarchy once', () => {
    const groups = [
      makeGroup('a', 'c', 'Alpha'),
      makeGroup('b', 'a', 'Beta'),
      makeGroup('c', 'b', 'Gamma'),
    ];

    const findings = analyze([], [], groups);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toEqual(
      expect.objectContaining({
        severity: 'error',
        groupIds: expect.arrayContaining(['a', 'b', 'c']),
      })
    );
    expect(findings[0].message).toContain('cycle');
  });

  it('flags a self-parenting group as a cycle', () => {
    const findings = analyze([], [], [makeGroup('a', 'a', 'Alpha')]);

    expect(findings).toEqual([
      expect.objectContaining({ severity: 'error', groupIds: ['a'] }),
    ]);
  });

  it('flags self-loop connections as errors', () => {
    const card = makeCard('a', CardType.DEMAND);

    const findings = analyze([card], [makeConnection('loop', 'a', 'a')]);
    expect(findings).toContainEqual(
      expect.objectContaining({
        id: 'self-loop:loop',
        severity: 'error',
        cardIds: ['a'],
        groupIds: [],
      })
    );
    expect(findings.filter((item) => item.severity === 'error')).toHaveLength(1);
  });

  it('does not count a self-loop as an ownership connection', () => {
    const demand = makeCard('demand', CardType.DEMAND);

    const findings = analyze([demand], [makeConnection('loop', 'demand', 'demand')]);
    expect(findings.map((finding) => finding.id)).toEqual([
      'unowned-demand:demand',
      'self-loop:loop',
    ]);
  });

  it('flags internal systems without an owner', () => {
    const system = makeCard('system', CardType.SYSTEM, {
      metadata: { ownershipScope: SystemOwnership.INTERNAL },
    });

    const findings = analyze([system]);
    expect(findings).toContainEqual(
      expect.objectContaining({
        id: 'system-unowned:system',
        severity: 'error',
      })
    );
  });

  it('warns when an external system has no accountable team', () => {
    const system = makeCard('system', CardType.SYSTEM, {
      metadata: { ownershipScope: SystemOwnership.EXTERNAL },
    });

    const findings = analyze([system]);
    expect(findings).toContainEqual(
      expect.objectContaining({
        id: 'system-unowned:system',
        severity: 'warning',
      })
    );
  });

  it('flags systems with multiple owners', () => {
    const system = makeCard('system', CardType.SYSTEM);
    const teamA = makeCard('team-a', CardType.TEAM);
    const teamB = makeCard('team-b', CardType.TEAM);

    const findings = analyze(
      [system, teamA, teamB],
      [
        makeConnection('own-a', 'team-a', 'system', ConnectionDirection.SOURCE_TO_TARGET, ConnectionType.OWNS),
        makeConnection('own-b', 'team-b', 'system', ConnectionDirection.SOURCE_TO_TARGET, ConnectionType.OWNS),
        makeConnection('use-a', 'team-a', 'system', ConnectionDirection.SOURCE_TO_TARGET, ConnectionType.USES),
      ]
    );

    expect(findings).toContainEqual(
      expect.objectContaining({
        id: 'system-multi-owner:system',
        severity: 'error',
        cardIds: expect.arrayContaining(['system', 'team-a', 'team-b']),
      })
    );
  });

  it('flags orphaned systems and high fan-in systems', () => {
    const system = makeCard('system', CardType.SYSTEM);
    const owner = makeCard('owner', CardType.TEAM);
    const consumers = ['c1', 'c2', 'c3'].map((id) => makeCard(id, CardType.TEAM));

    const findings = analyze(
      [system, owner, ...consumers],
      [
        makeConnection('own', 'owner', 'system', ConnectionDirection.SOURCE_TO_TARGET, ConnectionType.OWNS),
        ...consumers.map((team, index) =>
          makeConnection(
            `use-${index}`,
            team.id,
            'system',
            ConnectionDirection.SOURCE_TO_TARGET,
            ConnectionType.USES
          )
        ),
      ]
    );

    expect(findings).toContainEqual(
      expect.objectContaining({ id: 'system-high-fan-in:system', severity: 'warning' })
    );

    const orphanFindings = analyze(
      [system, owner],
      [makeConnection('own', 'owner', 'system', ConnectionDirection.SOURCE_TO_TARGET, ConnectionType.OWNS)]
    );
    expect(orphanFindings).toContainEqual(
      expect.objectContaining({ id: 'system-no-consumers:system', severity: 'warning' })
    );
  });

  it('warns when a team owns too many systems', () => {
    const team = makeCard('team', CardType.TEAM);
    const systems = ['s1', 's2', 's3', 's4'].map((id) =>
      makeCard(id, CardType.SYSTEM)
    );
    const connections = systems.map((system, index) =>
      makeConnection(
        `own-${index}`,
        'team',
        system.id,
        ConnectionDirection.SOURCE_TO_TARGET,
        ConnectionType.OWNS
      )
    );

    const findings = analyze([team, ...systems], connections);
    expect(findings).toContainEqual(
      expect.objectContaining({ id: 'team-system-overload:team', severity: 'warning' })
    );
  });
});
