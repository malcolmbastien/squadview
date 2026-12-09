/**
 * Local-first data portability: versioned JSON export/import for the
 * localStorage-only stores. No backend required.
 */

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { useNetworkStore } from '@/stores/networkStore';
import { useThemeStore } from '@/stores/themeStore';
import type { Card, Connection, Group, Result } from '@/types';

export const EXPORT_VERSION = 1;

export interface ExportPayload {
  version: number;
  exportedAt: string;
  groups: Group[];
  cards: Card[];
  connections: Connection[];
  nodePositions: Record<string, { x: number; y: number }>;
  isDarkMode: boolean;
}

export function exportData(): string {
  const payload: ExportPayload = {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    groups: Array.from(useGroupStore.getState().groups.values()),
    cards: Array.from(useCardStore.getState().cards.values()),
    connections: Array.from(useCardStore.getState().connections.values()),
    nodePositions: useNetworkStore.getState().nodePositions,
    isDarkMode: useThemeStore.getState().isDarkMode,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadData(filename = 'squadview-backup.json'): void {
  const blob = new Blob([exportData()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const requireString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || !value) {
    throw new Error(`Expected a string for "${field}"`);
  }
  return value;
};

const reviveDate = (value: unknown, field: string): Date => {
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date for "${field}"`);
  }
  return date;
};

/** Parse and validate an exported file before it touches any store. */
export function parseImport(json: string): Result<ExportPayload, string> {
  try {
    const raw: unknown = JSON.parse(json);
    if (!isRecord(raw)) throw new Error('File must contain a JSON object');
    if (raw.version !== EXPORT_VERSION) {
      throw new Error(`Unsupported schema version: ${String(raw.version)}`);
    }
    if (!Array.isArray(raw.groups) || !Array.isArray(raw.cards) || !Array.isArray(raw.connections)) {
      throw new Error('groups, cards and connections must be arrays');
    }

    const groups: Group[] = raw.groups.map((entry: unknown) => {
      if (!isRecord(entry)) throw new Error('Invalid group entry');
      return {
        id: requireString(entry.id, 'group.id'),
        name: requireString(entry.name, 'group.name'),
        color: typeof entry.color === 'string' ? entry.color : '#3b82f6',
        order: typeof entry.order === 'number' ? entry.order : 0,
        parentId: typeof entry.parentId === 'string' ? entry.parentId : undefined,
        icon: typeof entry.icon === 'string' ? entry.icon : undefined,
        description: typeof entry.description === 'string' ? entry.description : undefined,
        createdAt: reviveDate(entry.createdAt, 'group.createdAt'),
        updatedAt: reviveDate(entry.updatedAt, 'group.updatedAt'),
      };
    });

    const groupIds = new Set(groups.map((g) => g.id));
    const cards: Card[] = raw.cards.map((entry: unknown) => {
      if (!isRecord(entry)) throw new Error('Invalid card entry');
      const groupId = requireString(entry.groupId, 'card.groupId');
      if (!groupIds.has(groupId)) {
        throw new Error(`Card "${String(entry.title)}" references an unknown group`);
      }
      return {
        id: requireString(entry.id, 'card.id'),
        groupId,
        category: requireString(entry.category, 'card.category') as Card['category'],
        type: requireString(entry.type, 'card.type') as Card['type'],
        title: requireString(entry.title, 'card.title'),
        description: typeof entry.description === 'string' ? entry.description : undefined,
        metadata: isRecord(entry.metadata) ? (entry.metadata as Card['metadata']) : {},
        createdAt: reviveDate(entry.createdAt, 'card.createdAt'),
        updatedAt: reviveDate(entry.updatedAt, 'card.updatedAt'),
      };
    });

    const cardIds = new Set(cards.map((c) => c.id));
    const connectionPairs = new Set<string>();
    const connections: Connection[] = raw.connections.map((entry: unknown) => {
      if (!isRecord(entry)) throw new Error('Invalid connection entry');
      const sourceCardId = requireString(entry.sourceCardId, 'connection.sourceCardId');
      const targetCardId = requireString(entry.targetCardId, 'connection.targetCardId');
      if (sourceCardId === targetCardId) {
        throw new Error('A connection cannot link a card to itself');
      }
      if (!cardIds.has(sourceCardId) || !cardIds.has(targetCardId)) {
        throw new Error('A connection references an unknown card');
      }
      const pairKey = [sourceCardId, targetCardId].sort().join('::');
      if (connectionPairs.has(pairKey)) {
        throw new Error('Two cards can only have one connection between them');
      }
      connectionPairs.add(pairKey);
      return {
        id: requireString(entry.id, 'connection.id'),
        sourceCardId,
        targetCardId,
        direction: requireString(entry.direction, 'connection.direction') as Connection['direction'],
        type: typeof entry.type === 'string' ? (entry.type as Connection['type']) : undefined,
        description: typeof entry.description === 'string' ? entry.description : undefined,
        createdAt: reviveDate(entry.createdAt, 'connection.createdAt'),
      };
    });

    const nodePositions: Record<string, { x: number; y: number }> = {};
    if (isRecord(raw.nodePositions)) {
      for (const [id, position] of Object.entries(raw.nodePositions)) {
        if (
          isRecord(position) &&
          typeof position.x === 'number' &&
          typeof position.y === 'number'
        ) {
          nodePositions[id] = { x: position.x, y: position.y };
        }
      }
    }

    return {
      success: true,
      data: {
        version: EXPORT_VERSION,
        exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
        groups,
        cards,
        connections,
        nodePositions,
        isDarkMode: raw.isDarkMode === true,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Invalid file',
    };
  }
}

/** Apply a validated payload atomically across the stores. */
export function applyImport(payload: ExportPayload): void {
  useGroupStore.getState().replaceGroups(payload.groups);
  useCardStore.getState().replaceData(payload.cards, payload.connections);
  useNetworkStore.getState().clearPositions();
  useNetworkStore.getState().setNodePositions(payload.nodePositions);
  useThemeStore.getState().setDarkMode(payload.isDarkMode);
}
