import { useState } from "react";
import { useGroupStore } from "@/stores/groupStore";
import type { Group } from "@/types";

interface GroupListProps {
  onEdit?: (group: Group) => void;
  onDelete?: (group: Group) => void;
}

export function GroupList({ onEdit, onDelete }: GroupListProps) {
  const { getGroupsInOrder, getChildGroups, reorderGroups } = useGroupStore();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const sortedGroups = getGroupsInOrder();
  const rootGroups = sortedGroups.filter((g) => !g.parentId);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleDragStart = (id: string) => {
    setDraggedId(id);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;

    // Reorder groups
    const currentOrder = sortedGroups.map((g) => g.id);
    const draggedIndex = currentOrder.indexOf(draggedId);
    const targetIndex = currentOrder.indexOf(targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Move dragged item to target position
    const newOrder = [...currentOrder];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, draggedId);

    reorderGroups(newOrder);
  };

  const renderGroup = (group: Group, level: number = 0) => {
    const children = getChildGroups(group.id).sort((a, b) => a.order - b.order);
    const isExpanded = expandedIds.has(group.id);
    const hasChildren = children.length > 0;

    return (
      <div key={group.id} className="group-item">
        <div
          draggable
          onDragStart={() => handleDragStart(group.id)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => handleDragOver(e, group.id)}
          className={`flex items-center gap-2 p-3 rounded-lg border transition-all cursor-move ${
            draggedId === group.id
              ? "opacity-50 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"
              : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700"
          }`}
          style={{ marginLeft: level * 24 }}
        >
          {/* Expand/collapse button */}
          <button
            onClick={() => hasChildren && toggleExpand(group.id)}
            className={`w-6 h-6 flex items-center justify-center rounded ${
              hasChildren
                ? "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
                : "invisible"
            }`}
          >
            <span
              className={`material-icons text-lg transition-transform ${
                isExpanded ? "rotate-90" : ""
              }`}
            >
              chevron_right
            </span>
          </button>

          {/* Color indicator */}
          <div
            className="w-4 h-4 rounded-full flex-shrink-0"
            style={{ backgroundColor: group.color }}
          />

          {/* Group name */}
          <div className="flex-1 min-w-0">
            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
              {group.name}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {hasChildren && (
                <span>{children.length} sub-group{children.length !== 1 ? "s" : ""}</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => onEdit?.(group)}
              className="p-1.5 text-slate-500 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors"
              title="Edit group"
            >
              <span className="material-icons text-lg">edit</span>
            </button>
            <button
              onClick={() => onDelete?.(group)}
              className="p-1.5 text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
              title="Delete group"
            >
              <span className="material-icons text-lg">delete</span>
            </button>
          </div>

          {/* Drag handle */}
          <div className="text-slate-300 dark:text-slate-600 cursor-grab">
            <span className="material-icons">drag_indicator</span>
          </div>
        </div>

        {/* Children */}
        {isExpanded &&
          children.map((child) => renderGroup(child, level + 1))}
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
    <div className="space-y-2">
      {rootGroups.map((group) => renderGroup(group))}
    </div>
  );
}
