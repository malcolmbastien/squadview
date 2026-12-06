import { describe, it, expect, beforeEach } from 'vitest';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { previewCardDeletion, previewGroupDeletion } from './impactPreview';
import { Category, CardType, ConnectionDirection } from '@/types';

describe('impactPreview', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
  });

  const seed = () => {
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Demand',
      metadata: {},
    });
    const team = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Team',
      metadata: {},
    });
    useCardStore.getState().addConnection(
      demand.id,
      team.id,
      ConnectionDirection.BIDIRECTIONAL
    );
    return { demand, team };
  };

  it('reports affected cards and connections for a card deletion', () => {
    const { demand } = seed();
    const impact = previewCardDeletion(demand.id);
    expect(impact.affectedCards).toBe(1);
    expect(impact.affectedConnections).toBe(1);
    expect(impact.newFindings.some((f) => f.message.toLowerCase().includes('demand'))).toBe(true);
    expect(useCardStore.getState().cards.size).toBe(2); // preview did not mutate
  });

  it('reports descendants when a group is deleted', () => {
    seed();
    const impact = previewGroupDeletion('group-executive');
    expect(impact.affectedCards).toBe(2);
    expect(impact.affectedConnections).toBe(1);
  });
});
