import { useState, useCallback } from "react";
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
  DragOverlay
} from "@dnd-kit/core";
import { useCardStore } from "@/stores/cardStore";
import { CardComponent } from "@/components/Card";
import { DEFAULT_TIERS, CATEGORY_LABELS } from "@/constants";
import { Category, GovernanceTier } from "@/types";
import type { Card } from "@/types";

interface ArchitectViewProps {
  onAddCard?: (tierId: string, category: Category) => void;
  onEditCard?: (card: Card) => void;
}



// Draggable Card Wrapper
function DraggableCard({ 
  card, 
  onEdit, 
  showConnections
}: { 
  card: Card; 
  onEdit?: (card: Card) => void;
  showConnections: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.id,
    data: { card }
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
      className={`touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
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
  onMouseLeave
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
    disabled
  });

  return (
    <div 
      ref={setNodeRef} 
      className={`${className} ${!disabled && isOver ? 'ring-2 ring-primary ring-inset bg-primary/5' : ''} ${disabled ? 'opacity-50 grayscale' : ''}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}

// Diamond icon component using Tailwind
function DiamondIcon({ tier }: { tier: GovernanceTier }) {
  const tierColorClass = {
    [GovernanceTier.STRATEGIC]: "bg-tier-strategic",
    [GovernanceTier.PORTFOLIO]: "bg-tier-portfolio",
    [GovernanceTier.TEAM]: "bg-tier-team",
  }[tier];

  return <div className={`w-3 h-3 rotate-45 ${tierColorClass} mr-2`} />;
}

export function ArchitectView({ onAddCard, onEditCard }: ArchitectViewProps) {
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [showConnections, setShowConnections] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const cards = useCardStore((state) => state.cards);
  const updateCard = useCardStore((state) => state.updateCard);

  const getCardsByTierAndCategory = useCallback((tierId: string, category: Category) => {
    const result: Card[] = [];
    cards.forEach((card) => {
      if (card.tierId === tierId && card.category === category) {
        result.push(card);
      }
    });
    return result.sort((a, b) => a.title.localeCompare(b.title));
  }, [cards]);

  const categories: Category[] = [
    Category.SOURCES_OF_DEMAND,
    Category.TEAMS_UNITS,
    Category.RITUALS_MEETINGS,
    Category.DELIVERY_BOARDS,
    Category.WORK_ITEMS,
  ];

  const handleAddCard = (tierId: string, category: Category) => {
    onAddCard?.(tierId, category);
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
      
      // The overId is "tierId-category". 
      // Since tierId and category can contain hyphens or underscores, 
      // we need to be careful with splitting.
      // Better to find the tier that matches the start.
      
      const targetTier = DEFAULT_TIERS.find(t => overId.startsWith(t.id));
      if (targetTier) {
        const newTierId = targetTier.id;
        const newCategory = overId.replace(`${newTierId}-`, "") as Category;
        
        updateCard(cardId, { tierId: newTierId, category: newCategory });
      }
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
    setActiveCategory(null);
  };

  const activeCard = activeId ? cards.get(activeId) : null;

  return (
    <DndContext 
      sensors={sensors} 
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      collisionDetection={rectIntersection}
    >
      <div
        className="w-full h-full overflow-auto bg-slate-50 dark:bg-slate-900 p-6 relative"
      >
        {/* Show Connections Toggle */}
        <div className="flex justify-end mb-4">
          <button
            onClick={() => setShowConnections(!showConnections)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              showConnections
                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
            }`}
            title={showConnections ? "Hide connections" : "Show connections"}
          >
            <span className="material-icons text-sm">
              {showConnections ? "visibility_off" : "visibility"}
            </span>
            <span>
              {showConnections ? "Hide Connections" : "Show Connections"}
            </span>
          </button>
        </div>

        {/* Three Tier Sections */}
        <div className="space-y-6">
          {DEFAULT_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="bg-slate-200/50 dark:bg-slate-800/50 rounded-xl p-4"
            >
              {/* Tier Header */}
              <div className="flex items-center gap-2 mb-4">
                <DiamondIcon tier={tier.name} />
                <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {tier.name.replace("_", " ")} Tier
                </h2>
              </div>

              {/* Category Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {categories.map((category) => {
                  const cellKey = `${tier.id}-${category}`;
                  const categoryCards = getCardsByTierAndCategory(
                    tier.id,
                    category,
                  );

                  return (
                    <DroppableCell
                      key={cellKey}
                      id={cellKey}
                      disabled={activeCategory !== null && activeCategory !== category}
                      className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
                      onMouseEnter={() => setHoveredCell(cellKey)}
                      onMouseLeave={() => setHoveredCell(null)}
                    >
                      {/* Category Header */}
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                        <span className="tier-label dark:text-slate-300">
                          {CATEGORY_LABELS[category]}
                        </span>
                        <button
                          onClick={() => handleAddCard(tier.id, category)}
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
                              onClick={() => handleAddCard(tier.id, category)}
                              className="w-full py-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg text-slate-400 dark:text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-500 dark:hover:text-slate-400 transition-all duration-200 flex items-center justify-center gap-2"
                            >
                              <span className="material-icons text-sm">add</span>
                              <span className="text-sm">Add Card</span>
                            </button>
                          )}
                      </div>
                    </DroppableCell>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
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
    </DndContext>
  );
}

export default ArchitectView;
