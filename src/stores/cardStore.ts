/**
 * Card Store - Zustand store for managing cards and connections
 * Implements bidirectional connection logic with Immer middleware
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import type {
  Card,
  Connection,
  Category,
  ConnectionType,
  ConnectionStrength,
} from '@/types';

// Enable MapSet plugin for Immer to support Map/Set operations
enableMapSet();

// Store state interface
interface CardState {
  cards: Map<string, Card>;
  connections: Map<string, Connection>;
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface CardActions {
  // Card operations
  addCard: (card: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>) => Card;
  updateCard: (id: string, updates: Partial<Omit<Card, 'id' | 'createdAt'>>) => void;
  deleteCard: (id: string) => void;
  getCard: (id: string) => Card | undefined;
  getCardsByTier: (tierId: string) => Card[];
  getCardsByCategory: (tierId: string, category: Category) => Card[];

  // Card ordering
  reorderCards: (tierId: string, category: Category, cardIds: string[]) => void;

  // Connection operations
  addConnection: (
    sourceCardId: string,
    targetCardId: string,
    type?: ConnectionType,
    strength?: ConnectionStrength
  ) => { success: true; connections: Connection[] } | { success: false; error: string };
  removeConnection: (connectionId: string) => void;
  getConnections: (cardId: string) => Connection[];

  // Persistence
  persist: () => void;
  hydrate: () => void;
  clear: () => void;
}

// Combined store type
type CardStore = CardState & CardActions;

// Generate unique ID
const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Storage key
const STORAGE_KEY = 'squadview-data';

// Initial state
const initialState: CardState = {
  cards: new Map(),
  connections: new Map(),
  isLoading: false,
  error: null,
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

    getCardsByTier: (tierId) => {
      const cards: Card[] = [];
      get().cards.forEach((card) => {
        if (card.tierId === tierId) {
          cards.push(card);
        }
      });
      return cards.sort((a, b) => a.title.localeCompare(b.title));
    },

    getCardsByCategory: (tierId, category) => {
      const cards: Card[] = [];
      get().cards.forEach((card) => {
        if (card.tierId === tierId && card.category === category) {
          cards.push(card);
        }
      });
      return cards.sort((a, b) => a.title.localeCompare(b.title));
    },

    reorderCards: (tierId, category, cardIds) => {
      // Store the order in a separate Map for persistence
      // For now, we just update the updatedAt to trigger re-render
      // In a real implementation, we'd store the order separately
      set((state) => {
        cardIds.forEach((id, index) => {
          const card = state.cards.get(id);
          if (card && card.tierId === tierId && card.category === category) {
            card.updatedAt = new Date(Date.now() + index);
          }
        });
      });
      get().persist();
    },

    // Connection operations with bidirectional logic
    addConnection: (sourceCardId, targetCardId, type?: ConnectionType, strength?: ConnectionStrength) => {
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

      // Check if connection already exists
      let existingConnection: Connection | null = null;
      get().connections.forEach((conn) => {
        if (conn.sourceCardId === sourceCardId && conn.targetCardId === targetCardId) {
          existingConnection = conn;
        }
      });

      if (existingConnection) {
        return { success: false, error: 'Connection already exists' };
      }

      const now = new Date();
      const connections: Connection[] = [];

      set((state) => {
        // Create forward connection (A → B)
        const forwardConnection: Connection = {
          id: generateId(),
          sourceCardId,
          targetCardId,
          type,
          strength,
          createdAt: now,
        };
        state.connections.set(forwardConnection.id, forwardConnection);
        connections.push(forwardConnection);

        // Create inverse connection (B → A)
        const inverseConnection: Connection = {
          id: generateId(),
          sourceCardId: targetCardId,
          targetCardId: sourceCardId,
          type,
          strength,
          createdAt: now,
        };
        state.connections.set(inverseConnection.id, inverseConnection);
        connections.push(inverseConnection);
      });

      get().persist();

      return { success: true, connections };
    },

    removeConnection: (connectionId) => {
      const connection = get().connections.get(connectionId);
      if (!connection) return;

      set((state) => {
        // Remove the connection
        state.connections.delete(connectionId);

        // Also remove the inverse connection
        state.connections.forEach((conn) => {
          if (
            conn.sourceCardId === connection.targetCardId &&
            conn.targetCardId === connection.sourceCardId
          ) {
            state.connections.delete(conn.id);
          }
        });
      });

      get().persist();
    },

    getConnections: (cardId) => {
      const connections: Connection[] = [];
      get().connections.forEach((conn) => {
        if (conn.sourceCardId === cardId) {
          connections.push(conn);
        }
      });
      return connections;
    },

    // Persistence
    persist: () => {
      const state = get();
      const data = {
        cards: Array.from(state.cards.entries()),
        connections: Array.from(state.connections.entries()),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    },

    hydrate: () => {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          const data = JSON.parse(stored);
          set((state) => {
            state.cards = new Map(data.cards);
            state.connections = new Map(data.connections);
          });
        } catch (error) {
          console.error('Failed to hydrate store:', error);
        }
      }
    },

    clear: () => {
      set(initialState);
      localStorage.removeItem(STORAGE_KEY);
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

// Auto-initialize in browser (but not in test environment)
if (typeof window !== 'undefined' && !window.location?.href?.includes('__vitest__')) {
  initializeStore();
}
