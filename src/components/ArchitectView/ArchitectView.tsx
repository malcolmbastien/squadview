import { useState, useCallback, useMemo } from "react";
import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  rectIntersection,
  DragOverlay,
} from "@dnd-kit/core";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { CardComponent } from "@/components/Card";
import { GroupManager } from "@/components/GroupManager";
import { NetworkView } from "@/components/NetworkView";
import { CATEGORY_LABELS, CATEGORY_ICONS } from "@/constants";
import { Category } from "@/types";
import type { Card, Group } from "@/types";

interface ArchitectViewProps {
  onAddCard?: (groupId: string, category: Category) => void;
  onEditCard?: (card: Card) => void;
}

// Draggable Card Wrapper
function DraggableCard({
  card,
  onEdit,
  showConnections,
}: {
  card: Card;
  onEdit?: (card: Card) => void;
  showConnections: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.id,
    data: { card },
  });

  const style = {
    opacity: isDragging ? 0.3 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`touch-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
    >
      <CardComponent
        card={card}
        onEdit={onEdit}
        showConnections={showConnections}
        compact={true}
      />
    </div>
  );
}

// Droppable Cell Wrapper
function DroppableCell({
  id,
  children,
  className,
  disabled,
  onMouseEnter,
  onMouseLeave,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      className={`${className} ${!disabled && isOver ? "ring-2 ring-primary ring-inset bg-primary/5" : ""} ${disabled ? "opacity-50 grayscale" : ""}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}

// Group Icon component using Tailwind
function GroupIcon({ group }: { group: Group }) {
  return (
    <div
      className="w-3 h-3 rotate-45 mr-2"
      style={{ backgroundColor: group.color }}
    />
  );
}

// Helper to get child groups count from a groups map
function getChildCount(groups: Map<string, Group>, groupId: string): number {
  return Array.from(groups.values()).filter((g) => g.parentId === groupId).length;
}

// Helper to get parent name from a groups map
function getParentName(groups: Map<string, Group>, groupId: string): string | null {
  const group = groups.get(groupId);
  if (!group?.parentId) return null;
  const parent = groups.get(group.parentId);
  return parent?.name || null;
}

export function ArchitectView({ onAddCard, onEditCard }: ArchitectViewProps) {
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [showConnections] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [isGroupManagerOpen, setIsGroupManagerOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | undefined>(undefined);
  const [localGraphGroupId, setLocalGraphGroupId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const cards = useCardStore((state) => state.cards);
  const updateCard = useCardStore((state) => state.updateCard);
  const groups = useGroupStore((state) => state.groups);

  const getCardsByGroupAndCategory = useCallback(
    (groupId: string, category: Category) => {
      const result: Card[] = [];
      cards.forEach((card) => {
        if (card.groupId === groupId && card.category === category) {
          result.push(card);
        }
      });
      return result.sort((a, b) => a.title.localeCompare(b.title));
    },
    [cards]
  );

  const categories: Category[] = [
    Category.SOURCES_OF_DEMAND,
    Category.TEAMS_UNITS,
    Category.RITUALS_MEETINGS,
    Category.DELIVERY_BOARDS,
    Category.WORK_ITEMS,
  ];

  const handleAddCard = (groupId: string, category: Category) => {
    onAddCard?.(groupId, category);
  };

  const handleCardClick = (card: Card) => {
    onEditCard?.(card);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const card = active.data.current?.card as Card;
    setActiveId(active.id as string);
    if (card) {
      setActiveCategory(card.category);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setActiveCategory(null);

    if (over) {
      const cardId = active.id as string;
      const overId = over.id as string;

      // The overId is "groupId-category".
      // We need to parse it carefully since groupId and category can contain hyphens.
      // Strategy: Find the group whose ID matches the start of overId.
      
      let targetGroup: Group | undefined;
      for (const [, group] of groups) {
        if (overId.startsWith(group.id)) {
          targetGroup = group;
          break;
        }
      }
      
      if (targetGroup) {
        const newGroupId = targetGroup.id;
        const newCategory = overId.replace(`${newGroupId}-`, "") as Category;

        updateCard(cardId, { groupId: newGroupId, category: newCategory });
      }
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
    setActiveCategory(null);
  };

  const activeCard = activeId ? cards.get(activeId) : null;

  // Get all groups in order (including children) - memoized to prevent infinite loops
  const groupsMap = useGroupStore((state) => state.groups);
  const sortedGroups = useMemo(() => {
    return Array.from(groupsMap.values()).sort((a, b) => {
      // First sort by parent (root groups first)
      if (!a.parentId && b.parentId) return -1;
      if (a.parentId && !b.parentId) return 1;
      // Then by order
      return a.order - b.order;
    });
  }, [groupsMap]);

  // Render a single group
  const renderGroup = (group: Group) => (
    <div
      key={group.id}
      className="bg-slate-200/50 dark:bg-slate-800/50 rounded-xl p-4"
    >
      {/* Group Header */}
      <div className="flex items-center gap-2 mb-4">
        <GroupIcon group={group} />
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
          {group.name}
        </h2>
        {/* Parent/Child Indicators */}
        <div className="flex items-center gap-1.5 ml-2">
          {getChildCount(groups, group.id) > 0 && (
            <span
              className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
              title={`Has ${getChildCount(groups, group.id)} sub-group(s)`}
            >
              <span className="material-icons text-xs align-middle mr-0.5">account_tree</span>
              {getChildCount(groups, group.id)}
            </span>
          )}
          {getParentName(groups, group.id) && (
            <span
              className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              title={`Child of ${getParentName(groups, group.id)}`}
            >
              <span className="material-icons text-xs align-middle mr-0.5">subdirectory_arrow_right</span>
              {getParentName(groups, group.id)}
            </span>
          )}
        </div>
        {/* Local Graph Button */}
        <button
          onClick={() => setLocalGraphGroupId(group.id)}
          className="ml-2 p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-500 dark:hover:text-blue-300 dark:hover:bg-blue-900/20 transition-all"
          title="View local graph"
        >
          <span className="material-icons text-sm">account_tree</span>
        </button>
        {/* Edit Group Button */}
        <button
          onClick={() => {
            setEditingGroupId(group.id);
            setIsGroupManagerOpen(true);
          }}
          className="ml-2 p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-700 transition-all"
          title="Edit group"
        >
          <span className="material-icons text-sm">edit</span>
        </button>
      </div>

      {/* Category Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {categories.map((category) => {
          const cellKey = `${group.id}-${category}`;
          const categoryCards = getCardsByGroupAndCategory(
            group.id,
            category
          );

          return (
            <DroppableCell
              key={cellKey}
              id={cellKey}
              disabled={
                activeCategory !== null && activeCategory !== category
              }
              className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
              onMouseEnter={() => setHoveredCell(cellKey)}
              onMouseLeave={() => setHoveredCell(null)}
            >
              {/* Category Header */}
              <div className="flex items-center justify-between px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="material-icons text-sm text-slate-500 dark:text-slate-400">
                    {CATEGORY_ICONS[category]}
                  </span>
                  <span className="tier-label dark:text-slate-300">
                    {CATEGORY_LABELS[category]}
                  </span>
                </div>
                <button
                  onClick={() => handleAddCard(group.id, category)}
                  className="flex items-center justify-center w-6 h-6 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-600 hover:text-slate-700 dark:hover:text-slate-200 transition-all duration-200"
                  title="Add card"
                >
                  <span className="material-icons text-sm">add</span>
                </button>
              </div>

              {/* Cards Container */}
              <div className="p-3 min-h-[100px] space-y-2">
                {categoryCards.map((card) => (
                  <DraggableCard
                    key={card.id}
                    card={card}
                    onEdit={handleCardClick}
                    showConnections={showConnections}
                  />
                ))}

                {/* Empty State / Add Button */}
                {categoryCards.length === 0 &&
                  hoveredCell === cellKey && (
                    <button
                      onClick={() =>
                        handleAddCard(group.id, category)
                      }
                      className="w-full py-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg text-slate-400 dark:text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-500 dark:hover:text-slate-400 transition-all duration-200 flex items-center justify-center gap-2"
                    >
                      <span className="material-icons text-sm">
                        add
                      </span>
                      <span className="text-sm">Add Card</span>
                    </button>
                  )}
              </div>
            </DroppableCell>
          );
        })}
      </div>
    </div>
  );

  // Render the groups list (either all groups or just the local graph group)
  const renderGroups = () => {
    const groupsToRender = localGraphGroupId 
      ? sortedGroups.filter(g => g.id === localGraphGroupId)
      : sortedGroups;
    
    return (
      <div className="space-y-6">
        {groupsToRender.length === 0 ? (
          <div className="text-center p-12 text-slate-500 dark:text-slate-400">
            <span className="material-icons text-6xl mb-4">folder_off</span>
            <p className="text-lg">No groups defined</p>
            <p className="text-sm mt-2">
              Create groups to start organizing your cards
            </p>
          </div>
        ) : (
          groupsToRender.map(renderGroup)
        )}
      </div>
    );
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="w-full h-full overflow-auto bg-slate-50 dark:bg-slate-900 p-6 relative">
        {/* Top Controls Bar - hide in Local Graph view */}
        {!localGraphGroupId && (
          <div className="flex items-center justify-end gap-3 mb-4">
            <button
              onClick={() => {
                setEditingGroupId(undefined);
                setIsGroupManagerOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all text-sm font-medium"
            >
              <span className="material-icons text-sm">folder</span>
              Manage Groups
            </button>
          </div>
        )}
        
        {localGraphGroupId ? (
          // Local graph mode: split view
          <div className="flex flex-col gap-4 h-full min-h-0">
            {/* Banner at top */}
            {(() => {
              const currentGroup = sortedGroups.find(g => g.id === localGraphGroupId);
              return currentGroup && (
                <div className="flex-none bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="material-icons text-blue-600 dark:text-blue-400">account_tree</span>
                    <div>
                      <div className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400 tracking-wider">
                        Local Graph View
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <GroupIcon group={currentGroup} />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {currentGroup.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setLocalGraphGroupId(null)}
                    className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all text-sm font-medium flex items-center gap-1"
                  >
                    <span className="material-icons text-sm">close</span>
                    Exit Local View
                  </button>
                </div>
              );
            })()}
            {/* Network View */}
            <div className="flex-1 min-h-0 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <NetworkView onNodeClick={handleCardClick} groupId={localGraphGroupId} />
            </div>
            {/* Groups on bottom */}
            <div className="flex-none">
              {renderGroups()}
            </div>
          </div>
        ) : (
          // Normal mode: just render groups
          renderGroups()
        )}
        
        <DragOverlay dropAnimation={null}>
          {activeCard ? (
            <div className="w-[280px] rotate-2 shadow-2xl opacity-90 cursor-grabbing">
              <CardComponent
                card={activeCard}
                showConnections={false}
                compact={true}
              />
            </div>
          ) : null}
        </DragOverlay>
        </div>
      </DndContext>

      {/* Group Manager Modal */}
      <GroupManager
        isOpen={isGroupManagerOpen}
        onClose={() => {
          setIsGroupManagerOpen(false);
          setEditingGroupId(undefined);
        }}
        initialGroupId={editingGroupId}
      />
    </>
  );
}

export default ArchitectView;
