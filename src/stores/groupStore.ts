/**
 * Group Store - Zustand store for managing user-defined groups
 * Supports hierarchical groups with parent-child relationships
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import type { Group, GroupWithChildren } from '@/types';

// Enable MapSet plugin for Immer
enableMapSet();

// Default groups (migrated from old tier system)
export const DEFAULT_GROUPS: Omit<Group, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'STRATEGIC',
    color: '#ef4444', // Red
    order: 0,
    icon: 'diamond',
  },
  {
    name: 'PORTFOLIO',
    color: '#8b5cf6', // Violet
    order: 1,
    icon: 'diamond',
  },
  {
    name: 'TEAM',
    color: '#06b6d4', // Cyan
    order: 2,
    icon: 'diamond',
  },
];

// Storage key
const STORAGE_KEY = 'squadview-groups';

// Store state interface
interface GroupState {
  groups: Map<string, Group>;
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface GroupActions {
  // Group CRUD operations
  addGroup: (group: Omit<Group, 'id' | 'createdAt' | 'updatedAt'>) => Group;
  updateGroup: (id: string, updates: Partial<Omit<Group, 'id' | 'createdAt'>>) => void;
  deleteGroup: (id: string, reparentChildren?: boolean) => void;
  getGroup: (id: string) => Group | undefined;
  getGroupByName: (name: string) => Group | undefined;

  // Parent-child relationship management
  setParentGroup: (childId: string, parentId: string) => void;
  removeParentGroup: (childId: string) => void;
  moveGroupToParent: (groupId: string, newParentId: string | null, newOrder?: number) => void;
  getChildGroups: (parentId: string) => Group[];
  getGroupHierarchy: () => GroupWithChildren[];
  getGroupLevel: (groupId: string) => number;
  isDescendantOf: (groupId: string, ancestorId: string) => boolean;

  // Ordering
  reorderGroups: (groupIds: string[]) => void;
  moveGroup: (groupId: string, newOrder: number) => void;
  getGroupsInOrder: () => Group[];

  // Utility
  getAllRootGroups: () => Group[];
  getGroupTree: (groupId: string) => GroupWithChildren | undefined;

  // Persistence
  persist: () => void;
  hydrate: () => void;
  clear: () => void;
  resetToDefault: () => void;
}

// Combined store type
type GroupStore = GroupState & GroupActions;

// Generate unique ID
const generateId = (): string => {
  return `group-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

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
  isLoading: false,
  error: null,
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
      set((state) => {
        const groupToDelete = state.groups.get(id);
        if (!groupToDelete) return;

        // Handle children
        if (reparentChildren && groupToDelete.parentId) {
          // Reparent children to the deleted group's parent
          state.groups.forEach((group) => {
            if (group.parentId === id) {
              group.parentId = groupToDelete.parentId;
              group.updatedAt = new Date();
            }
          });
        } else {
          // Or delete all children recursively
          const childrenToDelete: string[] = [];
          state.groups.forEach((group) => {
            if (group.parentId === id) {
              childrenToDelete.push(group.id);
            }
          });
          childrenToDelete.forEach((childId) => {
            state.groups.delete(childId);
          });
        }

        state.groups.delete(id);
      });
      get().persist();
    },

    getGroup: (id) => {
      return get().groups.get(id);
    },

    getGroupByName: (name) => {
      return Array.from(get().groups.values()).find(
        (group) => group.name.toLowerCase() === name.toLowerCase()
      );
    },

    // Parent-child relationship management
    setParentGroup: (childId, parentId) => {
      // Prevent circular references
      if (get().isDescendantOf(parentId, childId)) {
        console.error('Cannot set parent: would create circular reference');
        return;
      }

      set((state) => {
        const child = state.groups.get(childId);
        if (child) {
          child.parentId = parentId;
          child.updatedAt = new Date();
        }
      });
      get().persist();
    },

    removeParentGroup: (childId) => {
      set((state) => {
        const child = state.groups.get(childId);
        if (child) {
          child.parentId = undefined;
          child.updatedAt = new Date();
        }
      });
      get().persist();
    },

    getChildGroups: (parentId) => {
      return Array.from(get().groups.values()).filter(
        (group) => group.parentId === parentId
      );
    },

    getGroupHierarchy: () => {
      const groups = Array.from(get().groups.values());
      const buildTree = (parentId: string | undefined, level: number): GroupWithChildren[] => {
        return groups
          .filter((group) => group.parentId === parentId)
          .sort((a, b) => a.order - b.order)
          .map((group) => ({
            ...group,
            children: buildTree(group.id, level + 1),
            level,
          }));
      };
      return buildTree(undefined, 0);
    },

    getGroupLevel: (groupId) => {
      let level = 0;
      let currentId: string | undefined = groupId;
      const visited = new Set<string>();

      while (currentId) {
        if (visited.has(currentId)) {
          // Circular reference detected, break
          break;
        }
        visited.add(currentId);

        const group = get().groups.get(currentId);
        if (!group || !group.parentId) break;
        level++;
        currentId = group.parentId;
      }

      return level;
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

    // Ordering
    reorderGroups: (groupIds) => {
      set((state) => {
        groupIds.forEach((id, index) => {
          const group = state.groups.get(id);
          if (group) {
            group.order = index;
            group.updatedAt = new Date();
          }
        });
      });
      get().persist();
    },

    moveGroup: (groupId, newOrder) => {
      set((state) => {
        const group = state.groups.get(groupId);
        if (!group) return;

        const oldOrder = group.order;
        const siblings = Array.from(state.groups.values()).filter(
          (g) => g.parentId === group.parentId
        );

        // Update other groups' orders
        siblings.forEach((sibling) => {
          if (sibling.id === groupId) return;

          if (oldOrder < newOrder) {
            // Moving down: decrease orders of groups in between
            if (sibling.order > oldOrder && sibling.order <= newOrder) {
              sibling.order--;
              sibling.updatedAt = new Date();
            }
          } else {
            // Moving up: increase orders of groups in between
            if (sibling.order >= newOrder && sibling.order < oldOrder) {
              sibling.order++;
              sibling.updatedAt = new Date();
            }
          }
        });

        group.order = newOrder;
        group.updatedAt = new Date();
      });
      get().persist();
    },

    moveGroupToParent: (groupId, newParentId, newOrder) => {
      // Validate that the group exists
      const group = get().groups.get(groupId);
      if (!group) {
        console.error('Cannot move group: group not found');
        return;
      }

      // Prevent circular reference: newParentId cannot be a descendant of groupId
      if (newParentId && get().isDescendantOf(newParentId, groupId)) {
        console.error('Cannot move group: would create circular reference');
        return;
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
    },

    getGroupsInOrder: () => {
      return Array.from(get().groups.values()).sort((a, b) => {
        // First sort by parent (root groups first)
        if (!a.parentId && b.parentId) return -1;
        if (a.parentId && !b.parentId) return 1;
        // Then by order
        return a.order - b.order;
      });
    },

    // Utility
    getAllRootGroups: () => {
      return Array.from(get().groups.values())
        .filter((group) => !group.parentId)
        .sort((a, b) => a.order - b.order);
    },

    getGroupTree: (groupId) => {
      const group = get().groups.get(groupId);
      if (!group) return undefined;

      const buildTree = (id: string, level: number): GroupWithChildren => {
        const g = get().groups.get(id)!;
        const children = get()
          .getChildGroups(id)
          .sort((a, b) => a.order - b.order)
          .map((child) => buildTree(child.id, level + 1));

        return {
          ...g,
          children,
          level,
        };
      };

      return buildTree(groupId, 0);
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
        }
      } catch (error) {
        console.error('Failed to hydrate groups:', error);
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

// Auto-hydrate on import
useGroupStore.getState().hydrate();
