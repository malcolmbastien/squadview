import { describe, it, expect, beforeEach } from 'vitest';
import { useHistoryStore } from './history';
import { useCardStore } from './cardStore';
import { Category, CardType } from '@/types';

const makeCard = (title: string) => ({
  groupId: 'group-executive',
  category: Category.TEAMS_UNITS,
  type: CardType.TEAM,
  title,
  metadata: {},
});

describe('history', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useHistoryStore.getState().reset();
  });

  it('undoes and redoes a card addition', () => {
    const card = useCardStore.getState().addCard(makeCard('Undoable'));
    expect(useCardStore.getState().cards.has(card.id)).toBe(true);

    useHistoryStore.getState().undo();
    expect(useCardStore.getState().cards.has(card.id)).toBe(false);

    useHistoryStore.getState().redo();
    const restored = useCardStore.getState().getCard(card.id);
    expect(restored?.title).toBe('Undoable');
    expect(restored?.createdAt).toBeInstanceOf(Date);
  });
});
