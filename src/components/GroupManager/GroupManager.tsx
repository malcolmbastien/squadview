import { useState } from "react";
import { useGroupStore } from "@/stores/groupStore";
import type { Group } from "@/types";
import { GroupForm } from "./GroupForm";
import { GroupList } from "./GroupList";

interface DeleteConfirmationProps {
  group: Group;
  onConfirm: (reparentChildren: boolean) => void;
  onCancel: () => void;
}

function DeleteConfirmation({
  group,
  onConfirm,
  onCancel,
}: DeleteConfirmationProps) {
  const [reparentChildren, setReparentChildren] = useState(true);
  const childCount = useGroupStore()
    .getChildGroups(group.id)
    .filter((g) => g.parentId === group.id).length;

  return (
    <div className="space-y-4">
      <p className="text-slate-700 dark:text-slate-300">
        Are you sure you want to delete the group{" "}
        <span className="font-semibold" style={{ color: group.color }}>
          {group.name}
        </span>
        ?
      </p>

      {childCount > 0 && (
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded">
          <p className="text-sm text-amber-800 dark:text-amber-200 mb-2">
            This group has {childCount} sub-group
            {childCount !== 1 ? "s" : ""}.
          </p>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={reparentChildren}
              onChange={(e) => setReparentChildren(e.target.checked)}
              className="rounded border-slate-300"
            />
            Reparent sub-groups to this group's parent (if unchecked, they will
            be deleted)
          </label>
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <button
          onClick={() => onConfirm(reparentChildren)}
          className="flex-1 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md font-medium transition-colors"
        >
          Delete
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md font-medium transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

interface GroupManagerProps {
  isOpen: boolean;
  onClose: () => void;
  initialGroupId?: string;
}

export function GroupManager({ isOpen, onClose, initialGroupId }: GroupManagerProps) {
  const { deleteGroup, resetToDefault, groups } = useGroupStore();
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingGroup, setDeletingGroup] = useState<Group | null>(null);

  if (!isOpen) return null;

  // Derive editing group from props or local state
  // When initialGroupId is provided, use that group; otherwise use selected group
  const editingGroup = initialGroupId 
    ? (groups.get(initialGroupId) ?? null)
    : selectedGroup;

  const handleEdit = (group: Group) => {
    setSelectedGroup(group);
    setIsCreating(false);
  };

  const handleDelete = (group: Group) => {
    setDeletingGroup(group);
  };

  const confirmDelete = (reparentChildren: boolean) => {
    if (deletingGroup) {
      deleteGroup(deletingGroup.id, reparentChildren);
      setDeletingGroup(null);
    }
  };

  const handleSave = () => {
    setSelectedGroup(null);
    setIsCreating(false);
  };

  const handleCancel = () => {
    setSelectedGroup(null);
    setIsCreating(false);
    setDeletingGroup(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingGroup
              ? "Edit Group"
              : isCreating
              ? "Create Group"
              : deletingGroup
              ? "Delete Group"
              : "Manage Groups"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <span className="material-icons">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {editingGroup || isCreating ? (
            <GroupForm
              group={editingGroup ?? undefined}
              onSave={handleSave}
              onCancel={handleCancel}
            />
          ) : deletingGroup ? (
            <DeleteConfirmation
              group={deletingGroup}
              onConfirm={confirmDelete}
              onCancel={handleCancel}
            />
          ) : (
            <GroupList onEdit={handleEdit} onDelete={handleDelete} />
          )}
        </div>

        {/* Footer */}
        {!editingGroup && !isCreating && !deletingGroup && (
          <div className="flex items-center justify-between p-4 border-t border-slate-200 dark:border-slate-700">
            <button
              onClick={() => {
                if (
                  confirm(
                    "Reset all groups to default? This will delete all custom groups and restore the original three tiers."
                  )
                ) {
                  resetToDefault();
                }
              }}
              className="text-sm text-red-500 hover:text-red-600 transition-colors"
            >
              Reset to defaults
            </button>
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-md font-medium transition-colors"
            >
              <span className="material-icons text-sm">add</span>
              New Group
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
