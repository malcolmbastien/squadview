/**
 * Bounded undo/redo history across the data stores.
 * Registered once on import; store subscriptions push the PREVIOUS state so
 * undo restores what existed before a mutation.
 */

import { create } from 'zustand';
import { useCardStore } from './cardStore';
import { useGroupStore } from './groupStore';
import { useNetworkStore } from './networkStore';
import { useThemeStore } from './themeStore';
import type { Card, Connection, Group } from '@/types';

export interface Snapshot {
  cards: Card[];
  connections: Connection[];
  groups: Group[];
  nodePositions: Record<string, { x: number; y: number }>;
  isDarkMode: boolean;
}

const LIMIT = 50;
let restoring = false;
let baseline: Snapshot = structuredClone(capture());
let baselineJson = JSON.stringify(baseline);

function capture(): Snapshot {
  return {
    cards: Array.from(useCardStore.getState().cards.values()),
    connections: Array.from(useCardStore.getState().connections.values()),
    groups: Array.from(useGroupStore.getState().groups.values()),
    nodePositions: useNetworkStore.getState().nodePositions,
    isDarkMode: useThemeStore.getState().isDarkMode,
  };
}

function syncBaseline(snapshot: Snapshot): void {
  baseline = structuredClone(snapshot);
  baselineJson = JSON.stringify(baseline);
}

function restore(snapshot: Snapshot): void {
  restoring = true;
  try {
    useGroupStore.getState().replaceGroups(snapshot.groups);
    useCardStore.getState().replaceData(snapshot.cards, snapshot.connections);
    const network = useNetworkStore.getState();
    network.clearPositions();
    network.setNodePositions(snapshot.nodePositions);
    useThemeStore.getState().setDarkMode(snapshot.isDarkMode);
    syncBaseline(snapshot);
  } finally {
    restoring = false;
  }
}

interface HistoryState {
  past: Snapshot[];
  future: Snapshot[];
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  past: [],
  future: [],
  undo: () => {
    const { past, future } = get();
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    set({ past: past.slice(0, -1), future: [capture(), ...future] });
    restore(previous);
  },
  redo: () => {
    const { past, future } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({ past: [...past, capture()], future: future.slice(1) });
    restore(next);
  },
  reset: () => {
    syncBaseline(capture());
    set({ past: [], future: [] });
  },
}));

let registered = false;
export function registerHistory(): void {
  if (registered) return;
  registered = true;

  const record = () => {
    if (restoring) return;
    const current = capture();
    const json = JSON.stringify(current);
    if (json === baselineJson) return;
    useHistoryStore.setState((state) => ({
      past: [...state.past, baseline].slice(-LIMIT),
      future: [],
    }));
    baseline = structuredClone(current);
    baselineJson = json;
  };

  useCardStore.subscribe(record);
  useGroupStore.subscribe(record);
  useNetworkStore.subscribe(record);
  useThemeStore.subscribe(record);
}

registerHistory();
