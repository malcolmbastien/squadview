import { useState, useCallback, useMemo } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useGroupStore } from "@/stores/groupStore";
import { useCardStore } from "@/stores/cardStore";
import { buildGroupTree } from "@/utils/groupTree";
import type { GroupWithChildren } from "@/types";

interface OrganizationTreeProps {
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
  onEditStructure?: () => void;
}

/** A group has entities when it or any descendant owns at least one card. */
function hasEntities(
  group: GroupWithChildren,
  groupsWithCards: Set<string>
): boolean {
  return (
    groupsWithCards.has(group.id) ||
    group.children.some((child) => hasEntities(child, groupsWithCards))
  );
}

function GroupTreeNode({
  group,
  level,
  selectedGroupId,
  onSelectGroup,
  expandedGroups,
  toggleExpanded,
  groupsWithCards,
}: {
  group: GroupWithChildren;
  level: number;
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
  expandedGroups: Set<string>;
  toggleExpanded: (groupId: string) => void;
  groupsWithCards: Set<string>;
}) {
  const isSelected = selectedGroupId === group.id;
  const hasChildren = group.children.length > 0;
  const isExpanded = expandedGroups.has(group.id);
  const isEmpty = !hasEntities(group, groupsWithCards);
  const { setNodeRef, isOver } = useDroppable({
    id: `group-drop-${group.id}`,
    data: { groupId: group.id },
  });

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleExpanded(group.id);
  };

  return (
    <div className="flex flex-col">
      <div
        ref={setNodeRef}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        title={isEmpty ? "No items in this group" : undefined}
        data-empty={isEmpty || undefined}
        onClick={() => onSelectGroup(group.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectGroup(group.id);
          }
        }}
        className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all group/node ${
          isOver
            ? "ring-2 ring-primary bg-primary/10"
            : isSelected
              ? "bg-primary/10 text-primary"
              : isEmpty
                ? "text-slate-500 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        }`}
        style={{ marginLeft: `${level * 16}px` }}
      >
        <div className="flex items-center justify-center w-4 h-4 shrink-0">
          {hasChildren ? (
            <span
              onClick={handleToggle}
              className="material-icons text-[18px] text-slate-500 hover:text-primary transition-colors"
            >
              {isExpanded ? "keyboard_arrow_down" : "keyboard_arrow_right"}
            </span>
          ) : (
            <div
              className={`w-1.5 h-1.5 rounded-full ${
                isEmpty
                  ? "bg-slate-200 dark:bg-slate-800"
                  : "bg-slate-200 dark:bg-slate-700"
              }`}
            />
          )}
        </div>
        <span
          className={`material-icons text-[18px] shrink-0 ${
            isSelected
              ? "text-primary"
              : isEmpty
                ? "text-slate-300 dark:text-slate-600"
                : "text-slate-500"
          }`}
        >
          {group.icon || (hasChildren ? "memory" : "description")}
        </span>
        <p
          className={`text-sm ${isSelected ? "font-bold" : "font-medium"} truncate flex-1`}
        >
          {group.name}
        </p>
        {isSelected && (
          <div className="w-1 h-4 bg-primary rounded-full shrink-0" />
        )}
      </div>

      {hasChildren && isExpanded && (
        <div className="flex flex-col mt-0.5">
          {group.children.map((child) => (
            <GroupTreeNode
              key={child.id}
              group={child}
              level={level + 1}
              selectedGroupId={selectedGroupId}
              onSelectGroup={onSelectGroup}
              expandedGroups={expandedGroups}
              toggleExpanded={toggleExpanded}
              groupsWithCards={groupsWithCards}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function OrganizationTree({
  selectedGroupId,
  onSelectGroup,
  onEditStructure,
}: OrganizationTreeProps) {
  const groupsMap = useGroupStore((state) => state.groups);
  const cards = useCardStore((state) => state.cards);

  // Re-compute hierarchy whenever the groups map changes
  const hierarchy = useMemo(() => buildGroupTree(groupsMap), [groupsMap]);

  // Group ids that own at least one card directly; emptiness is evaluated per
  // subtree so a parent with populated children is not dimmed.
  const groupsWithCards = useMemo(() => {
    const ids = new Set<string>();
    cards.forEach((card) => {
      if (card.groupId) ids.add(card.groupId);
    });
    return ids;
  }, [cards]);

  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => {
    const parentIds = new Set<string>();
    const collectParentIds = (items: GroupWithChildren[]) => {
      items.forEach(item => {
        if (item.children.length > 0) {
          parentIds.add(item.id);
          collectParentIds(item.children);
        }
      });
    };
    collectParentIds(hierarchy);
    return parentIds;
  });

  const toggleExpanded = useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  }, []);

  if (hierarchy.length === 0) {
    return (
      <div className="p-4 text-center text-slate-500 dark:text-slate-400">
        <span className="material-icons text-3xl mb-2">folder_off</span>
        <p className="text-xs">No groups defined</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col gap-6">
        {/* Header - Global View Action */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={selectedGroupId === null}
          onClick={() => onSelectGroup(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelectGroup(null);
            }
          }}
          className={`flex gap-3 items-center p-2 rounded-xl cursor-pointer transition-all ${
            selectedGroupId === null 
              ? "bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200 dark:ring-slate-700" 
              : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
          }`}
        >
          <div className={`rounded-lg p-2 flex items-center justify-center ${
            selectedGroupId === null ? "bg-primary text-white shadow-md shadow-primary/20" : "bg-primary/10 text-primary"
          }`}>
            <span className="material-icons">corporate_fare</span>
          </div>
          <div className="flex flex-col">
            <h1 className="text-[#111318] dark:text-white text-sm font-bold">Enterprise Manager</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs">Global Operations</p>
          </div>
        </div>

        {/* Org Structure Section */}
        <div className="flex flex-col flex-1 min-h-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2">
            Org Structure
          </p>
          <div className="flex flex-col gap-1 overflow-y-auto flex-1 custom-scrollbar pr-2">
            {hierarchy.map((group) => (
              <GroupTreeNode
                key={group.id}
                group={group}
                level={0}
                selectedGroupId={selectedGroupId}
                onSelectGroup={onSelectGroup}
                expandedGroups={expandedGroups}
                toggleExpanded={toggleExpanded}
                groupsWithCards={groupsWithCards}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Footer Action */}
      <div className="mt-auto pt-4">
        <button 
          onClick={onEditStructure}
          className="flex w-full items-center justify-center gap-2 rounded-lg h-11 bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-blue-700 transition-all"
        >
          <span className="material-icons text-[20px]">account_tree</span>
          <span>Edit Structure</span>
        </button>
      </div>
    </div>
  );
}

export default OrganizationTree;
