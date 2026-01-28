/**
 * Theme Store - Zustand store for managing dark mode
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

interface ThemeState {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (isDark: boolean) => void;
}

const STORAGE_KEY = 'squadview-theme';

export const useThemeStore = create<ThemeState>()(
  immer((set) => ({
    isDarkMode: false,
    
    toggleDarkMode: () => {
      set((state) => {
        state.isDarkMode = !state.isDarkMode;
        // Persist to localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state.isDarkMode));
          // Apply to document
          if (state.isDarkMode) {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
      });
    },
    
    setDarkMode: (isDark) => {
      set((state) => {
        state.isDarkMode = isDark;
        // Persist to localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(isDark));
          // Apply to document
          if (isDark) {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
      });
    },
  }))
);

// Initialize theme from localStorage on module load
if (typeof window !== 'undefined') {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const isDark = JSON.parse(stored);
    useThemeStore.getState().setDarkMode(isDark);
  }
}
