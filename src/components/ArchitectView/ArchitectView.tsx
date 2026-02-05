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
import { useGroupStore } from "@/stores/groupStore";
import { CardComponent } from "@/components/Card";
import { GroupManager } from "@/components/GroupManager";
import { OrganizationTree } from "@/components/OrganizationTree";
import { TeamDetailsPanel } from "@/components/TeamDetailsPanel";
import { OrganizationSummary } from "@/components/OrganizationSummary";
import { Category } from "@/types";
import type { Card, Group } from "@/types";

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
  const [isGroupManagerOpen, setIsGroupManagerOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | undefined>(undefined);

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
        
        // Update selected group to show the moved card
        onSelectGroup(newGroupId);
      }
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const activeCard = activeId ? cards.get(activeId) : null;

  // Handle group selection from sidebar
  const handleSelectGroup = (groupId: string | null) => {
    onSelectGroup(groupId);
  };

  // Handle edit group from sidebar
  const handleEditGroup = (groupId: string) => {
    if (onEditGroup) {
      // Use new standalone page approach
      onEditGroup(groupId);
    } else {
      // Fallback to modal approach
      setEditingGroupId(groupId);
      setIsGroupManagerOpen(true);
    }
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
              onEditGroup={handleEditGroup}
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
