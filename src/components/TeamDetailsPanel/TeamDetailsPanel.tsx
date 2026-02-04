import { useMemo, useState } from "react";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { Category, type Card } from "@/types";

interface TeamDetailsPanelProps {
  groupId: string;
  onAddCard: (groupId: string, category: Category) => void;
  onEditCard: (card: Card) => void;
  onEditGroup?: (groupId: string) => void;
}

type SortKey = "title" | "category" | "description" | "status" | "ownership";
type SortDirection = "asc" | "desc";

const CATEGORY_CONFIG = {
  ALL: {
    label: "All",
    icon: "grid_view",
    color: "text-primary",
  },
  [Category.RITUALS_MEETINGS]: {
    label: "Meetings",
    icon: "calendar_month",
    color: "text-rose-500",
    badgeBg: "bg-rose-100 dark:bg-rose-900/30",
    badgeText: "text-rose-700 dark:text-rose-400",
  },
  [Category.DELIVERY_BOARDS]: {
    label: "Boards",
    icon: "view_kanban",
    color: "text-indigo-500",
    badgeBg: "bg-indigo-100 dark:bg-indigo-900/30",
    badgeText: "text-indigo-700 dark:text-indigo-400",
  },
  [Category.WORK_ITEMS]: {
    label: "Work Types",
    icon: "layers",
    color: "text-slate-500",
    badgeBg: "bg-slate-200 dark:bg-slate-700",
    badgeText: "text-slate-700 dark:text-slate-300",
  },
  [Category.TEAMS_UNITS]: {
    label: "Teams & Roles",
    icon: "groups",
    color: "text-emerald-500",
    badgeBg: "bg-emerald-100 dark:bg-emerald-900/30",
    badgeText: "text-emerald-700 dark:text-emerald-400",
  },
  [Category.SOURCES_OF_DEMAND]: {
    label: "Sources of Demand",
    icon: "campaign",
    color: "text-blue-500",
    badgeBg: "bg-blue-100 dark:bg-blue-900/30",
    badgeText: "text-blue-700 dark:text-blue-400",
  },
} as const;

export function TeamDetailsPanel({
  groupId,
  onAddCard,
  onEditCard,
  onEditGroup,
}: TeamDetailsPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<Category | "ALL">(
    "ALL",
  );
  const [sortConfig, setSortConfig] = useState<{
    key: SortKey;
    direction: SortDirection;
  }>({
    key: "title",
    direction: "asc",
  });

  const cards = useCardStore((state) => state.cards);
  const groups = useGroupStore((state) => state.groups);

  const group = groups.get(groupId);

  const handleSort = (key: SortKey) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const filteredCards = useMemo(() => {
    const groupCards = Array.from(cards.values()).filter(
      (card) => card.groupId === groupId,
    );

    const baseCards =
      selectedCategory === "ALL"
        ? groupCards
        : groupCards.filter((card) => card.category === selectedCategory);

    return baseCards.sort((a, b) => {
      let valA: string = "";
      let valB: string = "";

      switch (sortConfig.key) {
        case "title":
          valA = a.title.toLowerCase();
          valB = b.title.toLowerCase();
          break;
        case "category":
          valA = CATEGORY_CONFIG[a.category].label.toLowerCase();
          valB = CATEGORY_CONFIG[b.category].label.toLowerCase();
          break;
        case "description":
          valA = (a.description || "").toLowerCase();
          valB = (b.description || "").toLowerCase();
          break;
        case "status":
          // Simplified status string extraction for sorting
          valA =
            (a.category === Category.RITUALS_MEETINGS
              ? a.metadata.frequency
              : "Active") || "";
          valB =
            (b.category === Category.RITUALS_MEETINGS
              ? b.metadata.frequency
              : "Active") || "";
          break;
        case "ownership":
          valA =
            a.category === Category.TEAMS_UNITS ? "Team Lead" : "Stakeholder";
          valB =
            b.category === Category.TEAMS_UNITS ? "Team Lead" : "Stakeholder";
          break;
      }

      if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
      if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [cards, groupId, selectedCategory, sortConfig]);

  const breadcrumbPath = useMemo(() => {
    if (!group) return [];

    const path: { id: string; name: string }[] = [];
    let currentId: string | undefined = group.id;

    while (currentId) {
      const current = groups.get(currentId);
      if (!current) break;
      path.unshift({ id: current.id, name: current.name });
      currentId = current.parentId;
    }

    return path;
  }, [group, groups]);

  if (!group) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500">
        <div className="text-center">
          <span className="material-icons text-4xl mb-2">folder_off</span>
          <p>Group not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-background-dark">
      {/* Sticky header with team info */}
      <div className="sticky top-0 z-40 bg-white/80 dark:bg-background-dark/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-8 py-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-2">
          {breadcrumbPath.map((item, index) => (
            <span key={item.id} className="flex items-center gap-2">
              {index > 0 && (
                <span className="text-slate-300 dark:text-slate-600">/</span>
              )}
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  index === breadcrumbPath.length - 1
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 hover:text-primary cursor-pointer"
                }`}
              >
                {item.name}
              </span>
            </span>
          ))}
        </div>

        {/* Team header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0 shadow-lg"
              style={{ backgroundColor: group.color }}
            >
              <span className="material-icons text-2xl">
                {group.icon || "folder"}
              </span>
            </div>
            <div>
              <h1 className="text-[#111318] dark:text-white text-2xl font-black tracking-tight">
                {group.name}
              </h1>
              <p className="text-slate-500 text-xs line-clamp-1">
                {group.description || `${filteredCards.length} items`}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            {onEditGroup && (
              <button
                onClick={() => onEditGroup(groupId)}
                className="flex items-center gap-2 rounded-lg h-9 px-3 bg-primary text-white text-xs font-bold hover:bg-blue-700 transition-colors"
              >
                <span className="material-icons text-sm">edit</span>
                <span>Edit Group</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-48 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141b29] p-2 flex flex-col gap-1 overflow-y-auto shrink-0">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 px-3 py-2">
            Categories
          </p>

          {(
            [
              "ALL",
              Category.RITUALS_MEETINGS,
              Category.DELIVERY_BOARDS,
              Category.WORK_ITEMS,
              Category.TEAMS_UNITS,
              Category.SOURCES_OF_DEMAND,
            ] as const
          ).map((cat) => {
            const config =
              cat === "ALL" ? CATEGORY_CONFIG.ALL : CATEGORY_CONFIG[cat];
            const isActive = selectedCategory === cat;

            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`flex items-center gap-3 px-3 py-2 rounded text-xs transition-colors ${
                  isActive
                    ? "font-bold bg-white dark:bg-slate-800 text-primary shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
                    : "font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-lg ${isActive ? "text-primary" : config.color}`}
                >
                  {config.icon}
                </span>
                <span>{config.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Table Content */}
        <div className="flex-1 overflow-auto bg-white dark:bg-background-dark relative">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#1a212e] border-b border-slate-200 dark:border-slate-800">
                <th className="px-6 py-3 text-[10px] font-bold uppercase text-slate-400 w-12 text-center"></th>
                <th 
                  onClick={() => handleSort("title")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Object Name</span>
                    <span className={`material-icons text-xs transition-opacity ${sortConfig.key === "title" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}>
                      {sortConfig.key === "title" && sortConfig.direction === "desc" ? "arrow_downward" : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th 
                  onClick={() => handleSort("category")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Category</span>
                    <span className={`material-icons text-xs transition-opacity ${sortConfig.key === "category" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}>
                      {sortConfig.key === "category" && sortConfig.direction === "desc" ? "arrow_downward" : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th 
                  onClick={() => handleSort("description")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Context / Description</span>
                    <span className={`material-icons text-xs transition-opacity ${sortConfig.key === "description" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}>
                      {sortConfig.key === "description" && sortConfig.direction === "desc" ? "arrow_downward" : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th 
                  onClick={() => handleSort("status")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Status / Sync</span>
                    <span className={`material-icons text-xs transition-opacity ${sortConfig.key === "status" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}>
                      {sortConfig.key === "status" && sortConfig.direction === "desc" ? "arrow_downward" : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th 
                  onClick={() => handleSort("ownership")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Ownership</span>
                    <span className={`material-icons text-xs transition-opacity ${sortConfig.key === "ownership" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}>
                      {sortConfig.key === "ownership" && sortConfig.direction === "desc" ? "arrow_downward" : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {filteredCards.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-400 text-sm"
                  >
                    No items found in this category.
                  </td>
                </tr>
              ) : (
                filteredCards.map((card) => {
                  const config = CATEGORY_CONFIG[card.category];
                  return (
                    <tr
                      key={card.id}
                      onClick={() => onEditCard(card)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 group transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-3 text-center">
                        <span
                          className={`material-symbols-outlined ${config.color} text-xl`}
                        >
                          {config.icon}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {card.title}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded ${config.badgeBg} ${config.badgeText} text-[10px] font-semibold whitespace-nowrap`}
                        >
                          {config.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-500 line-clamp-1">
                          {card.description || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          {card.category === Category.RITUALS_MEETINGS && (
                            <span>{card.metadata.frequency || "Weekly"}</span>
                          )}
                          {card.category === Category.DELIVERY_BOARDS && (
                            <span className="text-green-600 dark:text-green-400 font-bold flex items-center gap-1">
                              <span className="material-symbols-outlined text-xs">
                                sync
                              </span>{" "}
                              Live
                            </span>
                          )}
                          {card.category === Category.WORK_ITEMS && (
                            <span>Active</span>
                          )}
                          {card.category === Category.TEAMS_UNITS && (
                            <span>Full Staffed</span>
                          )}
                          {card.category === Category.SOURCES_OF_DEMAND && (
                            <span>High Priority</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {card.category === Category.TEAMS_UNITS
                          ? "Team Lead"
                          : card.category === Category.RITUALS_MEETINGS
                            ? "Facilitator"
                            : "Product Mgmt"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="material-symbols-outlined text-slate-300 group-hover:text-slate-500 text-sm">
                          {card.category === Category.DELIVERY_BOARDS
                            ? "open_in_new"
                            : "more_vert"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Floating Action Button for adding cards */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddCard(
                groupId,
                selectedCategory === "ALL"
                  ? Category.WORK_ITEMS
                  : selectedCategory,
              );
            }}
            className="fixed bottom-8 right-8 w-12 h-12 rounded-full bg-primary text-white shadow-xl flex items-center justify-center hover:scale-110 transition-transform z-50"
          >
            <span className="material-symbols-outlined">add</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default TeamDetailsPanel;
