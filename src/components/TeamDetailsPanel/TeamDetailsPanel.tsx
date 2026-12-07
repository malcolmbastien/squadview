import { useMemo, useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useConfirmStore } from "@/stores/confirmStore";
import { impactDescription, previewCardDeletion } from "@/utils/impactPreview";
import { Category, type Card } from "@/types";
import { CATEGORY_LABELS, CATEGORY_ICONS, CATEGORY_DISPLAY_COLORS } from "@/constants";

interface TeamDetailsPanelProps {
  groupId: string;
  onAddCard: (groupId: string, category: Category) => void;
  onEditCard: (card: Card) => void;
  onEditGroup?: (groupId: string) => void;
  onSelectGroup?: (groupId: string) => void;
}

type SortKey = "title" | "category" | "description";
type SortDirection = "asc" | "desc";

const CATEGORY_CONFIG = {
  ALL: {
    label: "All",
    icon: "grid_view",
    color: "text-primary",
    badgeBg: "bg-slate-100 dark:bg-slate-800",
    badgeText: "text-slate-700 dark:text-slate-300",
  },
  [Category.RITUALS_MEETINGS]: {
    label: CATEGORY_LABELS.RITUALS_MEETINGS,
    icon: CATEGORY_ICONS.RITUALS_MEETINGS,
    color: CATEGORY_DISPLAY_COLORS[Category.RITUALS_MEETINGS].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.RITUALS_MEETINGS].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.RITUALS_MEETINGS].badgeText,
  },
  [Category.DELIVERY_BOARDS]: {
    label: CATEGORY_LABELS.DELIVERY_BOARDS,
    icon: CATEGORY_ICONS.DELIVERY_BOARDS,
    color: CATEGORY_DISPLAY_COLORS[Category.DELIVERY_BOARDS].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.DELIVERY_BOARDS].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.DELIVERY_BOARDS].badgeText,
  },
  [Category.WORK_ITEMS]: {
    label: CATEGORY_LABELS.WORK_ITEMS,
    icon: CATEGORY_ICONS.WORK_ITEMS,
    color: CATEGORY_DISPLAY_COLORS[Category.WORK_ITEMS].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.WORK_ITEMS].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.WORK_ITEMS].badgeText,
  },
  [Category.TEAMS_UNITS]: {
    label: CATEGORY_LABELS.TEAMS_UNITS,
    icon: CATEGORY_ICONS.TEAMS_UNITS,
    color: CATEGORY_DISPLAY_COLORS[Category.TEAMS_UNITS].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.TEAMS_UNITS].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.TEAMS_UNITS].badgeText,
  },
  [Category.SOURCES_OF_DEMAND]: {
    label: CATEGORY_LABELS.SOURCES_OF_DEMAND,
    icon: CATEGORY_ICONS.SOURCES_OF_DEMAND,
    color: CATEGORY_DISPLAY_COLORS[Category.SOURCES_OF_DEMAND].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.SOURCES_OF_DEMAND].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.SOURCES_OF_DEMAND].badgeText,
  },
  [Category.SYSTEMS_PLATFORMS]: {
    label: CATEGORY_LABELS.SYSTEMS_PLATFORMS,
    icon: CATEGORY_ICONS.SYSTEMS_PLATFORMS,
    color: CATEGORY_DISPLAY_COLORS[Category.SYSTEMS_PLATFORMS].icon,
    badgeBg: CATEGORY_DISPLAY_COLORS[Category.SYSTEMS_PLATFORMS].badgeBg,
    badgeText: CATEGORY_DISPLAY_COLORS[Category.SYSTEMS_PLATFORMS].badgeText,
  },
} as const;

// Persisted data can contain an unknown category — never crash the panel.
function getCategoryConfig(category: Category) {
  return CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG[Category.TEAMS_UNITS];
}

/** Compact one-line summary of the type-specific fields for table rows. */
function metadataSummary(card: Card): string {
  const m = card.metadata;
  const parts: string[] = [];
  if (m.teamType) parts.push(m.teamType.replace(/_/g, " "));
  if (m.members?.length) parts.push(`${m.members.length} members`);
  if (m.frequency) parts.push(m.frequency.replace(/_/g, " "));
  if (m.attendees?.length) parts.push(m.attendees.join(", "));
  if (m.demandType) parts.push(m.demandType);
  if (m.boardType) parts.push(m.boardType);
  if (m.status) parts.push(m.status);
  if (m.systemType) parts.push(m.systemType.replace(/_/g, " "));
  if (m.lifecycle) parts.push(m.lifecycle);
  if (m.criticality) parts.push(`${m.criticality} criticality`);
  if (m.ownershipScope) parts.push(m.ownershipScope);
  return parts.join(" · ");
}

/** Drag handle for a card row. Carries a structured payload, not a string id. */
function CardDragHandle({ cardId, children }: { cardId: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: cardId,
    data: { cardId },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`cursor-grab active:cursor-grabbing ${isDragging ? "opacity-40" : ""}`}
    >
      {children}
    </div>
  );
}

/** Category chip that accepts a dropped card. */
function CategoryDropButton({
  groupId,
  category,
  active,
  onClick,
  children,
}: {
  groupId: string;
  category: Category;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `category-drop-${groupId}-${category}`,
    data: { groupId, category },
  });
  return (
    <button
      ref={setNodeRef}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2 rounded text-xs transition-colors ${
        isOver
          ? "ring-2 ring-primary bg-primary/10"
          : active
            ? "font-bold bg-white dark:bg-slate-800 text-primary shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
            : "font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

export function TeamDetailsPanel({
  groupId,
  onAddCard,
  onEditCard,
  onEditGroup,
  onSelectGroup,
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
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  const cards = useCardStore((state) => state.cards);
  const deleteCard = useCardStore((state) => state.deleteCard);
  const groups = useGroupStore((state) => state.groups);

  const group = groups.get(groupId);

  const handleSort = (key: SortKey) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortHeaderProps = (key: SortKey) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-sort":
      sortConfig.key === key
        ? sortConfig.direction === "asc"
          ? ("ascending" as const)
          : ("descending" as const)
        : ("none" as const),
    onClick: () => handleSort(key),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleSort(key);
      }
    },
  });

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
          valA = getCategoryConfig(a.category).label.toLowerCase();
          valB = getCategoryConfig(b.category).label.toLowerCase();
          break;
        case "description":
          valA = (a.description || "").toLowerCase();
          valB = (b.description || "").toLowerCase();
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

  const handleDeleteCard = (card: Card) => {
    const impact = previewCardDeletion(card.id);
    useConfirmStore.getState().open({
      title: `Delete ${card.title}?`,
      description: "The card and all its connections will be removed. You can undo this with Ctrl/Cmd+Z.",
      findings: impact.newFindings,
      criticalityNote: impactDescription(impact),
      confirmLabel: "Delete card",
      onConfirm: () => deleteCard(card.id),
    });
  };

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
              {index === breadcrumbPath.length - 1 ? (
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {item.name}
                </span>
              ) : (
                <button
                  onClick={() => onSelectGroup?.(item.id)}
                  className="text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-primary transition-colors"
                >
                  {item.name}
                </button>
              )}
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
              Category.SYSTEMS_PLATFORMS,
            ] as const
          ).map((cat) => {
            const config =
              cat === "ALL" ? CATEGORY_CONFIG.ALL : CATEGORY_CONFIG[cat];
            const isActive = selectedCategory === cat;
            const select = () => {
              setSelectedCategory(cat);
              setIsAddMenuOpen(false);
            };
            const content = (
              <>
                <span
                  className={`material-symbols-outlined text-lg ${isActive ? "text-primary" : config.color}`}
                >
                  {config.icon}
                </span>
                <span>{config.label}</span>
              </>
            );

            if (cat === "ALL") {
              return (
                <button
                  key={cat}
                  onClick={select}
                  className={`flex items-center gap-3 px-3 py-2 rounded text-xs transition-colors ${
                    isActive
                      ? "font-bold bg-white dark:bg-slate-800 text-primary shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
                      : "font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {content}
                </button>
              );
            }

            return (
              <CategoryDropButton
                key={cat}
                groupId={groupId}
                category={cat}
                active={isActive}
                onClick={select}
              >
                {content}
              </CategoryDropButton>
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
                  {...sortHeaderProps("title")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Object Name</span>
                    <span
                      className={`material-icons text-xs transition-opacity ${sortConfig.key === "title" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}
                    >
                      {sortConfig.key === "title" &&
                      sortConfig.direction === "desc"
                        ? "arrow_downward"
                        : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th
                  {...sortHeaderProps("category")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Category</span>
                    <span
                      className={`material-icons text-xs transition-opacity ${sortConfig.key === "category" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}
                    >
                      {sortConfig.key === "category" &&
                      sortConfig.direction === "desc"
                        ? "arrow_downward"
                        : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th
                  {...sortHeaderProps("description")}
                  className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 cursor-pointer hover:text-primary transition-colors group/header"
                >
                  <div className="flex items-center gap-1 min-h-[16px]">
                    <span>Context / Description</span>
                    <span
                      className={`material-icons text-xs transition-opacity ${sortConfig.key === "description" ? "opacity-100" : "opacity-0 group-hover/header:opacity-40"}`}
                    >
                      {sortConfig.key === "description" &&
                      sortConfig.direction === "desc"
                        ? "arrow_downward"
                        : "arrow_upward"}
                    </span>
                  </div>
                </th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase text-slate-400 w-16 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {filteredCards.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-400 text-sm"
                  >
                    No items found in this category.
                  </td>
                </tr>
              ) : (
                filteredCards.map((card) => {
                  const config = getCategoryConfig(card.category);
                  return (
                    <tr
                      key={card.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 group transition-colors"
                    >
                      <td className="px-6 py-3 text-center">
                        <CardDragHandle cardId={card.id}>
                          <span
                            title="Drag to another category or group"
                            className={`material-symbols-outlined ${config.color} text-xl`}
                          >
                            {config.icon}
                          </span>
                        </CardDragHandle>
                      </td>
                      <td
                        className="px-4 py-3"
                        onClick={() => onEditCard(card)}
                      >
                        <div className="flex flex-col cursor-pointer">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {card.title}
                          </span>
                          {metadataSummary(card) && (
                            <span className="text-[10px] uppercase tracking-wide text-slate-400">
                              {metadataSummary(card)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className="px-4 py-3"
                        onClick={() => onEditCard(card)}
                      >
                        <span
                          className={`px-2 py-0.5 rounded ${config.badgeBg} ${config.badgeText} text-[10px] font-semibold whitespace-nowrap cursor-pointer`}
                        >
                          {config.label}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3"
                        onClick={() => onEditCard(card)}
                      >
                        <span className="text-xs text-slate-500 line-clamp-1 cursor-pointer">
                          {card.description || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCard(card);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete item"
                        >
                          <span className="material-icons text-lg">delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Floating Action Button for adding cards */}
          <div className="fixed bottom-8 right-8 z-50">
            {selectedCategory === "ALL" && isAddMenuOpen && (
              <>
                {/* Backdrop */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsAddMenuOpen(false)}
                />
                {/* Menu */}
                <div className="absolute bottom-14 right-0 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-2 min-w-[200px] z-50">
                  <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-700 mb-2">
                    Add Item
                  </p>
                  {[
                    Category.RITUALS_MEETINGS,
                    Category.DELIVERY_BOARDS,
                    Category.WORK_ITEMS,
                    Category.TEAMS_UNITS,
                    Category.SOURCES_OF_DEMAND,
                    Category.SYSTEMS_PLATFORMS,
                  ].map((cat) => {
                    const config = CATEGORY_CONFIG[cat];
                    return (
                      <button
                        key={cat}
                        onClick={() => {
                          onAddCard(groupId, cat);
                          setIsAddMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                      >
                        <span
                          className={`material-symbols-outlined text-lg ${config.color}`}
                        >
                          {config.icon}
                        </span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          {config.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (selectedCategory === "ALL") {
                  setIsAddMenuOpen(!isAddMenuOpen);
                } else {
                  onAddCard(groupId, selectedCategory);
                }
              }}
              className="w-12 h-12 rounded-full bg-primary text-white shadow-xl flex items-center justify-center hover:scale-110 transition-transform"
            >
              <span className="material-symbols-outlined">
                {selectedCategory === "ALL" && isAddMenuOpen ? "close" : "add"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeamDetailsPanel;
