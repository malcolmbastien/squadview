import { describe, expect, it } from 'vitest';

import { Category, ConnectionType } from '@/types';

import { SAMPLE_DATA } from './sampleData';

describe('SAMPLE_DATA', () => {
  const titles = SAMPLE_DATA.cards.map((card) => card.title);
  const titleSet = new Set(titles);

  it('has unique card titles so connections resolve deterministically', () => {
    expect(titleSet.size).toBe(titles.length);
  });

  it('only references cards that exist', () => {
    for (const connection of SAMPLE_DATA.connections) {
      expect(titleSet.has(connection.sourceTitle)).toBe(true);
      expect(titleSet.has(connection.targetTitle)).toBe(true);
    }
  });

  it('has at most one connection between any two cards', () => {
    const pairs = new Set<string>();
    for (const connection of SAMPLE_DATA.connections) {
      const key = [connection.sourceTitle, connection.targetTitle]
        .sort()
        .join('::');
      expect(pairs.has(key)).toBe(false);
      pairs.add(key);
    }
  });

  it('includes a spread of systems and platforms', () => {
    const systems = SAMPLE_DATA.cards.filter(
      (card) => card.category === Category.SYSTEMS_PLATFORMS
    );
    expect(systems.length).toBeGreaterThanOrEqual(4);
    expect(new Set(systems.map((system) => system.metadata.systemType)).size).toBeGreaterThan(1);
  });

  it('gives every system exactly one owner and links consumers', () => {
    const systems = SAMPLE_DATA.cards.filter(
      (card) => card.category === Category.SYSTEMS_PLATFORMS
    );
    const teams = new Set(
      SAMPLE_DATA.cards
        .filter((card) => card.category === Category.TEAMS_UNITS)
        .map((card) => card.title)
    );

    for (const system of systems) {
      const owners = SAMPLE_DATA.connections.filter(
        (connection) =>
          connection.type === ConnectionType.OWNS &&
          (connection.sourceTitle === system.title ||
            connection.targetTitle === system.title)
      );
      const consumers = SAMPLE_DATA.connections.filter(
        (connection) =>
          connection.type === ConnectionType.USES &&
          (connection.sourceTitle === system.title ||
            connection.targetTitle === system.title)
      );

      for (const owner of owners) {
        const other =
          owner.sourceTitle === system.title
            ? owner.targetTitle
            : owner.sourceTitle;
        expect(teams.has(other)).toBe(true);
      }
      for (const consumer of consumers) {
        const other =
          consumer.sourceTitle === system.title
            ? consumer.targetTitle
            : consumer.sourceTitle;
        expect(teams.has(other)).toBe(true);
      }

      expect(owners).toHaveLength(1);
      expect(consumers.length).toBeGreaterThan(0);
    }
  });

  it('connects systems with system-to-system dependencies', () => {
    const systemTitles = new Set(
      SAMPLE_DATA.cards
        .filter((card) => card.category === Category.SYSTEMS_PLATFORMS)
        .map((card) => card.title)
    );
    const dependencies = SAMPLE_DATA.connections.filter(
      (connection) =>
        connection.type === ConnectionType.DEPENDS_ON &&
        systemTitles.has(connection.sourceTitle) &&
        systemTitles.has(connection.targetTitle)
    );

    expect(dependencies.length).toBeGreaterThan(0);
  });
});
