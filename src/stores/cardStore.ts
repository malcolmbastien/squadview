/**
 * Card Store - Zustand store for managing cards and connections
 * Implements bidirectional connection logic with Immer middleware
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import { SAMPLE_DATA } from '@/constants/sampleData';
import type {
  Card,
  Connection,
  Category,
  ConnectionType,
  ConnectionStrength,
  ConnectionDirection,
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
  getCardsByGroup: (groupId: string) => Card[];
  getCardsByCategory: (groupId: string, category: Category) => Card[];
  deleteCardsByGroup: (groupId: string) => void;

  // Card ordering
  reorderCards: (groupId: string, category: Category, cardIds: string[]) => void;

  // Connection operations
  addConnection: (
    sourceCardId: string,
    targetCardId: string,
    direction?: ConnectionDirection,
    type?: ConnectionType,
    strength?: ConnectionStrength,
    description?: string
  ) => { success: true; connection: Connection } | { success: false; error: string };
  updateConnection: (id: string, updates: Partial<Pick<Connection, 'type' | 'strength' | 'description' | 'direction'>>) => void;
  removeConnection: (connectionId: string) => void;
  getConnections: (cardId: string) => Connection[];

  // Persistence
  persist: () => void;
  hydrate: () => void;
  clear: () => void;
  resetToDefault: () => void;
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
      set((state) => {
        const cardIdsToDelete: string[] = [];
        state.cards.forEach((card) => {
          if (card.groupId === groupId) {
            cardIdsToDelete.push(card.id);
          }
        });

        cardIdsToDelete.forEach((id) => {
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
      });

      get().persist();
    },

    reorderCards: (groupId, category, cardIds) => {
      // Store the order in a separate Map for persistence
      // For now, we just update the updatedAt to trigger re-render
      // In a real implementation, we'd store the order separately
      set((state) => {
        cardIds.forEach((id, index) => {
          const card = state.cards.get(id);
          if (card && card.groupId === groupId && card.category === category) {
            card.updatedAt = new Date(Date.now() + index);
          }
        });
      });
      get().persist();
    },

    // Connection operations
    addConnection: (sourceCardId, targetCardId, direction = 'BIDIRECTIONAL', type, strength, description) => {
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

      const now = new Date();
      const connection: Connection = {
        id: generateId(),
        sourceCardId,
        targetCardId,
        direction,
        type,
        strength,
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

    getConnections: (cardId) => {
      const connections: Connection[] = [];
      get().connections.forEach((conn) => {
        if (conn.sourceCardId === cardId || conn.targetCardId === cardId) {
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
          // If hydration fails, reset to default
          get().resetToDefault();
        }
      } else {
        // If no stored data, initialize with default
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

// Auto-initialize in browser (but not in test environment)
if (typeof window !== 'undefined' && !window.location?.href?.includes('__vitest__')) {
  initializeStore();
}
