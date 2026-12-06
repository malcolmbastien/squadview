import { useState } from "react";
import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import { useCardStore } from "@/stores/cardStore";
import { CardComponent } from "@/components/Card";
import { OrganizationTree } from "@/components/OrganizationTree";
import { TeamDetailsPanel } from "@/components/TeamDetailsPanel";
import { OrganizationSummary } from "@/components/OrganizationSummary";
import { Category } from "@/types";
import type { Card } from "@/types";

interface ArchitectViewProps {
  onAddCard?: (groupId: string, category: Category) => void;
  onEditCard?: (card: Card) => void;
  onEditGroup?: (groupId: string) => void;
  onEditStructure?: () => void;
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
}

export function ArchitectView({ 
  onAddCard, 
  onEditCard, 
  onEditGroup,
  onEditStructure,
  selectedGroupId,
  onSelectGroup
}: ArchitectViewProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const cards = useCardStore((state) => state.cards);
  const updateCard = useCardStore((state) => state.updateCard);

  const handleAddCard = (groupId: string, category: Category) => {
    onAddCard?.(groupId, category);
  };

  const handleCardClick = (card: Card) => {
    onEditCard?.(card);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    const drop = over?.data.current as
      | { groupId?: string; category?: Category }
      | undefined;
    if (!drop?.groupId) return;

    // The dragged handle carries its card id; the drop target carries a typed
    // payload, so group/category ids with hyphens can never be mis-parsed.
    const cardId = String(active.data.current?.cardId ?? active.id);
    updateCard(cardId, {
      groupId: drop.groupId,
      ...(drop.category ? { category: drop.category } : {}),
    });
    onSelectGroup(drop.groupId);
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const activeCard = activeId ? cards.get(activeId) : null;

  // Handle group selection from sidebar
  const handleSelectGroup = (groupId: string | null) => {
    onSelectGroup(groupId);
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="w-full h-full flex bg-slate-50 dark:bg-slate-900 overflow-hidden">
          {/* Left Sidebar - Organization Tree */}
          <aside className="w-72 bg-white dark:bg-[#1a212e] border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 p-4">
            <OrganizationTree
              selectedGroupId={selectedGroupId}
              onSelectGroup={handleSelectGroup}
              onEditStructure={onEditStructure}
            />
          </aside>

          {/* Right Column - Team Details */}
          {selectedGroupId ? (
            <TeamDetailsPanel
              groupId={selectedGroupId}
              onAddCard={handleAddCard}
              onEditCard={handleCardClick}
              onEditGroup={onEditGroup}
              onSelectGroup={handleSelectGroup}
            />
          ) : (
            <OrganizationSummary onSelectGroup={handleSelectGroup} />
          )}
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
    </>
  );
}

export default ArchitectView;
