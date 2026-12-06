import { describe, it, expect, beforeEach } from 'vitest';
import { useGroupStore } from './groupStore';
import { useCardStore } from './cardStore';
import { Category, CardType } from '@/types';

const newGroup = (name: string, parentId?: string) => ({
  name,
  color: '#3b82f6',
  order: 0,
  parentId,
});

const makeCard = (groupId: string, title: string) => ({
  groupId,
  category: Category.TEAMS_UNITS,
  type: CardType.TEAM,
  title,
  metadata: {},
});

describe('groupStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
  });

  it('adds and updates a group', () => {
    const group = useGroupStore.getState().addGroup(newGroup('Research'));
    expect(useGroupStore.getState().getGroup(group.id)?.name).toBe('Research');

    useGroupStore.getState().updateGroup(group.id, { name: 'R&D' });
    expect(useGroupStore.getState().getGroup(group.id)?.name).toBe('R&D');
    expect(useGroupStore.getState().getGroup(group.id)?.updatedAt).toBeInstanceOf(Date);
  });

  it('recursively deletes descendants and their cards and connections', () => {
    const { addGroup, deleteGroup } = useGroupStore.getState();
    const root = addGroup(newGroup('Root'));
    const child = addGroup(newGroup('Child', root.id));
    const grandchild = addGroup(newGroup('Grandchild', child.id));

    const cardA = useCardStore.getState().addCard(makeCard(root.id, 'Root card'));
    const cardB = useCardStore.getState().addCard(makeCard(child.id, 'Child card'));
    const cardC = useCardStore.getState().addCard(makeCard(grandchild.id, 'Grandchild card'));
    useCardStore.getState().addConnection(cardA.id, cardB.id);
    useCardStore.getState().addConnection(cardB.id, cardC.id);

    const result = deleteGroup(root.id, false);
    expect(result.success).toBe(true);

    const groups = useGroupStore.getState().groups;
    expect(groups.has(root.id)).toBe(false);
    expect(groups.has(child.id)).toBe(false);
    expect(groups.has(grandchild.id)).toBe(false);

    const cards = useCardStore.getState().cards;
    expect(cards.has(cardA.id)).toBe(false);
    expect(cards.has(cardB.id)).toBe(false);
    expect(cards.has(cardC.id)).toBe(false);
    expect(useCardStore.getState().connections.size).toBe(0);
  });

  it('reparents direct children when the deleted group has a parent', () => {
    const { addGroup, deleteGroup } = useGroupStore.getState();
    const parent = addGroup(newGroup('Parent'));
    const middle = addGroup(newGroup('Middle', parent.id));
    const child = addGroup(newGroup('Child', middle.id));
    const card = useCardStore.getState().addCard(makeCard(child.id, 'Kept card'));

    deleteGroup(middle.id, true);

    expect(useGroupStore.getState().getGroup(middle.id)).toBeUndefined();
    expect(useGroupStore.getState().getGroup(child.id)?.parentId).toBe(parent.id);
    expect(useCardStore.getState().cards.has(card.id)).toBe(true);
  });

  it('refuses moves that would create a cycle', () => {
    const { addGroup, moveGroupToParent } = useGroupStore.getState();
    const parent = addGroup(newGroup('Parent'));
    const child = addGroup(newGroup('Child', parent.id));

    const result = moveGroupToParent(parent.id, child.id);
    expect(result.success).toBe(false);
    expect(useGroupStore.getState().getGroup(parent.id)?.parentId).toBeUndefined();
  });

  it('revives Date fields and persists on first load', () => {
    localStorage.clear();
    useGroupStore.getState().hydrate();
    expect(localStorage.getItem('squadview-groups')).not.toBeNull();

    const group = useGroupStore.getState().addGroup(newGroup('Dated'));
    useGroupStore.getState().hydrate();
    const hydrated = useGroupStore.getState().getGroup(group.id);
    expect(hydrated?.createdAt).toBeInstanceOf(Date);
    expect(hydrated?.updatedAt).toBeInstanceOf(Date);
  });
});
