import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface NodePosition {
  x: number;
  y: number;
}

interface NetworkState {
  nodePositions: Record<string, NodePosition>;
  setNodePosition: (nodeId: string, position: NodePosition) => void;
  setNodePositions: (positions: Record<string, NodePosition>) => void;
  clearPositions: () => void;
}

export const useNetworkStore = create<NetworkState>()(
  persist(
    (set) => ({
      nodePositions: {},
      setNodePosition: (nodeId, position) =>
        set((state) => ({
          nodePositions: {
            ...state.nodePositions,
            [nodeId]: position,
          },
        })),
      setNodePositions: (positions) =>
        set((state) => ({
          nodePositions: {
            ...state.nodePositions,
            ...positions,
          },
        })),
      clearPositions: () => set({ nodePositions: {} }),
    }),
    {
      name: 'squadview-network-storage',
    }
  )
);
