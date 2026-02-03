import { useState, useCallback } from "react";
import { useGroupStore } from "@/stores/groupStore";
import type { Group } from "@/types";

interface GroupListProps {
  onEdit?: (group: Group) => void;
  onDelete?: (group: Group) => void;
}

export function GroupList({ onEdit, onDelete }: GroupListProps) {
  const store = useGroupStore();
  const { getGroupsInOrder, getChildGroups, moveGroupToParent } = store;
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<'before' | 'after' | 'child' | null>(null);
  const [isDragOverRoot, setIsDragOverRoot] = useState(false);

  const sortedGroups = getGroupsInOrder();
  const rootGroups = sortedGroups.filter((g) => !g.parentId);

  const handleDragStart = (id: string) => {
    setDraggedId(id);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
    setDragOverPosition(null);
    setIsDragOverRoot(false);
  };

  const handleDragOver = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!draggedId || draggedId === targetId) {
      setDragOverId(null);
      setDragOverPosition(null);
      return;
    }

    // Check for circular reference
    if (store.isDescendantOf(targetId, draggedId)) {
      setDragOverId(null);
      setDragOverPosition(null);
      return;
    }

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;
    
    // Zones: Top 15% (before), Bottom 15% (after), Middle 70% (child)
    if (y < height * 0.15) {
      setDragOverPosition('before');
    } else if (y > height * 0.85) {
      setDragOverPosition('after');
    } else {
      setDragOverPosition('child');
    }
    
    setDragOverId(targetId);
  }, [draggedId, store]);

  const handleDrop = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!draggedId || draggedId === targetId) return;
    if (!dragOverPosition) return;

    if (store.isDescendantOf(targetId, draggedId)) return;

    const targetGroup = store.getGroup(targetId);
    if (!targetGroup) return;

    if (dragOverPosition === 'child') {
      // Nest as child
      const children = store.getChildGroups(targetId);
      moveGroupToParent(draggedId, targetId, children.length);
    } else {
      // Sibling move
      const newParentId = targetGroup.parentId || null;
      const siblings = Array.from(store.groups.values())
        .filter((g) => g.parentId === newParentId && g.id !== draggedId)
        .sort((a, b) => a.order - b.order);
      
      const targetIndex = siblings.findIndex(g => g.id === targetId);
      
      let newOrder = targetIndex;
      if (dragOverPosition === 'after') {
        newOrder = targetIndex + 1;
      }
      if (targetIndex === -1) newOrder = siblings.length;

      moveGroupToParent(draggedId, newParentId, newOrder);
    }

    setDragOverId(null);
    setDragOverPosition(null);
    setDraggedId(null);
  }, [draggedId, dragOverPosition, store, moveGroupToParent]);

  const handleRootDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!draggedId) return;

    const draggedGroup = store.getGroup(draggedId);
    if (!draggedGroup) return;

    // Move to root level (no parent)
    const rootGroups = Array.from(store.groups.values())
      .filter((g) => !g.parentId && g.id !== draggedId)
      .sort((a, b) => a.order - b.order);

    // Add to end of root groups by default
    const newOrder = rootGroups.length;

    moveGroupToParent(draggedId, null, newOrder);

    setDragOverId(null);
    setDragOverPosition(null);
    setDraggedId(null);
    setIsDragOverRoot(false);
  }, [draggedId, store, moveGroupToParent]);

  const handleRootDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!draggedId) return;
    setIsDragOverRoot(true);
  }, [draggedId]);

  const handleRootDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverRoot(false);
  }, []);

  const getColorShadowClass = (color: string) => {
    // Extract color name from hex or use a mapping
    const colorMap: Record<string, string> = {
      '#ef4444': 'red',
      '#f97316': 'orange',
      '#eab308': 'yellow',
      '#22c55e': 'green',
      '#3b82f6': 'blue',
      '#a855f7': 'purple',
      '#ec4899': 'pink',
      '#06b6d4': 'cyan',
      '#14b8a6': 'teal',
      '#6366f1': 'indigo',
      '#f59e0b': 'amber',
      '#84cc16': 'lime',
      '#10b981': 'emerald',
      '#0ea5e9': 'sky',
      '#8b5cf6': 'violet',
      '#f43f5e': 'rose',
    };
    
    const colorName = colorMap[color.toLowerCase()] || 'blue';
    return `shadow-sm shadow-${colorName}-200`;
  };

  const getIndentClass = () => {
    // Always return empty string - we use inline styles for consistent indentation
    return '';
  };

  const getIndentStyle = (level: number) => {
    // Consistent 40px indentation per level for all depths
    if (level === 0) return undefined;
    return { marginLeft: `${level * 40}px` };
  };

  const renderGroup = (group: Group, level: number = 0) => {
    const children = getChildGroups(group.id).sort((a, b) => a.order - b.order);
    const hasChildren = children.length > 0;
    const isChild = level > 0;
    const isDragged = draggedId === group.id;
    const isDragOver = dragOverId === group.id && !isDragged;

    // Check if dropping would create circular reference
    const wouldCreateCircularRef = draggedId && store.isDescendantOf(group.id, draggedId);
    const isValidDropTarget = isDragOver && !wouldCreateCircularRef && draggedId !== group.id;
    const isInvalidDropTarget = isDragOver && wouldCreateCircularRef;
    
    const isChildDrop = isValidDropTarget && dragOverPosition === 'child';

    return (
      <div key={group.id} className="group-item mb-3 last:mb-0 relative">
        {/* Drop indicator - before */}
        {isValidDropTarget && dragOverPosition === 'before' && (
          <div 
            className={`absolute -top-1 left-0 right-0 h-1 bg-blue-500 rounded-full ${getIndentClass()}`} 
            style={getIndentStyle(level)}
          />
        )}
        <div
          draggable
          onDragStart={() => handleDragStart(group.id)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => handleDragOver(e, group.id)}
          onDrop={(e) => handleDrop(e, group.id)}
          className={`flex items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:shadow-sm transition-all ${
            isDragged
              ? "opacity-40 bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 scale-[1.02] shadow-lg"
              : isChildDrop
                ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 dark:border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800 shadow-md scale-[1.01]"
                : isValidDropTarget
                  ? "border-blue-400 dark:border-blue-600 shadow-sm"
                  : isInvalidDropTarget
                    ? "border-red-300 dark:border-red-700 bg-red-50/50 dark:bg-red-900/10"
                    : ""
          } ${isChild ? "p-4" : "p-4"} ${getIndentClass()}`}
          style={getIndentStyle(level)}
        >
          {/* Level indicator for nested items */}
          {level > 0 && (
            <div className="flex items-center text-xs text-slate-400 font-mono whitespace-nowrap">
              <span className="material-icons text-[14px]">subdirectory_arrow_right</span>
              <span className="ml-0.5">L{level}</span>
            </div>
          )}

          {/* Color indicator */}
          <div
            className={`w-3 h-3 rounded-full flex-shrink-0 ${getColorShadowClass(group.color)}`}
            style={{ backgroundColor: group.color }}
          />

          {/* Group name */}
          <div className="flex-1 min-w-0">
            <div className={`font-bold uppercase tracking-tight text-slate-800 dark:text-slate-100 truncate ${isChild ? "text-sm" : ""}`}>
              {group.name}
            </div>
            {!isChild && hasChildren && (
              <div className="text-xs text-slate-400 font-medium mt-0.5">
                {children.length} sub-group{children.length !== 1 ? "s" : ""}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit?.(group)}
              className={`text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-600 p-1.5 rounded-md transition-colors`}
              title="Edit group"
            >
              <span className={`material-icons ${isChild ? "text-[18px]" : "text-[20px]"}`}>edit</span>
            </button>
            <button
              onClick={() => onDelete?.(group)}
              className={`text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 p-1.5 rounded-md transition-colors`}
              title="Delete group"
            >
              <span className={`material-icons ${isChild ? "text-[18px]" : "text-[20px]"}`}>delete</span>
            </button>
            <div 
              className="text-slate-400 hover:bg-slate-50 p-1.5 rounded-md cursor-grab active:cursor-grabbing transition-colors"
              title="Drag to reorder"
            >
              <span className={`material-icons ${isChild ? "text-[18px]" : "text-[20px]"}`}>drag_indicator</span>
            </div>
          </div>
        </div>

        {/* Children - always show */}
        {hasChildren && (
          <div className="mt-2">
            {children.map((child) => renderGroup(child, level + 1))}
          </div>
        )}
        {/* Drop indicator - after */}
        {isValidDropTarget && dragOverPosition === 'after' && (
          <div 
            className={`absolute -bottom-1 left-0 right-0 h-1 bg-blue-500 rounded-full ${getIndentClass()}`} 
            style={getIndentStyle(level)}
          />
        )}
      </div>
    );
  };

  if (rootGroups.length === 0) {
    return (
      <div className="text-center p-8 text-slate-500 dark:text-slate-400">
        <span className="material-icons text-4xl mb-2">folder_off</span>
        <p>No groups created yet</p>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleRootDragOver}
      onDragLeave={handleRootDragLeave}
      onDrop={handleRootDrop}
      className={`min-h-[200px] relative transition-colors ${
        isDragOverRoot && draggedId
          ? 'bg-blue-50/50 dark:bg-blue-900/10'
          : ''
      }`}
    >
      {/* Root drop zone overlay - absolutely positioned so it doesn't affect layout */}
      {isDragOverRoot && draggedId && (
        <div className="absolute inset-0 pointer-events-none outline-2 outline-dashed outline-blue-300 dark:outline-blue-700 rounded-xl" />
      )}
      {rootGroups.map((group) => renderGroup(group))}
      {isDragOverRoot && draggedId && rootGroups.length === 0 && (
        <div className="text-center p-8 text-blue-500 dark:text-blue-400">
          <span className="material-icons text-3xl mb-2">folder_open</span>
          <p className="text-sm font-medium">Drop here to move to root level</p>
        </div>
      )}
    </div>
  );
}
