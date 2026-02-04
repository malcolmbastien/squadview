import { useState, useCallback } from "react";
import { useGroupStore } from "@/stores/groupStore";

interface GroupSettingsPageProps {
  isOpen: boolean;
  groupId: string;
  onClose: () => void;
  onViewHierarchy?: () => void;
}

// Available icons for groups
const AVAILABLE_ICONS = [
  { id: "groups", label: "Team" },
  { id: "monitoring", label: "Analytics" },
  { id: "public", label: "Global" },
  { id: "business", label: "Business" },
  { id: "code", label: "Development" },
  { id: "design_services", label: "Design" },
  { id: "support", label: "Support" },
  { id: "account_balance", label: "Finance" },
  { id: "campaign", label: "Marketing" },
  { id: "precision_manufacturing", label: "Engineering" },
  { id: "school", label: "Education" },
  { id: "local_hospital", label: "Healthcare" },
];

// Available group types
const GROUP_TYPES = [
  "Department",
  "Team",
  "Division",
  "Business Unit",
  "Project",
  "Functional Area",
];

// Preset colors
const PRESET_COLORS = [
  "#3b82f6", // Blue (default)
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#8b5cf6", // Violet
  "#06b6d4", // Cyan
  "#f97316", // Orange
  "#ec4899", // Pink
  "#64748b", // Slate
];

type SettingsTab = "general" | "parent-child" | "permissions" | "integrations";

export function GroupSettingsPage({
  isOpen,
  groupId,
  onClose,
  onViewHierarchy,
}: GroupSettingsPageProps) {
  const { groups, updateGroup, deleteGroup } = useGroupStore();
  const group = groups.get(groupId);

  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [color, setColor] = useState(group?.color ?? "#3b82f6");
  const [icon, setIcon] = useState(group?.icon ?? "groups");
  const [groupType, setGroupType] = useState("Team");
  const [parentId, setParentId] = useState<string>(group?.parentId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  const handleFieldChange = useCallback(<T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setHasChanges(true);
  }, []);

  const handleSave = () => {
    if (!group) return;
    setError(null);

    if (!name.trim()) {
      setError("Group name is required");
      return;
    }

    // Check for duplicate names
    const existingGroup = Array.from(groups.values()).find(
      (g) =>
        g.name.toLowerCase() === name.trim().toLowerCase() && g.id !== group.id
    );
    if (existingGroup) {
      setError("A group with this name already exists");
      return;
    }

    const groupData = {
      name: name.trim(),
      color,
      icon,
      description: description.trim() || undefined,
      parentId: parentId || undefined,
    };

    updateGroup(group.id, groupData);
    setHasChanges(false);
    onClose();
  };

  const handleDiscard = () => {
    if (!group) return;
    setName(group.name);
    setDescription(group.description ?? "");
    setColor(group.color);
    setIcon(group.icon ?? "groups");
    setParentId(group.parentId ?? "");
    setError(null);
    setHasChanges(false);
    onClose();
  };

  const handleArchive = () => {
    if (!group) return;
    if (
      window.confirm(
        "Are you sure you want to archive this group? This action cannot be undone."
      )
    ) {
      deleteGroup(group.id, true);
      onClose();
    }
  };

  if (!isOpen) return null;

  if (!group) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
        <div className="bg-white dark:bg-background-dark w-full max-w-[1000px] h-[800px] rounded-xl shadow-2xl flex flex-col overflow-hidden">
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <span className="material-icons text-6xl text-slate-300 mb-4">error_outline</span>
              <p className="text-lg text-slate-600 dark:text-slate-400">Group not found</p>
              <button
                onClick={onClose}
                className="mt-4 px-4 py-2 bg-primary text-white rounded-lg font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Get available parent groups (excluding current group and its descendants)
  const availableParents = Array.from(groups.values()).filter((g) => {
    if (g.id === group.id) return false;
    // Prevent selecting a descendant as parent
    let currentId: string | undefined = g.id;
    while (currentId) {
      const current = groups.get(currentId);
      if (current?.parentId === group.id) return false;
      currentId = current?.parentId;
    }
    return true;
  });

  // Get current parent group name
  const parentGroup = parentId ? groups.get(parentId) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white dark:bg-background-dark w-full max-w-[1000px] h-[800px] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Sidebar + Main Content Container */}
        <div className="flex flex-1 overflow-hidden">
          {/* SideNavBar */}
          <aside className="flex w-72 flex-col justify-between border-r border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#1a212e]">
            <div className="flex flex-col gap-6">
              <div className="flex flex-col">
                <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                  Group Settings
                </h1>
                <p className="text-sm text-slate-500">Manage organizational units</p>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setActiveTab("general")}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                    activeTab === "general"
                      ? "bg-primary/10 text-primary"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="material-icons text-xl">settings</span>
                  <p className="text-sm font-semibold">General</p>
                </button>
                <button
                  onClick={() => setActiveTab("parent-child")}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                    activeTab === "parent-child"
                      ? "bg-primary/10 text-primary"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="material-icons text-xl">account_tree</span>
                  <p className="text-sm font-medium">Parent/Child</p>
                </button>
                <button
                  onClick={() => setActiveTab("permissions")}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                    activeTab === "permissions"
                      ? "bg-primary/10 text-primary"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="material-icons text-xl">lock</span>
                  <p className="text-sm font-medium">Permissions</p>
                </button>
                <button
                  onClick={() => setActiveTab("integrations")}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                    activeTab === "integrations"
                      ? "bg-primary/10 text-primary"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="material-icons text-xl">integration_instructions</span>
                  <p className="text-sm font-medium">Integrations</p>
                </button>
              </div>
            </div>
            <button
              onClick={onViewHierarchy}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary font-bold text-white transition-colors hover:bg-blue-700"
            >
              <span className="material-icons text-sm">visibility</span>
              <span className="text-sm">View Hierarchy</span>
            </button>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto bg-white dark:bg-background-dark">
            <div className="mx-auto max-w-4xl p-10 pb-32">
              {/* PageHeading */}
              <div className="mb-8 flex flex-col gap-3">
                <p className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                  General Settings
                </p>
                <p className="text-base text-slate-500">
                  Configure basic properties for this organizational group.
                </p>
              </div>

              {error && (
                <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-900 dark:bg-red-950/20">
                  {error}
                </div>
              )}

              <div className="space-y-8">
                {/* Group Details Section */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {/* TextField: Group Name */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Group Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => handleFieldChange(setName, e.target.value)}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-primary focus:ring-1 focus:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      placeholder="Enter group name"
                    />
                  </div>

                  {/* Dropdown: Group Type */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Group Type
                    </label>
                    <select
                      value={groupType}
                      onChange={(e) => handleFieldChange(setGroupType, e.target.value)}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-primary focus:ring-1 focus:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {GROUP_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* TextField: Description */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => handleFieldChange(setDescription, e.target.value)}
                    placeholder="Describe the function and goals of this group..."
                    rows={4}
                    className="min-h-32 w-full rounded-lg border border-slate-300 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-primary focus:ring-1 focus:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                {/* Parent Group Selector */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Parent Group
                  </label>
                  <div className="flex h-12 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                      <span className="material-icons text-slate-400 text-lg">folder_open</span>
                      <span className="text-slate-900 dark:text-slate-200">
                        {parentGroup ? parentGroup.name : "No parent (root group)"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {parentId && (
                        <button
                          onClick={() => handleFieldChange(setParentId, "")}
                          className="text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
                        >
                          Clear
                        </button>
                      )}
                      <select
                        value={parentId}
                        onChange={(e) => handleFieldChange(setParentId, e.target.value)}
                        className="border-none bg-transparent text-xs font-bold uppercase tracking-wider text-primary hover:underline focus:ring-0 cursor-pointer"
                      >
                        <option value="">Change...</option>
                        {availableParents
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Visual Identification Section */}
                <div className="flex flex-col gap-4 pt-4">
                  <p className="text-sm font-bold uppercase tracking-widest text-slate-400">
                    Visual Identification
                  </p>
                  <div className="flex flex-wrap gap-8">
                    {/* Icon Picker */}
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Group Icon
                      </label>
                      <div className="flex flex-wrap gap-2 max-w-xs">
                        {AVAILABLE_ICONS.map((iconOption) => (
                          <button
                            key={iconOption.id}
                            onClick={() => handleFieldChange(setIcon, iconOption.id)}
                            title={iconOption.label}
                            className={`flex size-12 items-center justify-center rounded-lg border-2 transition-all ${
                              icon === iconOption.id
                                ? "border-primary bg-primary/5 text-primary"
                                : "border-slate-300 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                            }`}
                          >
                            <span className="material-icons text-2xl">{iconOption.id}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Color Picker */}
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Group Color
                      </label>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {PRESET_COLORS.map((c) => (
                          <button
                            key={c}
                            onClick={() => handleFieldChange(setColor, c)}
                            className={`size-8 cursor-pointer rounded-full transition-all ${
                              color === c
                                ? "ring-2 ring-offset-2 ring-slate-400 scale-110"
                                : "hover:scale-105"
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Select color ${c}`}
                          />
                        ))}
                        <div className="flex items-center gap-2 ml-2">
                          <input
                            type="color"
                            value={color}
                            onChange={(e) => handleFieldChange(setColor, e.target.value)}
                            className="size-8 cursor-pointer rounded-full border border-slate-300"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Risk Zone */}
                <div className="mt-12 rounded-xl border border-red-200 bg-red-50/50 p-6 dark:border-red-900/30 dark:bg-red-950/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-base font-bold text-red-600 dark:text-red-400">
                        Archive Group
                      </p>
                      <p className="text-sm text-red-500/70 dark:text-red-400/60">
                        Moving this group to archives will disable all current member access.
                      </p>
                    </div>
                    <button
                      onClick={handleArchive}
                      className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:hover:bg-red-950/30"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Sticky Footer */}
        <footer className="flex items-center justify-between border-t border-slate-200 bg-white px-10 py-4 dark:border-slate-800 dark:bg-[#1a212e]">
          {/* Left side - Always enabled close button */}
          <button
            onClick={onClose}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <span className="material-icons text-sm">close</span>
            Close
          </button>

          {/* Right side - Save/Discard buttons */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleDiscard}
              disabled={!hasChanges}
              className="rounded-lg px-6 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Discard Changes
            </button>
            <button
              onClick={handleSave}
              disabled={!hasChanges || !name.trim()}
              className="rounded-lg bg-primary px-8 py-2 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save Changes
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default GroupSettingsPage;
