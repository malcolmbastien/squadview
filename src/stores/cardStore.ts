/**
 * Card Store - Zustand store for managing cards and connections
 * Implements bidirectional connection logic with Immer middleware
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import { SAMPLE_DATA } from '@/constants/sampleData';
import { Category, ConnectionType } from '@/types';
import type {
  Card,
  Connection,
  ConnectionDirection,
} from '@/types';

// Enable MapSet plugin for Immer to support Map/Set operations
enableMapSet();

// Batched connection edits applied in a single store update, so saving the
// object modal produces one history entry instead of one per connection.
export interface ConnectionChanges {
  add: Array<{
    sourceCardId: string;
    targetCardId: string;
    direction?: ConnectionDirection;
    type?: ConnectionType;
    description?: string;
  }>;
  update: Array<{
    id: string;
    updates: Partial<Pick<Connection, 'type' | 'description' | 'direction'>>;
  }>;
  remove: string[];
}

// Store state interface
interface CardState {
  cards: Map<string, Card>;
  connections: Map<string, Connection>;
}

// Store actions interface
interface CardActions {
  // Card operations
  addCard: (card: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>) => Card;
  updateCard: (id: string, updates: Partial<Omit<Card, 'id' | 'createdAt'>>) => void;
  deleteCard: (id: string) => void;
  getCard: (id: string) => Card | undefined;
  getCardsByGroup: (groupId: string) => Card[];
  getCardsByCategory: (groupId: string, category: Category) => Card[];
  deleteCardsByGroup: (groupId: string) => void;
  deleteCardsByGroups: (groupIds: string[]) => void;

  // Connection operations
  addConnection: (
    sourceCardId: string,
    targetCardId: string,
    direction?: ConnectionDirection,
    type?: ConnectionType,
    description?: string
  ) => { success: true; connection: Connection } | { success: false; error: string };
  updateConnection: (id: string, updates: Partial<Pick<Connection, 'type' | 'description' | 'direction'>>) => void;
  removeConnection: (connectionId: string) => void;
  commitConnectionChanges: (
    changes: ConnectionChanges
  ) => { success: true } | { success: false; error: string };
  getConnections: (cardId: string) => Connection[];

  // Bulk replacement (import)
  replaceData: (cards: Card[], connections: Connection[]) => void;

  // Persistence
  persist: () => void;
  hydrate: () => void;
  clear: () => void;
  resetToDefault: () => void;
}

// Combined store type
type CardStore = CardState & CardActions;

// Generate collision-safe unique ID
const generateId = (): string => crypto.randomUUID();

function ownershipSystemId(
  sourceCardId: string,
  targetCardId: string,
  type: ConnectionType | undefined,
  cards: Map<string, Card>
): { systemId: string } | { error: string } | null {
  if (type !== ConnectionType.OWNS) return null;
  const source = cards.get(sourceCardId);
  const target = cards.get(targetCardId);
  if (!source || !target) return null;
  if (
    source.category === Category.SYSTEMS_PLATFORMS &&
    target.category === Category.TEAMS_UNITS
  ) {
    return { systemId: source.id };
  }
  if (
    target.category === Category.SYSTEMS_PLATFORMS &&
    source.category === Category.TEAMS_UNITS
  ) {
    return { systemId: target.id };
  }
  return { error: 'OWNS must connect a team to a system' };
}

function hasOwner(
  systemId: string,
  cards: Map<string, Card>,
  connections: Map<string, Connection>,
  ignoreId?: string
): boolean {
  return Array.from(connections.values()).some((connection) => {
    if (connection.id === ignoreId) return false;
    if (connection.type !== ConnectionType.OWNS) return false;
    const source = cards.get(connection.sourceCardId);
    const target = cards.get(connection.targetCardId);
    if (
      connection.sourceCardId === systemId &&
      target?.category === Category.TEAMS_UNITS
    ) {
      return true;
    }
    return (
      connection.targetCardId === systemId &&
      source?.category === Category.TEAMS_UNITS
    );
  });
}

// Storage key
const STORAGE_KEY = 'squadview-data';

// Initial state
const initialState: CardState = {
  cards: new Map(),
  connections: new Map(),
};

// Create the store with Immer middleware
export const useCardStore = create<CardStore>()(
  immer((set, get) => ({
    ...initialState,

    // Card operations
    addCard: (cardData) => {
      const id = generateId();
      const now = new Date();
      const card: Card = {
        ...cardData,
        id,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => {
        state.cards.set(id, card);
      });

      // Persist after adding
      get().persist();

      return card;
    },

    updateCard: (id, updates) => {
      const currentCard = get().cards.get(id);
      if (!currentCard) return;

      // Check if anything actually changed
      const hasChanges = Object.entries(updates).some(([key, value]) => {
        if (key === 'metadata') {
          return JSON.stringify(currentCard.metadata) !== JSON.stringify(value);
        }
        return (currentCard as unknown as Record<string, unknown>)[key] !== value;
      });

      if (!hasChanges) return;

      set((state) => {
        const card = state.cards.get(id);
        if (card) {
          Object.assign(card, updates, { updatedAt: new Date() });
        }
      });

      get().persist();
    },

    deleteCard: (id) => {
      set((state) => {
        // Remove all connections involving this card
        const connectionsToRemove: string[] = [];
        state.connections.forEach((conn) => {
          if (conn.sourceCardId === id || conn.targetCardId === id) {
            connectionsToRemove.push(conn.id);
          }
        });
        connectionsToRemove.forEach((connId) => {
          state.connections.delete(connId);
        });

        // Remove the card
        state.cards.delete(id);
      });

      get().persist();
    },

    getCard: (id) => {
      return get().cards.get(id);
    },

    getCardsByGroup: (groupId) => {
      const cards: Card[] = [];
      get().cards.forEach((card) => {
        if (card.groupId === groupId) {
          cards.push(card);
        }
      });
      return cards.sort((a, b) => a.title.localeCompare(b.title));
    },

    getCardsByCategory: (groupId, category) => {
      const cards: Card[] = [];
      get().cards.forEach((card) => {
        if (card.groupId === groupId && card.category === category) {
          cards.push(card);
        }
      });
      return cards.sort((a, b) => a.title.localeCompare(b.title));
    },

    deleteCardsByGroup: (groupId) => {
      get().deleteCardsByGroups([groupId]);
    },

    deleteCardsByGroups: (groupIds) => {
      const groupIdSet = new Set(groupIds);
      set((state) => {
        const cardIdsToDelete: string[] = [];
        state.cards.forEach((card) => {
          if (groupIdSet.has(card.groupId)) {
            cardIdsToDelete.push(card.id);
          }
        });

        const cardIdSet = new Set(cardIdsToDelete);
        const connectionsToRemove: string[] = [];
        state.connections.forEach((conn) => {
          if (cardIdSet.has(conn.sourceCardId) || cardIdSet.has(conn.targetCardId)) {
            connectionsToRemove.push(conn.id);
          }
        });
        connectionsToRemove.forEach((connId) => state.connections.delete(connId));
        cardIdsToDelete.forEach((id) => state.cards.delete(id));
      });

      get().persist();
    },

    // Connection operations
    addConnection: (sourceCardId, targetCardId, direction = 'BIDIRECTIONAL', type, description) => {
      // Validation: No self-loops
      if (sourceCardId === targetCardId) {
        return { success: false, error: 'Cannot create connection to self' };
      }

      // Validation: Cards must exist
      const sourceCard = get().cards.get(sourceCardId);
      const targetCard = get().cards.get(targetCardId);
      if (!sourceCard || !targetCard) {
        return { success: false, error: 'Source or target card not found' };
      }

      // Check if connection already exists in any direction
      let existingConnection: Connection | null = null;
      get().connections.forEach((conn) => {
        if (
          (conn.sourceCardId === sourceCardId && conn.targetCardId === targetCardId) ||
          (conn.sourceCardId === targetCardId && conn.targetCardId === sourceCardId)
        ) {
          existingConnection = conn;
        }
      });

      if (existingConnection) {
        return { success: false, error: 'Connection already exists' };
      }

      const ownership = ownershipSystemId(
        sourceCardId,
        targetCardId,
        type,
        get().cards
      );
      if (ownership && 'error' in ownership) {
        return { success: false, error: ownership.error };
      }
      if (
        ownership &&
        hasOwner(ownership.systemId, get().cards, get().connections)
      ) {
        return { success: false, error: 'System already has an owner' };
      }

      const now = new Date();
      const connection: Connection = {
        id: generateId(),
        sourceCardId,
        targetCardId,
        direction,
        type,
        description,
        createdAt: now,
      };

      set((state) => {
        state.connections.set(connection.id, connection);
      });

      get().persist();

      return { success: true, connection };
    },

    updateConnection: (id, updates) => {
      set((state) => {
        const connection = state.connections.get(id);
        if (connection) {
          Object.assign(connection, updates);
        }
      });

      get().persist();
    },

    removeConnection: (connectionId) => {
      set((state) => {
        state.connections.delete(connectionId);
      });

      get().persist();
    },

    commitConnectionChanges: (changes) => {
      if (
        changes.add.length === 0 &&
        changes.update.length === 0 &&
        changes.remove.length === 0
      ) {
        return { success: true };
      }

      const { cards } = get();
      const next = new Map(get().connections);

      changes.remove.forEach((id) => next.delete(id));

      for (const { id, updates } of changes.update) {
        const existing = next.get(id);
        if (!existing) continue;
        const merged = { ...existing, ...updates };
        const ownership = ownershipSystemId(
          merged.sourceCardId,
          merged.targetCardId,
          merged.type,
          cards
        );
        if (ownership && 'error' in ownership) {
          return { success: false, error: ownership.error };
        }
        if (ownership && hasOwner(ownership.systemId, cards, next, id)) {
          return { success: false, error: 'System already has an owner' };
        }
        next.set(id, merged);
      }

      for (const entry of changes.add) {
        if (entry.sourceCardId === entry.targetCardId) {
          return { success: false, error: 'Cannot create connection to self' };
        }
        if (!cards.has(entry.sourceCardId) || !cards.has(entry.targetCardId)) {
          return { success: false, error: 'Source or target card not found' };
        }

        const ownership = ownershipSystemId(
          entry.sourceCardId,
          entry.targetCardId,
          entry.type,
          cards
        );
        if (ownership && 'error' in ownership) {
          return { success: false, error: ownership.error };
        }
        if (ownership && hasOwner(ownership.systemId, cards, next)) {
          return { success: false, error: 'System already has an owner' };
        }

        const duplicate = Array.from(next.values()).some(
          (conn) =>
            (conn.sourceCardId === entry.sourceCardId &&
              conn.targetCardId === entry.targetCardId) ||
            (conn.sourceCardId === entry.targetCardId &&
              conn.targetCardId === entry.sourceCardId)
        );
        if (duplicate) {
          return { success: false, error: 'Connection already exists' };
        }

        const connection: Connection = {
          id: generateId(),
          sourceCardId: entry.sourceCardId,
          targetCardId: entry.targetCardId,
          direction: entry.direction ?? 'BIDIRECTIONAL',
          type: entry.type,
          description: entry.description,
          createdAt: new Date(),
        };
        next.set(connection.id, connection);
      }

      set({ connections: next });
      get().persist();

      return { success: true };
    },

    getConnections: (cardId) => {
      const connections: Connection[] = [];
      get().connections.forEach((conn) => {
        if (conn.sourceCardId === cardId || conn.targetCardId === cardId) {
          connections.push(conn);
        }
      });
      return connections;
    },

    replaceData: (cardsData, connectionsData) => {
      set((state) => {
        state.cards = new Map(cardsData.map((card) => [card.id, card]));
        state.connections = new Map(
          connectionsData.map((connection) => [connection.id, connection])
        );
      });
      get().persist();
    },

    // Persistence
    persist: () => {
      try {
        const state = get();
        const data = {
          cards: Array.from(state.cards.entries()),
          connections: Array.from(state.connections.entries()),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (error) {
        console.error('Failed to persist cards:', error);
      }
    },

    hydrate: () => {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) {
        get().resetToDefault();
        return;
      }

      try {
        const data = JSON.parse(stored) as {
          cards?: [string, Card][];
          connections?: [string, Connection][];
        };
        if (!Array.isArray(data.cards) || !Array.isArray(data.connections)) {
          throw new Error('Stored card data has an invalid shape');
        }

        // JSON serializes Dates to ISO strings — revive them so the Card/Connection
        // contracts (createdAt: Date) remain true after a reload.
        set((state) => {
          state.cards = new Map(
            data.cards!.map(([id, card]) => [
              id,
              { ...card, createdAt: new Date(card.createdAt), updatedAt: new Date(card.updatedAt) },
            ])
          );
          state.connections = new Map(
            data.connections!.map(([id, conn]) => [
              id,
              {
                id: conn.id,
                sourceCardId: conn.sourceCardId,
                targetCardId: conn.targetCardId,
                direction: conn.direction,
                type: conn.type,
                description: conn.description,
                createdAt: new Date(conn.createdAt),
              },
            ])
          );
        });
      } catch (error) {
        console.error('Failed to hydrate store:', error);
        get().resetToDefault();
      }
    },

    clear: () => {
      set(initialState);
      localStorage.removeItem(STORAGE_KEY);
    },

    resetToDefault: () => {
      // Clear localStorage first
      localStorage.removeItem(STORAGE_KEY);
      
      // Clear existing data
      const titleToId = new Map<string, string>();
      const newCards = new Map<string, Card>();
      const newConnections = new Map<string, Connection>();
      
      // Add sample cards
      SAMPLE_DATA.cards.forEach((cardData) => {
        const id = generateId();
        const now = new Date();
        const card: Card = {
          ...cardData,
          id,
          createdAt: now,
          updatedAt: now,
        };
        
        newCards.set(id, card);
        titleToId.set(card.title, id);
      });

      // Add sample connections
      SAMPLE_DATA.connections.forEach((connData) => {
        const sourceId = titleToId.get(connData.sourceTitle);
        const targetId = titleToId.get(connData.targetTitle);

        if (sourceId && targetId) {
          const id = generateId();
          const connection: Connection = {
            id,
            sourceCardId: sourceId,
            targetCardId: targetId,
            direction: connData.direction,
            type: connData.type,
            description: connData.description,
            createdAt: new Date(),
          };
          
          newConnections.set(id, connection);
        }
      });

      // Set the new state all at once
      set({ 
        cards: newCards, 
        connections: newConnections 
      });

      // Persist the default data
      get().persist();
    },
  }))
);

// Initialize store on module load (for SSR compatibility)
// This is called automatically when the module loads in a browser environment
// Tests should call hydrate() manually
export const initializeStore = () => {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    useCardStore.getState().hydrate();
  }
};

// Auto-initialize in browser (tests call hydrate() explicitly via import.meta.env.VITEST)
if (typeof window !== 'undefined' && !import.meta.env.VITEST) {
  initializeStore();
}
