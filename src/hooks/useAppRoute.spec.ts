import { describe, it, expect } from 'vitest';
import { CardType, Category, ConnectionType } from '@/types';
import { buildHref, parseLocation } from './useAppRoute';

describe('useAppRoute', () => {
  it('defaults to the modeller view', () => {
    expect(parseLocation('/', '')).toEqual({ view: 'modeller' });
    expect(parseLocation('/unknown', '')).toEqual({ view: 'modeller' });
  });

  it('parses deep links and dialog query parameters', () => {
    const route = parseLocation(
      '/graph/card/card-1',
      '?edit=card-2&new=group-1%7CTEAMS_UNITS&settings=group-2'
    );
    expect(route).toEqual({
      view: 'graph',
      cardId: 'card-1',
      editCardId: 'card-2',
      create: { groupId: 'group-1', category: Category.TEAMS_UNITS },
      settingsGroupId: 'group-2',
    });
  });

  it('round-trips every route through buildHref', () => {
    const routes = [
      { view: 'modeller' as const, groupId: 'group-executive' },
      { view: 'flow' as const, cardId: 'demand-1' },
      { view: 'cadence' as const, cardId: 'ritual-1' },
      { view: 'graph' as const, cardId: 'card-1', editCardId: 'card-1' },
      { view: 'matrix' as const },
      { view: 'structure' as const },
      {
        view: 'modeller' as const,
        groupId: 'group-1',
        create: { groupId: 'group-1', category: Category.RITUALS_MEETINGS },
      },
      {
        view: 'graph' as const,
        groupId: 'group-1',
        focusCardId: 'card-9',
        hiddenCategories: [Category.TEAMS_UNITS],
        hiddenTypes: [CardType.WORK],
        hiddenRelations: [ConnectionType.MANAGES],
        collapsedGroupIds: ['group-2'],
      },
    ];
    for (const route of routes) {
      const url = new URL(buildHref(route), 'http://localhost');
      expect(parseLocation(url.pathname, url.search)).toEqual(route);
    }
  });
});
