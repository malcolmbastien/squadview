import { create } from 'zustand';
import type { HealthFinding } from '@/utils/modelHealth';

export interface ConfirmRequest {
  title: string;
  description: string;
  findings?: HealthFinding[];
  criticalityNote?: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

interface ConfirmState {
  request: ConfirmRequest | null;
  open: (request: ConfirmRequest) => void;
  close: () => void;
}

export const useConfirmStore = create<ConfirmState>((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}));
