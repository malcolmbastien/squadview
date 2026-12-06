import { describe, it, expect } from 'vitest';
import { Category, CardType, ConnectionDirection } from '@/types';
import type { Card, Connection } from '@/types';
import {
  calculateAveragePathLength,
  calculateClusteringCoefficient,
  calculateCriticality,
  calculateDensity,
} from './networkMetrics';

const card = (id: string): Card => ({
  id,
  groupId: 'group-a',
  category: Category.TEAMS_UNITS,
  type: CardType.TEAM,
  title: id,
  metadata: {},
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

const conn = (
  id: string,
  sourceCardId: string,
  targetCardId: string,
  direction: ConnectionDirection
): Connection => ({ id, sourceCardId, targetCardId, direction, createdAt: new Date(0) });

const graph = (ids: string[], connections: Connection[]) =>
  [
    new Map(ids.map((id) => [id, card(id)])),
    new Map(connections.map((c) => [c.id, c])),
  ] as const;

describe('networkMetrics', () => {
  it('treats bidirectional connections as undirected when computing paths', () => {
    const [cards, connections] = graph(
      ['A', 'B', 'C'],
      [
        conn('1', 'A', 'B', ConnectionDirection.BIDIRECTIONAL),
        conn('2', 'B', 'C', ConnectionDirection.BIDIRECTIONAL),
      ]
    );
    // Distances over all 6 ordered pairs: 1,1,1,2,2,1 = 8 / 6.
    expect(calculateAveragePathLength(cards, connections)).toBeCloseTo(8 / 6);
  });

  it('keeps explicitly one-way connections directed', () => {
    const [cards, connections] = graph(
      ['A', 'B', 'C'],
      [
        conn('1', 'A', 'B', ConnectionDirection.SOURCE_TO_TARGET),
        conn('2', 'B', 'C', ConnectionDirection.SOURCE_TO_TARGET),
      ]
    );
    expect(calculateAveragePathLength(cards, connections)).toBe(Infinity);
  });

  it('reports a fully connected triangle as maximally clustered', () => {
    const [cards, connections] = graph(
      ['A', 'B', 'C'],
      [
        conn('1', 'A', 'B', ConnectionDirection.BIDIRECTIONAL),
        conn('2', 'B', 'C', ConnectionDirection.BIDIRECTIONAL),
        conn('3', 'C', 'A', ConnectionDirection.BIDIRECTIONAL),
      ]
    );
    expect(calculateClusteringCoefficient(cards, connections)).toBeCloseTo(1);
  });

  it('does not collide edge keys when ids contain hyphens', () => {
    const [cards, connections] = graph(
      ['a-b', 'c', 'a', 'b-c'],
      [
        conn('1', 'a-b', 'c', ConnectionDirection.BIDIRECTIONAL),
        conn('2', 'a', 'b-c', ConnectionDirection.BIDIRECTIONAL),
      ]
    );
    // 2 edges out of 6 possible pairs => 0.333 => Medium.
    // A join('-') key would collapse both edges into "a-b-c" => Low.
    expect(calculateDensity(cards, connections)).toBe('Medium');
  });

  it('marks disconnected graphs critical and tiny connected graphs stable', () => {
    const disconnected = graph(
      ['A', 'B', 'C'],
      [conn('1', 'A', 'B', ConnectionDirection.BIDIRECTIONAL)]
    );
    expect(calculateCriticality(...disconnected)).toBe('Critical');

    const pair = graph(
      ['A', 'B'],
      [conn('1', 'A', 'B', ConnectionDirection.BIDIRECTIONAL)]
    );
    expect(calculateCriticality(...pair)).toBe('Stable');
  });
});
