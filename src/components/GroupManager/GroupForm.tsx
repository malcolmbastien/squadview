import { useState } from "react";
import { useGroupStore } from "@/stores/groupStore";
import type { Group } from "@/types";

interface GroupFormProps {
  group?: Group;
  onSave?: () => void;
  onCancel?: () => void;
}

export function GroupForm({ group, onSave, onCancel }: GroupFormProps) {
  const { addGroup, updateGroup, groups } = useGroupStore();
  const [name, setName] = useState(group?.name ?? "");
  const [color, setColor] = useState(group?.color ?? "#3b82f6");
  const [parentId, setParentId] = useState<string>(group?.parentId ?? "");
  const [error, setError] = useState<string | null>(null);

  // Get available parent groups (excluding current group and its descendants)
  const availableParents = Array.from(groups.values()).filter((g) => {
    if (g.id === group?.id) return false;
    // Prevent selecting a descendant as parent (would create cycle)
    if (group) {
      let currentId: string | undefined = g.id;
      while (currentId) {
        const current = groups.get(currentId);
        if (current?.parentId === group.id) return false;
        currentId = current?.parentId;
      }
    }
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Group name is required");
      return;
    }

    // Check for duplicate names (case-insensitive)
    const existingGroup = Array.from(groups.values()).find(
      (g) =>
        g.name.toLowerCase() === name.trim().toLowerCase() && g.id !== group?.id
    );
    if (existingGroup) {
      setError("A group with this name already exists");
      return;
    }

    const groupData = {
      name: name.trim(),
      color,
      order: group?.order ?? groups.size,
      parentId: parentId || undefined,
      icon: group?.icon,
    };

    if (group) {
      updateGroup(group.id, groupData);
    } else {
      addGroup(groupData);
    }

    onSave?.();
  };

  const presetColors = [
    "#ef4444", // Red
    "#f97316", // Orange
    "#f59e0b", // Amber
    "#84cc16", // Lime
    "#10b981", // Emerald
    "#06b6d4", // Cyan
    "#3b82f6", // Blue
    "#6366f1", // Indigo
    "#8b5cf6", // Violet
    "#a855f7", // Purple
    "#d946ef", // Fuchsia
    "#f43f5e", // Rose
    "#64748b", // Slate
    "#374151", // Dark gray
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm">
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="group-name"
          className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1"
        >
          Group Name
        </label>
        <input
          id="group-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter group name"
          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Color
        </label>
        <div className="flex flex-wrap gap-2">
          {presetColors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-8 h-8 rounded-full transition-all ${
                color === c
                  ? "ring-2 ring-offset-2 ring-slate-400 scale-110"
                  : "hover:scale-105"
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Select color ${c}`}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Custom:
          </span>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-10 h-8 rounded cursor-pointer"
          />
          <span className="text-xs text-slate-500 font-mono">{color}</span>
        </div>
      </div>

      {availableParents.length > 0 && (
        <div>
          <label
            htmlFor="group-parent"
            className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1"
          >
            Parent Group (optional)
          </label>
          <select
            id="group-parent"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">No parent (root group)</option>
            {availableParents
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Child groups appear as sub-groups within their parent in the Network
            View
          </p>
        </div>
      )}

      <div className="flex gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
        <button
          type="submit"
          className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-md font-medium transition-colors"
        >
          {group ? "Update Group" : "Create Group"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md font-medium transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
