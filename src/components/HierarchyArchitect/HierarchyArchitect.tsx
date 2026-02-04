import { useState, useCallback, useMemo } from "react";
import { useGroupStore } from "@/stores/groupStore";
import { useCardStore } from "@/stores/cardStore";
import type { GroupWithChildren } from "@/types";

interface HierarchyArchitectProps {
  onClose: () => void;
  onEditGroup: (groupId: string) => void;
  onAddGroup: (parentId?: string) => void;
}

interface HierarchyNodeProps {
  group: GroupWithChildren;
  level: number;
  isLast: boolean;
  draggedId: string | null;
  dragOverId: string | null;
  dragOverPosition: "before" | "after" | "child" | null;
  onEditGroup: (groupId: string) => void;
  onAddGroup: (parentId?: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, targetId: string) => void;
  onDrop: (e: React.DragEvent, targetId: string) => void;
}

function HierarchyNode({
  group,
  level,
  isLast,
  draggedId,
  dragOverId,
  dragOverPosition,
  onEditGroup,
  onAddGroup,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: HierarchyNodeProps) {
  const store = useGroupStore();
  const cards = useCardStore((state) => state.cards);

  const childCardsCount = Array.from(cards.values()).filter(
    (c) => c.groupId === group.id,
  ).length;
  const childGroupsCount = group.children.length;

  const isDragged = draggedId === group.id;
  const isDragOver = dragOverId === group.id && !isDragged;

  // Check if dropping would create circular reference
  const wouldCreateCircularRef =
    draggedId && store.isDescendantOf(group.id, draggedId);
  const isValidDropTarget = isDragOver && !wouldCreateCircularRef;
  const isInvalidDropTarget = isDragOver && wouldCreateCircularRef;

  const isChildDrop = isValidDropTarget && dragOverPosition === "child";

  return (
    <div className="flex flex-col gap-3 relative">
      {level > 0 && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: `${(level - 1) * 48 + 24}px`,
            top: 0,
            bottom: 0,
            width: "24px",
          }}
        >
          {/* Vertical Stem */}
          <div
            className="absolute w-[2px] bg-slate-200 dark:bg-slate-800"
            style={{
              top: "-12px", // Connect to previous sibling/gap center
              bottom: isLast ? "calc(100% - 36px)" : "-12px", // Stop at center if last, else go to next sibling
              left: 0,
            }}
          ></div>
          {/* Horizontal Branch */}
          <div
            className="absolute h-[2px] bg-slate-200 dark:bg-slate-800"
            style={{
              top: "36px", // Center of 72px row
              left: 0,
              width: "24px",
            }}
          ></div>
        </div>
      )}

      {/* Drop indicator - before */}
      {isValidDropTarget && dragOverPosition === "before" && (
        <div
          className="absolute -top-1.5 left-0 right-0 h-1 bg-blue-500 rounded-full z-10"
          style={{ marginLeft: `${level * 48}px` }}
        />
      )}

      {/* Node Row */}
      <div
        draggable
        onDragStart={() => onDragStart(group.id)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => onDragOver(e, group.id)}
        onDrop={(e) => onDrop(e, group.id)}
        className={`flex items-center gap-4 border px-4 min-h-[72px] py-2 justify-between rounded-xl transition-all relative z-10 ${
          isDragged
            ? "opacity-40 bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 scale-[1.02] shadow-lg"
            : isChildDrop
              ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 dark:border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800 shadow-md scale-[1.01]"
              : isValidDropTarget
                ? "bg-white dark:bg-slate-900 border-blue-400 dark:border-blue-600 shadow-sm"
                : isInvalidDropTarget
                  ? "bg-red-50/50 dark:bg-red-900/10 border-red-300 dark:border-red-700"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md cursor-grab active:cursor-grabbing"
        } group`}
        style={{ marginLeft: `${level * 48}px` }}
      >
        <div className="flex items-center gap-4">
          <div className="text-slate-400 group-hover:text-primary flex items-center justify-center rounded-lg bg-slate-50 dark:bg-slate-800 shrink-0 size-10">
            <span className="material-icons">drag_indicator</span>
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <p
                className={`text-slate-900 dark:text-white text-base font-bold line-clamp-1 ${isChildDrop ? "text-blue-600" : ""}`}
              >
                {group.name}
              </p>
              {level === 0 && (
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold uppercase tracking-wider">
                  Root
                </span>
              )}
            </div>
            <p className="text-slate-500 text-sm font-normal">
              {childGroupsCount} Groups • {childCardsCount} Objects
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-4">
          <button
            onClick={() => onAddGroup(group.id)}
            className="p-2 text-slate-400 hover:text-primary transition-colors"
            title="Add sub-group"
          >
            <span className="material-icons">add_circle</span>
          </button>
          <button
            onClick={() => onEditGroup(group.id)}
            className="p-2 text-slate-400 hover:text-primary transition-colors"
            title="Edit group"
          >
            <span className="material-icons">edit</span>
          </button>
          <div className="flex size-7 items-center justify-center">
            <div
              className="size-3 rounded-full"
              style={{ backgroundColor: group.color }}
            ></div>
          </div>
        </div>
      </div>

      {/* Children */}
      {group.children.map((child, index) => (
        <HierarchyNode
          key={child.id}
          group={child}
          level={level + 1}
          isLast={index === group.children.length - 1}
          draggedId={draggedId}
          dragOverId={dragOverId}
          dragOverPosition={dragOverPosition}
          onEditGroup={onEditGroup}
          onAddGroup={onAddGroup}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragOver={onDragOver}
          onDrop={onDrop}
        />
      ))}

      {/* Drop indicator - after */}
      {isValidDropTarget && dragOverPosition === "after" && (
        <div
          className="absolute -bottom-1.5 left-0 right-0 h-1 bg-blue-500 rounded-full z-10"
          style={{ marginLeft: `${level * 48}px` }}
        />
      )}
    </div>
  );
}

export function HierarchyArchitect({
  onClose,
  onEditGroup,
  onAddGroup,
}: HierarchyArchitectProps) {
  const groupsMap = useGroupStore((state) => state.groups);
  const moveGroupToParent = useGroupStore((state) => state.moveGroupToParent);
  const isDescendantOf = useGroupStore((state) => state.isDescendantOf);
  const getGroup = useGroupStore((state) => state.getGroup);
  const getChildGroups = useGroupStore((state) => state.getChildGroups);

  // Re-compute hierarchy whenever the groups map changes
  const hierarchy = useMemo(() => {
    const allGroups = Array.from(groupsMap.values());

    const buildTree = (
      parentId: string | undefined,
      level: number,
    ): GroupWithChildren[] => {
      return allGroups
        .filter((group) => group.parentId === parentId)
        .sort((a, b) => a.order - b.order)
        .map((group) => ({
          ...group,
          children: buildTree(group.id, level + 1),
          level,
        }));
    };

    return buildTree(undefined, 0);
  }, [groupsMap]);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<
    "before" | "after" | "child" | null
  >(null);
  const [isDragOverRoot, setIsDragOverRoot] = useState(false);

  const handleDragStart = useCallback((id: string) => {
    setDraggedId(id);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDragOverId(null);
    setDragOverPosition(null);
    setIsDragOverRoot(false);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, targetId: string) => {
      e.preventDefault();
      e.stopPropagation();

      if (!draggedId || draggedId === targetId) {
        setDragOverId(null);
        setDragOverPosition(null);
        return;
      }

      if (isDescendantOf(targetId, draggedId)) {
        setDragOverId(null);
        setDragOverPosition(null);
        return;
      }

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const y = e.clientY - rect.top;
      const height = rect.height;

      if (y < height * 0.2) {
        setDragOverPosition("before");
      } else if (y > height * 0.8) {
        setDragOverPosition("after");
      } else {
        setDragOverPosition("child");
      }

      setDragOverId(targetId);
    },
    [draggedId, isDescendantOf],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent, targetId: string) => {
      e.preventDefault();
      e.stopPropagation();

      if (!draggedId || draggedId === targetId || !dragOverPosition) return;
      if (isDescendantOf(targetId, draggedId)) return;

      const targetGroup = getGroup(targetId);
      if (!targetGroup) return;

      if (dragOverPosition === "child") {
        const children = getChildGroups(targetId);
        moveGroupToParent(draggedId, targetId, children.length);
      } else {
        const newParentId = targetGroup.parentId || null;
        const siblings = Array.from(groupsMap.values())
          .filter(
            (g) =>
              g.parentId === (newParentId ?? undefined) && g.id !== draggedId,
          )
          .sort((a, b) => a.order - b.order);

        const targetIndex = siblings.findIndex((g) => g.id === targetId);
        let newOrder = targetIndex;
        if (dragOverPosition === "after") {
          newOrder = targetIndex + 1;
        }
        if (targetIndex === -1) newOrder = siblings.length;

        moveGroupToParent(draggedId, newParentId, newOrder);
      }

      handleDragEnd();
    },
    [
      draggedId,
      dragOverPosition,
      isDescendantOf,
      getGroup,
      getChildGroups,
      groupsMap,
      moveGroupToParent,
      handleDragEnd,
    ],
  );

  const handleRootDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!draggedId) return;

      const rootGroups = Array.from(groupsMap.values())
        .filter((g) => !g.parentId && g.id !== draggedId)
        .sort((a, b) => a.order - b.order);

      moveGroupToParent(draggedId, null, rootGroups.length);
      handleDragEnd();
    },
    [draggedId, groupsMap, moveGroupToParent, handleDragEnd],
  );

  return (
    <main
      className="flex-1 overflow-y-auto px-8 py-6 bg-slate-50 dark:bg-slate-950 h-full relative"
      onDragOver={(e) => {
        e.preventDefault();
        if (draggedId) setIsDragOverRoot(true);
      }}
      onDragLeave={() => setIsDragOverRoot(false)}
      onDrop={handleRootDrop}
    >
      {/* Root Drop Hint */}
      {isDragOverRoot && draggedId && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-6 py-3 rounded-full shadow-xl z-50 flex items-center gap-2 animate-bounce">
          <span className="material-icons">vertical_align_top</span>
          <span className="font-bold">Drop here to move to Top Level</span>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <span>Organization</span>
            <span className="material-icons text-xs">chevron_right</span>
            <span className="text-slate-900 dark:text-white font-medium">
              Hierarchy
            </span>
          </div>
          <h1 className="text-slate-900 dark:text-white text-3xl font-bold tracking-tight">
            Organization Hierarchy
          </h1>
          <p className="text-slate-500 text-base">
            Drag and drop groups to restructure your organization.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <span className="material-icons text-sm">close</span>
            <span className="text-sm font-medium">Close</span>
          </button>
        </div>
      </div>

      {/* Structure Area */}
      <div className="max-w-5xl mx-auto flex flex-col gap-3">
        {hierarchy.map((group, index) => (
          <HierarchyNode
            key={group.id}
            group={group}
            level={0}
            isLast={index === hierarchy.length - 1}
            draggedId={draggedId}
            dragOverId={dragOverId}
            dragOverPosition={dragOverPosition}
            onEditGroup={onEditGroup}
            onAddGroup={onAddGroup}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          />
        ))}

        {/* Add New Top Level Button */}
        <div className="mt-8 flex justify-center">
          <button
            onClick={() => onAddGroup(undefined)}
            className="flex items-center gap-2 px-6 py-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 hover:text-primary hover:border-primary hover:bg-primary/[0.02] transition-all w-full max-w-md justify-center group"
          >
            <span className="material-icons group-hover:scale-110 transition-transform">
              add
            </span>
            <span className="font-bold">Add New Top Level Group</span>
          </button>
        </div>
      </div>
    </main>
  );
}

export default HierarchyArchitect;
