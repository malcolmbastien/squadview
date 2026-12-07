import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useCardStore } from './cardStore';
import { Category, CardType, ConnectionType } from '@/types';

describe('CardStore', () => {
  beforeEach(() => {
    useCardStore.getState().clear();
    vi.clearAllMocks();
  });

  describe('Card Operations', () => {
    it('should add a card', () => {
      const card = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Test Team',
        description: 'A test team',
        metadata: {},
      });

      expect(card).toBeDefined();
      expect(card.id).toBeDefined();
      expect(card.title).toBe('Test Team');
      expect(useCardStore.getState().cards.size).toBe(1);
    });

    it('should update a card', () => {
      const card = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Test Team',
        description: 'A test team',
        metadata: {},
      });

      useCardStore.getState().updateCard(card.id, { title: 'Updated Team' });

      const updatedCard = useCardStore.getState().getCard(card.id);
      expect(updatedCard?.title).toBe('Updated Team');
    });

    it('should delete a card and its connections', () => {
      const card1 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 2',
        description: '',
        metadata: {},
      });

      useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );

      expect(useCardStore.getState().connections.size).toBe(1);

      useCardStore.getState().deleteCard(card1.id);

      expect(useCardStore.getState().cards.size).toBe(1);
      expect(useCardStore.getState().connections.size).toBe(0);
    });

    it('should get cards by tier', () => {
      useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Strategic Team',
        description: '',
        metadata: {},
      });

      useCardStore.getState().addCard({
        groupId: "tier-portfolio",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Portfolio Team',
        description: '',
        metadata: {},
      });

      const strategicCards = useCardStore.getState().getCardsByGroup("group-executive");
      expect(strategicCards.length).toBe(1);
      expect(strategicCards[0].title).toBe('Strategic Team');
    });
  });

  describe('Connection Logic', () => {
    it('should create single connection between cards', () => {
      const card1 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 2',
        description: '',
        metadata: {},
      });

      const result = useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );

      expect(result.success).toBe(true);
      if (!result.success) return;

      expect(useCardStore.getState().connections.size).toBe(1);

      // Check connections from card1 perspective
      const connections1 = useCardStore.getState().getConnections(card1.id);
      expect(connections1.length).toBe(1);
      expect(connections1[0].targetCardId).toBe(card2.id);

      // Check connections from card2 perspective
      const connections2 = useCardStore.getState().getConnections(card2.id);
      expect(connections2.length).toBe(1);
      // In the single model, targetCardId remains the one passed to addConnection
      // but getConnections finds it because it checks both source and target.
      expect(connections2[0].sourceCardId).toBe(card1.id);
    });

    it('should prevent self-loops', () => {
      const card = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team',
        description: '',
        metadata: {},
      });

      const result = useCardStore.getState().addConnection(
        card.id,
        card.id
      );

      expect(result.success).toBe(false);
      if (result.success) return;
      expect(result.error).toBe('Cannot create connection to self');
    });

    it('should prevent duplicate connections in either order', () => {
      const card1 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 2',
        description: '',
        metadata: {},
      });

      useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );

      // Try adding same direction
      const result1 = useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );
      expect(result1.success).toBe(false);

      // Try adding inverse direction
      const result2 = useCardStore.getState().addConnection(
        card2.id,
        card1.id
      );
      expect(result2.success).toBe(false);
      
      expect(useCardStore.getState().connections.size).toBe(1);
    });

    it('should remove a connection', () => {
      const card1 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        groupId: "group-executive",
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 2',
        description: '',
        metadata: {},
      });

      const result = useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );

      if (!result.success) return;

      const connectionId = result.connection.id;
      useCardStore.getState().removeConnection(connectionId);

      expect(useCardStore.getState().connections.size).toBe(0);
    });

    it('commits added, updated and removed connections in one call', () => {
      const makeCard = (title: string) =>
        useCardStore.getState().addCard({
          groupId: 'group-executive',
          category: Category.TEAMS_UNITS,
          type: CardType.TEAM,
          title,
          metadata: {},
        });

      const card1 = makeCard('Team 1');
      const card2 = makeCard('Team 2');
      const card3 = makeCard('Team 3');

      const existing = useCardStore.getState().addConnection(
        card1.id,
        card2.id,
        'BIDIRECTIONAL',
        ConnectionType.INFORMS
      );
      if (!existing.success) throw new Error(existing.error);

      const result = useCardStore.getState().commitConnectionChanges({
        add: [
          {
            sourceCardId: card2.id,
            targetCardId: card3.id,
            direction: 'SOURCE_TO_TARGET',
            type: ConnectionType.HOSTS,
          },
        ],
        update: [
          {
            id: existing.connection.id,
            updates: {
              type: ConnectionType.MANAGES,
            },
          },
        ],
        remove: [],
      });

      expect(result.success).toBe(true);
      expect(useCardStore.getState().connections.size).toBe(2);

      const updated = useCardStore
        .getState()
        .connections.get(existing.connection.id);
      expect(updated?.type).toBe(ConnectionType.MANAGES);
    });

    it('enforces a single owner per system', () => {
      const teamA = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team A',
        metadata: {},
      });
      const teamB = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team B',
        metadata: {},
      });
      const system = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.SYSTEMS_PLATFORMS,
        type: CardType.SYSTEM,
        title: 'Delivery Platform',
        metadata: {},
      });

      const first = useCardStore
        .getState()
        .addConnection(
          teamA.id,
          system.id,
          'SOURCE_TO_TARGET',
          ConnectionType.OWNS
        );
      expect(first.success).toBe(true);

      const second = useCardStore
        .getState()
        .addConnection(
          teamB.id,
          system.id,
          'SOURCE_TO_TARGET',
          ConnectionType.OWNS
        );
      expect(second.success).toBe(false);
      if (second.success) return;
      expect(second.error).toBe('System already has an owner');

      const invalid = useCardStore
        .getState()
        .addConnection(
          teamA.id,
          teamB.id,
          'SOURCE_TO_TARGET',
          ConnectionType.OWNS
        );
      expect(invalid.success).toBe(false);
    });

    it('rejects a second owner in a batched commit', () => {
      const teamA = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team A',
        metadata: {},
      });
      const teamB = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team B',
        metadata: {},
      });
      const system = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.SYSTEMS_PLATFORMS,
        type: CardType.SYSTEM,
        title: 'Delivery Platform',
        metadata: {},
      });

      const result = useCardStore.getState().commitConnectionChanges({
        add: [
          {
            sourceCardId: teamA.id,
            targetCardId: system.id,
            type: ConnectionType.OWNS,
          },
          {
            sourceCardId: teamB.id,
            targetCardId: system.id,
            type: ConnectionType.OWNS,
          },
        ],
        update: [],
        remove: [],
      });

      expect(result.success).toBe(false);
      expect(useCardStore.getState().connections.size).toBe(0);
    });

    it('rejects promoting a second connection to OWNS', () => {
      const teamA = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team A',
        metadata: {},
      });
      const teamB = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team B',
        metadata: {},
      });
      const system = useCardStore.getState().addCard({
        groupId: 'group-executive',
        category: Category.SYSTEMS_PLATFORMS,
        type: CardType.SYSTEM,
        title: 'Delivery Platform',
        metadata: {},
      });

      const owned = useCardStore
        .getState()
        .addConnection(
          teamA.id,
          system.id,
          'SOURCE_TO_TARGET',
          ConnectionType.OWNS
        );
      const uses = useCardStore
        .getState()
        .addConnection(
          teamB.id,
          system.id,
          'SOURCE_TO_TARGET',
          ConnectionType.USES
        );
      if (!owned.success) throw new Error(owned.error);
      if (!uses.success) throw new Error(uses.error);

      const result = useCardStore.getState().commitConnectionChanges({
        add: [],
        update: [{ id: uses.connection.id, updates: { type: ConnectionType.OWNS } }],
        remove: [],
      });

      expect(result.success).toBe(false);
      expect(
        useCardStore.getState().connections.get(uses.connection.id)?.type
      ).toBe(ConnectionType.USES);
    });

    it('rejects a duplicate added connection without changing the store', () => {
      const makeCard = (title: string) =>
        useCardStore.getState().addCard({
          groupId: 'group-executive',
          category: Category.TEAMS_UNITS,
          type: CardType.TEAM,
          title,
          metadata: {},
        });

      const card1 = makeCard('Team 1');
      const card2 = makeCard('Team 2');

      const existing = useCardStore
        .getState()
        .addConnection(card1.id, card2.id);
      if (!existing.success) throw new Error(existing.error);

      const result = useCardStore.getState().commitConnectionChanges({
        // Same pair in the opposite order is still a duplicate.
        add: [{ sourceCardId: card2.id, targetCardId: card1.id }],
        update: [],
        remove: [],
      });

      expect(result.success).toBe(false);
      expect(useCardStore.getState().connections.size).toBe(1);
    });
  });

  it('revives Date fields on hydrate', () => {
    const card = useCardStore.getState().addCard({
      groupId: "group-executive",
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Dated card',
      metadata: {},
    });

    useCardStore.getState().hydrate();
    const revived = useCardStore.getState().getCard(card.id);
    expect(revived?.createdAt).toBeInstanceOf(Date);
    expect(revived?.updatedAt).toBeInstanceOf(Date);
  });
});
