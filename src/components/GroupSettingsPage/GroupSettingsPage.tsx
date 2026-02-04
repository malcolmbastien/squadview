import { useState, useCallback, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useGroupStore } from "@/stores/groupStore";
import { useCardStore } from "@/stores/cardStore";

interface GroupSettingsPageProps {
  isOpen: boolean;
  groupId: string;
  onClose: () => void;
  onViewHierarchy?: () => void;
}

// Available icons for groups
const AVAILABLE_ICONS = [
  { id: "groups", label: "Team" },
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
  { id: "folder", label: "Folder" },
  { id: "folder_open", label: "Open Folder" },
  { id: "inventory_2", label: "Product" },
  { id: "shopping_cart", label: "Sales" },
  { id: "store", label: "Store" },
  { id: "factory", label: "Operations" },
  { id: "warehouse", label: "Logistics" },
  { id: "handshake", label: "Partnerships" },
  { id: "gavel", label: "Legal" },
  { id: "security", label: "Security" },
  { id: "shield", label: "Protection" },
  { id: "verified", label: "Quality" },
  { id: "stars", label: "Excellence" },
  { id: "emoji_events", label: "Achievements" },
  { id: "workspace_premium", label: "Premium" },
  { id: "card_membership", label: "Membership" },
  { id: "badge", label: "Badge" },
  { id: "military_tech", label: "Awards" },
  { id: "trending_up", label: "Growth" },
  { id: "analytics", label: "Analytics" },
  { id: "insights", label: "Insights" },
  { id: "query_stats", label: "Statistics" },
  { id: "monitoring", label: "Monitoring" },
  { id: "bar_chart", label: "Charts" },
  { id: "pie_chart", label: "Reports" },
  { id: "table_chart", label: "Data" },
  { id: "science", label: "R&D" },
  { id: "biotech", label: "Biotech" },
  { id: "psychology", label: "Research" },
  { id: "hub", label: "Network" },
  { id: "account_tree", label: "Hierarchy" },
  { id: "schema", label: "Schema" },
  { id: "polyline", label: "Connections" },
  { id: "lan", label: "Infrastructure" },
  { id: "router", label: "Network" },
  { id: "dns", label: "Systems" },
  { id: "storage", label: "Storage" },
  { id: "cloud", label: "Cloud" },
  { id: "cloud_upload", label: "Upload" },
  { id: "cloud_download", label: "Download" },
  { id: "sync", label: "Sync" },
  { id: "backup", label: "Backup" },
  { id: "restore", label: "Restore" },
  { id: "update", label: "Updates" },
  { id: "autorenew", label: "Automation" },
  { id: "build", label: "Build" },
  { id: "engineering", label: "Engineering" },
  { id: "construction", label: "Construction" },
  { id: "architecture", label: "Architecture" },
  { id: "foundation", label: "Foundation" },
  { id: "toll", label: "Services" },
  { id: "bolt", label: "Energy" },
  { id: "electric_bolt", label: "Power" },
  { id: "battery_charging_full", label: "Charging" },
  { id: "lightbulb", label: "Ideas" },
  { id: "emoji_objects", label: "Solutions" },
  { id: "extension", label: "Extensions" },
  { id: "widgets", label: "Widgets" },
  { id: "apps", label: "Applications" },
  { id: "web", label: "Web" },
  { id: "language", label: "Global" },
  { id: "travel_explore", label: "Explore" },
  { id: "map", label: "Map" },
  { id: "location_on", label: "Location" },
  { id: "place", label: "Place" },
  { id: "flag", label: "Flag" },
  { id: "bookmark", label: "Bookmark" },
  { id: "bookmarks", label: "Bookmarks" },
  { id: "collections_bookmark", label: "Collection" },
  { id: "library_books", label: "Library" },
  { id: "menu_book", label: "Documentation" },
  { id: "article", label: "Article" },
  { id: "feed", label: "Feed" },
  { id: "newspaper", label: "News" },
  { id: "description", label: "Description" },
  { id: "sticky_note_2", label: "Notes" },
  { id: "note_add", label: "Add Note" },
  { id: "create", label: "Create" },
  { id: "edit", label: "Edit" },
  { id: "draw", label: "Draw" },
  { id: "brush", label: "Brush" },
  { id: "palette", label: "Palette" },
  { id: "colorize", label: "Color" },
  { id: "format_paint", label: "Paint" },
  { id: "square_foot", label: "Measure" },
  { id: "straighten", label: "Straight" },
  { id: "aspect_ratio", label: "Ratio" },
  { id: "crop_free", label: "Freeform" },
  { id: "texture", label: "Texture" },
  { id: "blur_on", label: "Blur" },
  { id: "opacity", label: "Opacity" },
  { id: "bubble_chart", label: "Bubble" },
  { id: "scatter_plot", label: "Scatter" },
  { id: "stacked_line_chart", label: "Stacked" },
  { id: "area_chart", label: "Area" },
  { id: "ssid_chart", label: "SSID" },
  { id: "candlestick_chart", label: "Candlestick" },
  { id: "memory", label: "Memory" },
  { id: "smart_toy", label: "AI" },
  { id: "chat", label: "Chat" },
  { id: "forum", label: "Forum" },
  { id: "chat_bubble", label: "Message" },
  { id: "sms", label: "SMS" },
  { id: "email", label: "Email" },
  { id: "send", label: "Send" },
  { id: "alternate_email", label: "@" },
  { id: "mark_as_unread", label: "Unread" },
  { id: "mail_lock", label: "Secure Mail" },
  { id: "phonelink", label: "Devices" },
  { id: "smartphone", label: "Mobile" },
  { id: "laptop", label: "Laptop" },
  { id: "desktop_windows", label: "Desktop" },
  { id: "tablet", label: "Tablet" },
  { id: "watch", label: "Watch" },
  { id: "devices_other", label: "Other" },
  { id: "toys", label: "Toys" },
  { id: "sports_esports", label: "Gaming" },
  { id: "gamepad", label: "Gamepad" },
  { id: "casino", label: "Casino" },
  { id: "sports", label: "Sports" },
  { id: "fitness_center", label: "Fitness" },
  { id: "directions_run", label: "Running" },
  { id: "directions_bike", label: "Cycling" },
  { id: "pool", label: "Pool" },
  { id: "sports_soccer", label: "Soccer" },
  { id: "sports_basketball", label: "Basketball" },
  { id: "sports_football", label: "Football" },
  { id: "sports_baseball", label: "Baseball" },
  { id: "sports_volleyball", label: "Volleyball" },
  { id: "sports_martial_arts", label: "Martial Arts" },
  { id: "emoji_nature", label: "Nature" },
  { id: "park", label: "Park" },
  { id: "forest", label: "Forest" },
  { id: "eco", label: "Eco" },
  { id: "recycling", label: "Recycling" },
  { id: "compost", label: "Compost" },
  { id: "water_drop", label: "Water" },
  { id: "ac_unit", label: "AC" },
  { id: "thermostat", label: "Thermostat" },
  { id: "fireplace", label: "Fireplace" },
  { id: "cabin", label: "Cabin" },
  { id: "cottage", label: "Cottage" },
  { id: "villa", label: "Villa" },
  { id: "apartment", label: "Apartment" },
  { id: "location_city", label: "City" },
  { id: "home_work", label: "Work From Home" },
  { id: "meeting_room", label: "Meeting Room" },
  { id: "conference", label: "Conference" },
  { id: "event_seat", label: "Seating" },
  { id: "airline_seat_recline_normal", label: "Seat" },
  { id: "room_preferences", label: "Preferences" },
  { id: "room_service", label: "Room Service" },
  { id: "cleaning_services", label: "Cleaning" },
  { id: "local_laundry_service", label: "Laundry" },
  { id: "dry_cleaning", label: "Dry Clean" },
  { id: "local_cafe", label: "Cafe" },
  { id: "restaurant", label: "Restaurant" },
  { id: "fastfood", label: "Fast Food" },
  { id: "bakery_dining", label: "Bakery" },
  { id: "icecream", label: "Ice Cream" },
  { id: "cake", label: "Cake" },
  { id: "local_bar", label: "Bar" },
  { id: "wine_bar", label: "Wine" },
  { id: "sports_bar", label: "Sports Bar" },
  { id: "nightlife", label: "Nightlife" },
  { id: "music_note", label: "Music" },
  { id: "piano", label: "Piano" },
  { id: "graphic_eq", label: "Equalizer" },
  { id: "mic", label: "Microphone" },
  { id: "headphones", label: "Headphones" },
  { id: "videocam", label: "Video" },
  { id: "movie", label: "Movie" },
  { id: "theaters", label: "Theater" },
  { id: "tv", label: "TV" },
  { id: "live_tv", label: "Live TV" },
  { id: "radio", label: "Radio" },
  { id: "podcasts", label: "Podcasts" },
  { id: "library_music", label: "Music Library" },
  { id: "video_library", label: "Video Library" },
  { id: "photo_library", label: "Photo Library" },
  { id: "image", label: "Image" },
  { id: "photo_camera", label: "Camera" },
  { id: "camera_alt", label: "Camera Alt" },
  { id: "videogame_asset", label: "Game Asset" },
  { id: "casino", label: "Casino" },
  { id: "settings", label: "Settings" },
  { id: "settings_applications", label: "App Settings" },
  { id: "app_settings_alt", label: "Alt Settings" },
  { id: "tune", label: "Tune" },
  { id: "sliders", label: "Sliders" },
  { id: "tune", label: "Tune" },
  { id: "tune", label: "Tune" },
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

export function GroupSettingsPage({
  isOpen,
  groupId,
  onClose,
}: GroupSettingsPageProps) {
  const { groups, updateGroup, deleteGroup } = useGroupStore();
  const group = groups.get(groupId);

  const { deleteCardsByGroup } = useCardStore();

  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [color, setColor] = useState(group?.color ?? "#3b82f6");
  const [icon, setIcon] = useState(group?.icon ?? "groups");
  const [groupType, setGroupType] = useState("Team");
  const [parentId, setParentId] = useState<string>(group?.parentId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Searchable Parent Dropdown state
  const [parentSearch, setParentSearch] = useState("");
  const [isParentDropdownOpen, setIsParentDropdownOpen] = useState(false);
  const [isIconPickerOpen, setIsIconPickerOpen] = useState(false);

  const handleFieldChange = useCallback(
    <T,>(setter: (value: T) => void, value: T) => {
      setter(value);
      setHasChanges(true);
    },
    [],
  );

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
        g.name.toLowerCase() === name.trim().toLowerCase() && g.id !== group.id,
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

  const handleDelete = () => {
    if (!group) return;
    if (
      window.confirm(
        `Are you sure you want to delete "${group.name}"? This will permanently remove the group, all its sub-groups, and all items within them. This action cannot be undone.`
      )
    ) {
      // 1. Collect all descendant group IDs
      const descendantIds: string[] = [];
      const collectDescendants = (parentId: string) => {
        Array.from(groups.values()).forEach((g) => {
          if (g.parentId === parentId) {
            descendantIds.push(g.id);
            collectDescendants(g.id);
          }
        });
      };
      collectDescendants(group.id);
      
      const allIdsToDelete = [group.id, ...descendantIds];

      // 2. Delete cards for all these groups
      allIdsToDelete.forEach(id => {
        deleteCardsByGroup(id);
      });

      // 3. Delete the groups (non-recursive in loop, or just use recursive delete on root)
      deleteGroup(group.id, false); // false means don't reparent, delete children
      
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
              <span className="material-icons text-6xl text-slate-300 mb-4">
                error_outline
              </span>
              <p className="text-lg text-slate-600 dark:text-slate-400">
                Group not found
              </p>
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
  const availableParents = Array.from(groups.values())
    .filter((g) => {
      if (g.id === group.id) return false;
      // Prevent selecting a descendant as parent
      let currentId: string | undefined = g.id;
      while (currentId) {
        const current = groups.get(currentId);
        if (current?.parentId === group.id) return false;
        currentId = current?.parentId;
      }
      return true;
    })
    .filter((g) => g.name.toLowerCase().includes(parentSearch.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Get current parent group name
  const parentGroup = parentId ? groups.get(parentId) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white dark:bg-background-dark w-full max-w-[1000px] h-[85vh] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-white dark:bg-background-dark">
          <div className="mx-auto max-w-4xl p-10 pb-32">
            {/* Header Section with Actions */}
            <div className="mb-10 flex items-center justify-between">
              <div className="flex flex-col gap-3">
                <p className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                  Group Settings
                </p>
                <p className="text-base text-slate-500">
                  Configure organizational unit properties and hierarchy.
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-900 dark:bg-red-950/20">
                {error}
              </div>
            )}

            <div className="space-y-12">
              {/* Basic Info Section */}
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {/* TextField: Group Name */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Group Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) =>
                        handleFieldChange(setName, e.target.value)
                      }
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
                      onChange={(e) =>
                        handleFieldChange(setGroupType, e.target.value)
                      }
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
                    onChange={(e) =>
                      handleFieldChange(setDescription, e.target.value)
                    }
                    placeholder="Describe the function and goals of this group..."
                    rows={3}
                    className="min-h-24 w-full rounded-lg border border-slate-300 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-primary focus:ring-1 focus:ring-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Parent Group Section (Searchable) */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Parent Group
                </label>
                <div className="relative">
                  <div
                    onClick={() =>
                      setIsParentDropdownOpen(!isParentDropdownOpen)
                    }
                    className="flex h-12 w-full cursor-pointer items-center justify-between rounded-lg border border-slate-300 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-icons text-slate-400 text-lg">
                        folder_open
                      </span>
                      <span className="text-slate-900 dark:text-slate-200">
                        {parentGroup
                          ? parentGroup.name
                          : "No parent (root group)"}
                      </span>
                    </div>
                    <span className="material-icons text-slate-400">
                      {isParentDropdownOpen ? "expand_less" : "expand_more"}
                    </span>
                  </div>

                  {isParentDropdownOpen && (
                    <div className="absolute left-0 top-full z-[100] mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800">
                      <div className="border-b border-slate-100 p-2 dark:border-slate-700">
                        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900">
                          <span className="material-icons text-slate-400 text-sm">
                            search
                          </span>
                          <input
                            type="text"
                            value={parentSearch}
                            onChange={(e) => setParentSearch(e.target.value)}
                            placeholder="Search groups..."
                            className="w-full border-none bg-transparent p-0 text-sm focus:ring-0"
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1 custom-scrollbar">
                        <button
                          onClick={() => {
                            handleFieldChange(setParentId, "");
                            setIsParentDropdownOpen(false);
                            setParentSearch("");
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                          <span className="material-icons text-slate-400 text-lg">
                            circle
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            No parent (root group)
                          </span>
                        </button>
                        {availableParents.map((g) => (
                          <button
                            key={g.id}
                            onClick={() => {
                              handleFieldChange(setParentId, g.id);
                              setIsParentDropdownOpen(false);
                              setParentSearch("");
                            }}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-700/50 ${parentId === g.id ? "bg-primary/5 text-primary" : ""}`}
                          >
                            <span
                              className="material-icons text-lg"
                              style={{ color: g.color }}
                            >
                              {g.icon || "folder"}
                            </span>
                            <span className="font-medium">{g.name}</span>
                          </button>
                        ))}
                        {availableParents.length === 0 && parentSearch && (
                          <div className="p-4 text-center text-sm text-slate-500">
                            No matching groups found
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Backdrop for closing dropdown */}
                  {isParentDropdownOpen && (
                    <div
                      className="fixed inset-0 z-[90]"
                      onClick={() => {
                        setIsParentDropdownOpen(false);
                        setParentSearch("");
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Visual Identification Section */}
              <div className="space-y-8 pt-4">
                {/* Icon Picker */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Group Icon
                  </label>
                  <button
                    id="icon-picker-button"
                    onClick={() => setIsIconPickerOpen(!isIconPickerOpen)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors w-fit"
                  >
                    <span className="material-icons text-2xl text-primary">
                      {icon}
                    </span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {AVAILABLE_ICONS.find((i) => i.id === icon)?.label || "Select Icon"}
                    </span>
                    <span className="material-icons text-slate-400 ml-2">
                      {isIconPickerOpen ? "expand_less" : "expand_more"}
                    </span>
                  </button>

                  {/* Icon Picker Dropdown - Portal to body */}
                  {isIconPickerOpen && (
                    <IconPickerPortal
                      isOpen={isIconPickerOpen}
                      onClose={() => setIsIconPickerOpen(false)}
                      selectedIcon={icon}
                      onSelect={(iconId) => {
                        handleFieldChange(setIcon, iconId);
                        setIsIconPickerOpen(false);
                      }}
                    />
                  )}
                </div>

                {/* Color Picker */}
                <div className="flex flex-col gap-4">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Group Color
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => handleFieldChange(setColor, c)}
                        className={`size-10 cursor-pointer rounded-full transition-all ${
                          color === c
                            ? "ring-4 ring-primary/20 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-110 shadow-lg"
                            : "hover:scale-105"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Risk Zone */}
              <div className="mt-12 rounded-xl border border-red-200 bg-red-50/50 p-6 dark:border-red-900/30 dark:bg-red-950/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-base font-bold text-red-600 dark:text-red-400">
                      Delete Group
                    </p>
                    <p className="text-sm text-red-500/70 dark:text-red-400/60">
                      Permanently remove this group, all nested sub-groups, and all items within them.
                    </p>
                  </div>
                  <button
                    onClick={handleDelete}
                    className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:hover:bg-red-950/30"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Sticky Footer */}
        <footer className="border-t border-slate-200 bg-white px-10 py-4 dark:border-slate-800 dark:bg-[#1a212e]">
          <div className="flex items-center justify-end gap-4">
            <button
              onClick={handleDiscard}
              className="rounded-lg px-6 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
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

// Icon Picker Portal Component
interface IconPickerPortalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIcon: string;
  onSelect: (iconId: string) => void;
}

function IconPickerPortal({
  isOpen,
  onClose,
  selectedIcon,
  onSelect,
}: IconPickerPortalProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isOpen || !dropdownRef.current) return;

    const button = document.getElementById("icon-picker-button");
    if (button && dropdownRef.current) {
      const rect = button.getBoundingClientRect();
      dropdownRef.current.style.top = `${rect.bottom + window.scrollY + 8}px`;
      dropdownRef.current.style.left = `${rect.left + window.scrollX}px`;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60]"
        onClick={onClose}
      />
      {/* Dropdown */}
      <div
        ref={dropdownRef}
        className="fixed bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 w-[360px] max-h-[400px] overflow-y-auto custom-scrollbar z-[70]"
      >
        <div className="grid grid-cols-6 gap-2">
          {AVAILABLE_ICONS.map((iconOption) => (
            <button
              key={iconOption.id}
              onClick={() => onSelect(iconOption.id)}
              title={iconOption.label}
              className={`flex aspect-square items-center justify-center rounded-lg border-2 transition-all ${
                selectedIcon === iconOption.id
                  ? "border-primary bg-primary/10 text-primary scale-105"
                  : "border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <span className="material-icons text-lg">{iconOption.id}</span>
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body
  );
}

export default GroupSettingsPage;
