/**
 * Group Store - Zustand store for managing user-defined groups
 * Supports hierarchical groups with parent-child relationships
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import { useCardStore } from './cardStore';
import type { Group, Result } from '@/types';

// Enable MapSet plugin for Immer
enableMapSet();

// Storage key
const STORAGE_KEY = 'squadview-groups';

// Store state interface
interface GroupState {
  groups: Map<string, Group>;
}

// Store actions interface
interface GroupActions {
  // Group CRUD operations
  addGroup: (group: Omit<Group, 'id' | 'createdAt' | 'updatedAt'>) => Group;
  updateGroup: (id: string, updates: Partial<Omit<Group, 'id' | 'createdAt'>>) => void;
  deleteGroup: (id: string, reparentChildren?: boolean) => Result<void, string>;
  getGroup: (id: string) => Group | undefined;

  // Parent-child relationship management
  moveGroupToParent: (groupId: string, newParentId: string | null, newOrder?: number) => Result<void, string>;
  getChildGroups: (parentId: string) => Group[];
  isDescendantOf: (groupId: string, ancestorId: string) => boolean;

  // Bulk replacement (import)
  replaceGroups: (groups: Group[]) => void;

  // Persistence
  persist: () => void;
  hydrate: () => void;
  clear: () => void;
  resetToDefault: () => void;
}

// Combined store type
type GroupStore = GroupState & GroupActions;

// Generate collision-safe unique ID
const generateId = (): string => `group-${crypto.randomUUID()}`;

// Create default groups with IDs
const createDefaultGroups = (): Map<string, Group> => {
  const groups = new Map<string, Group>();
  const now = new Date();

  // Create hierarchical structure for a medium technology organization
  const defaultGroups: Group[] = [
    {
      id: "group-executive",
      name: "Executive Leadership",
      color: "#ef4444",
      order: 0,
      icon: "account_balance",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-sales",
      name: "Sales & Marketing",
      color: "#f59e0b",
      order: 1,
      icon: "campaign",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-sales-ops",
      name: "Sales Operations",
      color: "#f59e0b",
      order: 0,
      parentId: "group-sales",
      icon: "settings",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-marketing",
      name: "Growth Marketing",
      color: "#f59e0b",
      order: 1,
      parentId: "group-sales",
      icon: "trending_up",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-technology",
      name: "Technology",
      color: "#3b82f6",
      order: 2,
      icon: "precision_manufacturing",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-engineering",
      name: "Engineering",
      color: "#3b82f6",
      order: 0,
      parentId: "group-technology",
      icon: "memory",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-fe",
      name: "Frontend",
      color: "#3b82f6",
      order: 0,
      parentId: "group-engineering",
      icon: "code",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-be",
      name: "Backend",
      color: "#3b82f6",
      order: 1,
      parentId: "group-engineering",
      icon: "terminal",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-platform",
      name: "Platform & SRE",
      color: "#3b82f6",
      order: 1,
      parentId: "group-technology",
      icon: "cloud",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-product",
      name: "Product & Design",
      color: "#10b981",
      order: 3,
      icon: "design_services",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-ux",
      name: "UX Design",
      color: "#10b981",
      order: 0,
      parentId: "group-product",
      icon: "palette",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "group-pm",
      name: "Product Management",
      color: "#10b981",
      order: 1,
      parentId: "group-product",
      icon: "assignment",
      createdAt: now,
      updatedAt: now,
    },
  ];

  defaultGroups.forEach((g) => groups.set(g.id, g));

  return groups;
};

// Initial state
const initialState: GroupState = {
  groups: createDefaultGroups(),
};

// Create the store
export const useGroupStore = create<GroupStore>()(
  immer((set, get) => ({
    ...initialState,

    // Group CRUD operations
    addGroup: (group) => {
      const id = generateId();
      const now = new Date();
      const newGroup: Group = {
        ...group,
        id,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => {
        state.groups.set(id, newGroup);
      });

      get().persist();
      return newGroup;
    },

    updateGroup: (id, updates) => {
      set((state) => {
        const group = state.groups.get(id);
        if (group) {
          Object.assign(group, updates, { updatedAt: new Date() });
        }
      });
      get().persist();
    },

    deleteGroup: (id, reparentChildren = true) => {
      const groupToDelete = get().groups.get(id);
      if (!groupToDelete) {
        return { success: false, error: 'Group not found' };
      }

      // Collect every descendant before mutating, so a deep hierarchy cannot be
      // left behind with dangling parentId references.
      const descendantIds: string[] = [];
      const collectDescendants = (parentId: string): void => {
        get().groups.forEach((group) => {
          if (group.parentId === parentId) {
            descendantIds.push(group.id);
            collectDescendants(group.id);
          }
        });
      };
      collectDescendants(id);

      const reparent = reparentChildren && !!groupToDelete.parentId;
      set((state) => {
        if (reparent) {
          const newParentId = groupToDelete.parentId;
          state.groups.forEach((group) => {
            if (group.parentId === id) {
              group.parentId = newParentId;
              group.updatedAt = new Date();
            }
          });
        } else {
          const toDelete = new Set([id, ...descendantIds]);
          toDelete.forEach((groupId) => state.groups.delete(groupId));
        }
        // The group itself is removed in both branches.
        state.groups.delete(id);
      });

      // Cards belong to the card store: remove cards in every deleted group and
      // their connections so callers cannot leave orphans behind.
      if (!reparent) {
        useCardStore.getState().deleteCardsByGroups([id, ...descendantIds]);
      }

      get().persist();
      return { success: true, data: undefined };
    },

    getGroup: (id) => {
      return get().groups.get(id);
    },

    // Parent-child relationship management
    getChildGroups: (parentId) => {
      return Array.from(get().groups.values()).filter(
        (group) => group.parentId === parentId
      );
    },

    isDescendantOf: (groupId, ancestorId) => {
      let currentId: string | undefined = groupId;
      const visited = new Set<string>();

      while (currentId) {
        if (visited.has(currentId)) return false; // Circular reference
        visited.add(currentId);

        const group = get().groups.get(currentId);
        if (!group) return false;
        if (group.parentId === ancestorId) return true;
        currentId = group.parentId;
      }

      return false;
    },

    moveGroupToParent: (groupId, newParentId, newOrder) => {
      // Validate that the group exists
      const group = get().groups.get(groupId);
      if (!group) {
        return { success: false, error: 'Cannot move group: group not found' };
      }

      // Prevent circular reference: newParentId cannot be a descendant of groupId
      if (newParentId && get().isDescendantOf(newParentId, groupId)) {
        return { success: false, error: 'Cannot move group: would create a circular reference' };
      }

      const oldParentId = group.parentId;
      const oldOrder = group.order;

      set((state) => {
        const now = new Date();

        // Step 1: Reorder old siblings (remove from old position)
        if (oldParentId !== undefined) {
          const oldSiblings = Array.from(state.groups.values()).filter(
            (g) => g.parentId === oldParentId && g.id !== groupId
          );

          oldSiblings.forEach((sibling) => {
            if (sibling.order > oldOrder) {
              sibling.order--;
              sibling.updatedAt = now;
            }
          });
        } else {
          // Old parent was root
          const oldSiblings = Array.from(state.groups.values()).filter(
            (g) => g.parentId === undefined && g.id !== groupId
          );

          oldSiblings.forEach((sibling) => {
            if (sibling.order > oldOrder) {
              sibling.order--;
              sibling.updatedAt = now;
            }
          });
        }

        // Step 2: Determine new order
        const newSiblings = Array.from(state.groups.values()).filter(
          (g) => g.parentId === (newParentId ?? undefined) && g.id !== groupId
        );

        let targetOrder: number;
        if (newOrder !== undefined) {
          targetOrder = newOrder;
        } else {
          // Default to end of list
          targetOrder = newSiblings.length;
        }

        // Clamp order to valid range
        targetOrder = Math.max(0, Math.min(targetOrder, newSiblings.length));

        // Step 3: Reorder new siblings (make room for the moved group)
        newSiblings.forEach((sibling) => {
          if (sibling.order >= targetOrder) {
            sibling.order++;
            sibling.updatedAt = now;
          }
        });

        // Step 4: Update the moved group
        const movedGroup = state.groups.get(groupId);
        if (movedGroup) {
          movedGroup.parentId = newParentId ?? undefined;
          movedGroup.order = targetOrder;
          movedGroup.updatedAt = now;
        }
      });

      get().persist();
      return { success: true, data: undefined };
    },

    replaceGroups: (groupsData) => {
      set((state) => {
        state.groups = new Map(groupsData.map((group) => [group.id, group]));
      });
      get().persist();
    },

    // Persistence
    persist: () => {
      try {
        const data = Array.from(get().groups.values());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (error) {
        console.error('Failed to persist groups:', error);
      }
    },

    hydrate: () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Group[];
          const groups = new Map<string, Group>();
          parsed.forEach((group) => {
            groups.set(group.id, {
              ...group,
              createdAt: new Date(group.createdAt),
              updatedAt: new Date(group.updatedAt),
            });
          });
          set({ groups });
        } else {
          // Persist the defaults on first load too, so cards always reference
          // groups that exist in storage after a reload.
          get().resetToDefault();
        }
      } catch (error) {
        console.error('Failed to hydrate groups:', error);
        get().resetToDefault();
      }
    },

    clear: () => {
      set({ groups: new Map() });
      localStorage.removeItem(STORAGE_KEY);
    },

    resetToDefault: () => {
      // Clear localStorage first
      localStorage.removeItem(STORAGE_KEY);
      // Create fresh default groups
      const freshGroups = createDefaultGroups();
      set({ groups: freshGroups });
      // Persist the new state
      get().persist();
    },
  }))
);

// Auto-hydrate on import in the browser; tests call hydrate() explicitly.
if (typeof window !== 'undefined' && !import.meta.env.VITEST) {
  useGroupStore.getState().hydrate();
}
