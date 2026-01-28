import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useCardStore } from './cardStore';
import { Category, CardType } from '@/types';
import { DEFAULT_TIERS } from '@/constants';

describe('CardStore', () => {
  beforeEach(() => {
    useCardStore.getState().clear();
    vi.clearAllMocks();
  });

  describe('Card Operations', () => {
    it('should add a card', () => {
      const card = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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
        tierId: DEFAULT_TIERS[0].id,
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
        tierId: DEFAULT_TIERS[0].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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

      expect(useCardStore.getState().connections.size).toBe(2);

      useCardStore.getState().deleteCard(card1.id);

      expect(useCardStore.getState().cards.size).toBe(1);
      expect(useCardStore.getState().connections.size).toBe(0);
    });

    it('should get cards by tier', () => {
      useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Strategic Team',
        description: '',
        metadata: {},
      });

      useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[1].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Portfolio Team',
        description: '',
        metadata: {},
      });

      const strategicCards = useCardStore.getState().getCardsByTier(DEFAULT_TIERS[0].id);
      expect(strategicCards.length).toBe(1);
      expect(strategicCards[0].title).toBe('Strategic Team');
    });
  });

  describe('Bidirectional Connection Logic', () => {
    it('should create bidirectional connections', () => {
      const card1 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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

      expect(useCardStore.getState().connections.size).toBe(2);

      // Check forward connection
      const connections1 = useCardStore.getState().getConnections(card1.id);
      expect(connections1.length).toBe(1);
      expect(connections1[0].targetCardId).toBe(card2.id);

      // Check inverse connection
      const connections2 = useCardStore.getState().getConnections(card2.id);
      expect(connections2.length).toBe(1);
      expect(connections2[0].targetCardId).toBe(card1.id);
    });

    it('should prevent self-loops', () => {
      const card = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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

    it('should prevent duplicate connections', () => {
      const card1 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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

      const result = useCardStore.getState().addConnection(
        card1.id,
        card2.id
      );

      expect(result.success).toBe(false);
      if (result.success) return;
      expect(result.error).toBe('Connection already exists');
    });

    it('should remove both directions of a connection', () => {
      const card1 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
        category: Category.TEAMS_UNITS,
        type: CardType.TEAM,
        title: 'Team 1',
        description: '',
        metadata: {},
      });

      const card2 = useCardStore.getState().addCard({
        tierId: DEFAULT_TIERS[0].id,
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

      const connectionId = result.connections[0].id;
      useCardStore.getState().removeConnection(connectionId);

      expect(useCardStore.getState().connections.size).toBe(0);
    });

  });
});
