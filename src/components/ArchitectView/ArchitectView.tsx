import { useState, useRef, useEffect, useCallback } from "react";
import { useCardStore } from "@/stores/cardStore";
import { CardComponent } from "@/components/Card";
import { DEFAULT_TIERS, CATEGORY_LABELS } from "@/constants";
import { Category, GovernanceTier } from "@/types";
import type { Card } from "@/types";

interface ArchitectViewProps {
  onAddCard?: (tierId: string, category: Category) => void;
  onEditCard?: (card: Card) => void;
}

interface DragState {
  isDragging: boolean;
  sourceCard: Card | null;
  currentX: number;
  currentY: number;
  targetCard: Card | null;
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
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    sourceCard: null,
    currentX: 0,
    currentY: 0,
    targetCard: null,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const getCardsByTierAndCategory = useCardStore(
    (state) => state.getCardsByCategory,
  );
  const addConnection = useCardStore((state) => state.addConnection);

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

  // Handle drag start from a card
  const handleConnectStart = useCallback(
    (card: Card, event: React.MouseEvent) => {
      setDragState({
        isDragging: true,
        sourceCard: card,
        currentX: event.clientX,
        currentY: event.clientY,
        targetCard: null,
      });
    },
    [],
  );

  // Handle mouse move during drag
  useEffect(() => {
    if (!dragState.isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      setDragState((prev) => ({
        ...prev,
        currentX: e.clientX,
        currentY: e.clientY,
      }));
    };

    const handleMouseUp = () => {
      setDragState((prev) => {
        // If we have a target card, create the connection
        if (
          prev.sourceCard &&
          prev.targetCard &&
          prev.sourceCard.id !== prev.targetCard.id
        ) {
          addConnection(prev.sourceCard.id, prev.targetCard.id);
        }
        return {
          isDragging: false,
          sourceCard: null,
          currentX: 0,
          currentY: 0,
          targetCard: null,
        };
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragState.isDragging, addConnection]);

  // Calculate source position for connector line
  const getSourcePosition = () => {
    if (!dragState.sourceCard || !containerRef.current) return null;

    // Find the source card element
    const sourceElement = document.querySelector(
      `[data-card-id="${dragState.sourceCard.id}"]`,
    );
    if (!sourceElement) return null;

    const rect = sourceElement.getBoundingClientRect();
    const containerRect = containerRef.current.getBoundingClientRect();

    return {
      x: rect.right - containerRect.left + containerRef.current.scrollLeft,
      y:
        rect.top +
        rect.height / 2 -
        containerRect.top +
        containerRef.current.scrollTop,
    };
  };

  // Handle card hover during drag
  const handleCardMouseEnter = useCallback(
    (card: Card) => {
      if (dragState.isDragging && dragState.sourceCard?.id !== card.id) {
        setDragState((prev) => ({ ...prev, targetCard: card }));
      }
    },
    [dragState.isDragging, dragState.sourceCard],
  );

  const handleCardMouseLeave = useCallback(() => {
    setDragState((prev) => ({ ...prev, targetCard: null }));
  }, []);

  const sourcePos = getSourcePosition();

  return (
    <div
      ref={containerRef}
      className="w-full h-full overflow-auto bg-slate-50 dark:bg-slate-900 p-6 relative"
    >
      {/* Connector Line SVG Overlay */}
      {dragState.isDragging && sourcePos && (
        <svg
          className="absolute inset-0 pointer-events-none z-50 overflow-visible"
          style={{ width: "100%", height: "100%" }}
        >
          <line
            x1={sourcePos.x}
            y1={sourcePos.y}
            x2={
              dragState.currentX -
              (containerRef.current?.getBoundingClientRect().left || 0) +
              (containerRef.current?.scrollLeft || 0)
            }
            y2={
              dragState.currentY -
              (containerRef.current?.getBoundingClientRect().top || 0) +
              (containerRef.current?.scrollTop || 0)
            }
            stroke="#3b82f6"
            strokeWidth="2"
            strokeDasharray="5,5"
            className="drop-shadow-md"
          />
          <circle
            cx={sourcePos.x}
            cy={sourcePos.y}
            r="6"
            fill="#3b82f6"
            className="drop-shadow-md"
          />
        </svg>
      )}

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
                  <div
                    key={cellKey}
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
                        <div
                          key={card.id}
                          data-card-id={card.id}
                          onMouseEnter={() => handleCardMouseEnter(card)}
                          onMouseLeave={handleCardMouseLeave}
                        >
                          <CardComponent
                            card={card}
                            onEdit={handleCardClick}
                            onConnectStart={handleConnectStart}
                            showConnections={showConnections}
                            compact={true}
                            isDragSource={dragState.sourceCard?.id === card.id}
                            isDragTarget={dragState.targetCard?.id === card.id}
                          />
                        </div>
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
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ArchitectView;
