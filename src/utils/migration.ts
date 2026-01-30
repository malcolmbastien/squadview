/**
 * Migration utilities for converting from tier-based to group-based data model
 */

import type { Card, Connection, Group, Category } from '@/types';

const LEGACY_STORAGE_KEY = 'squadview-data';
const GROUPS_STORAGE_KEY = 'squadview-groups';

// Legacy tier IDs mapping
const TIER_TO_GROUP_MAP: Record<string, string> = {
  'tier-strategic': 'tier-strategic', // Keep same ID for compatibility
  'tier-portfolio': 'tier-portfolio',
  'tier-team': 'tier-team',
};

interface LegacyCard {
  id: string;
  tierId: string;
  category: string;
  type: string;
  title: string;
  description?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface LegacyConnection {
  id: string;
  sourceCardId: string;
  targetCardId: string;
  direction: string;
  type?: string;
  description?: string;
  strength?: string;
  createdAt: string;
}

interface LegacyData {
  cards?: LegacyCard[];
  connections?: LegacyConnection[];
}

/**
 * Check if migration is needed by looking for legacy data structure
 */
export function needsMigration(): boolean {
  try {
    const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!stored) return false;

    const parsed = JSON.parse(stored) as LegacyData | { cards?: Map<string, unknown> };
    
    // Check if it's the old array format
    if (Array.isArray(parsed.cards)) {
      return true;
    }
    
    // Check if cards have tierId instead of groupId
    if (parsed.cards && typeof parsed.cards === 'object') {
      const cardsArray = Array.isArray(parsed.cards) 
        ? parsed.cards 
        : Object.values(parsed.cards);
      
      if (cardsArray.length > 0) {
        const firstCard = cardsArray[0] as LegacyCard | Card;
        return 'tierId' in firstCard;
      }
    }
    
    return false;
  } catch {
    return false;
  }
}

/**
 * Migrate legacy card data to use groupId instead of tierId
 */
export function migrateCards(cards: LegacyCard[] | Map<string, LegacyCard>): Map<string, Card> {
  const cardsArray = Array.isArray(cards) 
    ? cards 
    : Array.from(cards.values());
  
  const migratedCards = new Map<string, Card>();
  
  cardsArray.forEach((legacyCard) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tierId, ...cardWithoutTier } = legacyCard;
    const metadata = { ...legacyCard.metadata };
    
    // Rename originTier to originGroupId if present
    if ('originTier' in metadata) {
      metadata.originGroupId = metadata.originTier as string;
      delete (metadata as Record<string, unknown>).originTier;
    }
    
    const migratedCard: Card = {
      ...cardWithoutTier,
      groupId: TIER_TO_GROUP_MAP[legacyCard.tierId] || legacyCard.tierId,
      category: legacyCard.category as Category,
      type: legacyCard.type as Card['type'],
      metadata,
      createdAt: new Date(legacyCard.createdAt),
      updatedAt: new Date(legacyCard.updatedAt),
    };
    
    migratedCards.set(migratedCard.id, migratedCard);
  });
  
  return migratedCards;
}

/**
 * Migrate legacy connections data
 */
export function migrateConnections(
  connections: LegacyConnection[] | Map<string, LegacyConnection>
): Map<string, Connection> {
  const connectionsArray = Array.isArray(connections)
    ? connections
    : Array.from(connections.values());
  
  const migratedConnections = new Map<string, Connection>();
  
  connectionsArray.forEach((legacyConnection) => {
    const migratedConnection: Connection = {
      ...legacyConnection,
      direction: legacyConnection.direction as Connection['direction'],
      type: legacyConnection.type as Connection['type'] | undefined,
      strength: legacyConnection.strength as Connection['strength'] | undefined,
      createdAt: new Date(legacyConnection.createdAt),
    };
    
    migratedConnections.set(migratedConnection.id, migratedConnection);
  });
  
  return migratedConnections;
}

/**
 * Create default groups from legacy tier data
 */
export function createDefaultGroupsFromTiers(): Map<string, Group> {
  const now = new Date();
  const groups = new Map<string, Group>();
  
  const defaultGroups: Omit<Group, 'id' | 'createdAt' | 'updatedAt'>[] = [
    { name: 'STRATEGIC', color: '#ef4444', order: 0 },
    { name: 'PORTFOLIO', color: '#8b5cf6', order: 1 },
    { name: 'TEAM', color: '#06b6d4', order: 2 },
  ];
  
  const fixedIds = ['tier-strategic', 'tier-portfolio', 'tier-team'];
  
  defaultGroups.forEach((groupData, index) => {
    const id = fixedIds[index];
    groups.set(id, {
      ...groupData,
      id,
      parentId: undefined,
      createdAt: now,
      updatedAt: now,
    });
  });
  
  return groups;
}

/**
 * Run full migration from legacy data to new format
 */
export function runMigration(): { success: boolean; error?: string } {
  try {
    const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!stored) {
      return { success: true }; // No data to migrate
    }
    
    const legacyData = JSON.parse(stored) as LegacyData;
    
    // Migrate cards
    if (legacyData.cards) {
      const migratedCards = migrateCards(legacyData.cards);
      legacyData.cards = Array.from(migratedCards.values()) as unknown as LegacyCard[];
    }
    
    // Migrate connections (they don't have tier references)
    if (legacyData.connections) {
      const migratedConnections = migrateConnections(legacyData.connections);
      legacyData.connections = Array.from(migratedConnections.values()) as unknown as LegacyConnection[];
    }
    
    // Save migrated data
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacyData));
    
    // Initialize groups if not already present
    const existingGroups = localStorage.getItem(GROUPS_STORAGE_KEY);
    if (!existingGroups) {
      const defaultGroups = createDefaultGroupsFromTiers();
      localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(Array.from(defaultGroups.values())));
    }
    
    return { success: true };
  } catch (error) {
    console.error('Migration failed:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Get migration report showing what would be changed
 */
export function getMigrationReport(): {
  needsMigration: boolean;
  cardCount: number;
  tierIds: string[];
  groups: string[];
} {
  try {
    const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!stored) {
      return { needsMigration: false, cardCount: 0, tierIds: [], groups: [] };
    }
    
    const data = JSON.parse(stored) as LegacyData;
    const cards: LegacyCard[] = Array.isArray(data.cards) 
      ? data.cards 
      : (Object.values(data.cards || {}) as LegacyCard[]);
    
    const tierIds = [...new Set(cards.map((c) => c.tierId).filter(Boolean))];
    
    return {
      needsMigration: needsMigration(),
      cardCount: cards.length,
      tierIds,
      groups: tierIds.map(id => TIER_TO_GROUP_MAP[id] || id),
    };
  } catch {
    return { needsMigration: false, cardCount: 0, tierIds: [], groups: [] };
  }
}

/**
 * Clear all migration data (for testing)
 */
export function clearMigrationData(): void {
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  localStorage.removeItem(GROUPS_STORAGE_KEY);
}
