/**
 * Matrix lens — groups as rows, categories as columns; drag cards between cells.
 */

import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { buildGroupTree } from '@/utils/groupTree';
import { Category, type Card } from '@/types';
import { CATEGORY_COLORS, CATEGORY_LABELS, CATEGORY_ICONS } from '@/constants';
import { OwnershipMatrix } from './OwnershipMatrix';
import { ownerTeams } from '@/utils/systemOwnership';

const COLUMN_CATEGORIES = [
  Category.SOURCES_OF_DEMAND,
  Category.TEAMS_UNITS,
  Category.RITUALS_MEETINGS,
  Category.WORK_ITEMS,
  Category.DELIVERY_BOARDS,
  Category.SYSTEMS_PLATFORMS,
] as const;

function MatrixCard({
  card,
  subtitle,
  onClick,
}: {
  card: Card;
  subtitle?: string;
  onClick?: (card: Card) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.id,
    data: { cardId: card.id },
  });
  const color = CATEGORY_COLORS[card.category]?.primary ?? '#64748b';
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onClick?.(card)}
      className={`cursor-grab rounded-lg border border-slate-200 bg-white p-2 text-left shadow-sm active:cursor-grabbing dark:border-slate-600 dark:bg-slate-800 ${
        isDragging ? 'opacity-40' : ''
      }`}
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
        {card.title}
      </span>
      {subtitle && (
        <span className="mt-0.5 block truncate text-[10px] text-slate-500 dark:text-slate-400">
          {subtitle}
        </span>
      )}
    </div>
  );
}

function MatrixCell({
  groupId,
  category,
  cards,
  ownerNames,
  onEditCard,
  onAddCard,
}: {
  groupId: string;
  category: Category;
  cards: Card[];
  ownerNames?: Map<string, string>;
  onEditCard?: (card: Card) => void;
  onAddCard?: (groupId: string, category: Category) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `matrix-${groupId}-${category}`,
    data: { groupId, category },
  });
  return (
    <div
      ref={setNodeRef}
      className={`min-h-24 rounded-lg border border-dashed p-2 transition-colors ${
        isOver
          ? 'border-primary bg-primary/5'
          : 'border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-800/40'
      }`}
    >
      <div className="flex flex-col gap-1.5">
        {cards.map((card) => (
          <MatrixCard
            key={card.id}
            card={card}
            subtitle={
              card.category === Category.SYSTEMS_PLATFORMS
                ? ownerNames?.get(card.id) ?? 'Unowned'
                : undefined
            }
            onClick={onEditCard}
          />
        ))}
      </div>
      <button
        onClick={() => onAddCard?.(groupId, category)}
        aria-label={`Add ${CATEGORY_LABELS[category]} in ${groupId}`}
        className="mt-2 flex w-full items-center justify-center gap-1 rounded border border-transparent py-1 text-[11px] text-slate-400 hover:border-slate-200 hover:text-primary"
      >
        <span className="material-icons text-sm">add</span> Add
      </button>
    </div>
  );
}

export function MatrixLens({
  onEditCard,
  onAddCard,
}: {
  onEditCard?: (card: Card) => void;
  onAddCard?: (groupId: string, category: Category) => void;
}) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const updateCard = useCardStore((state) => state.updateCard);
  const groups = useGroupStore((state) => state.groups);
  const [level, setLevel] = useState<'root' | 'children'>('root');
  const [mode, setMode] = useState<'category' | 'ownership'>('category');
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const rows = useMemo(() => {
    const tree = buildGroupTree(groups);
    return level === 'root' ? tree : tree.flatMap((group) => group.children);
  }, [groups, level]);

  const ownerNames = useMemo(() => {
    const map = new Map<string, string>();
    cards.forEach((card) => {
      if (card.category !== Category.SYSTEMS_PLATFORMS) return;
      const owners = ownerTeams(card.id, cards, connections.values());
      map.set(
        card.id,
        owners.length > 0
          ? `Owner: ${owners.map((owner) => owner.title).join(', ')}`
          : 'Unowned'
      );
    });
    return map;
  }, [cards, connections]);

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const drop = event.over?.data.current as
      | { groupId?: string; category?: Category }
      | undefined;
    if (!drop?.groupId || !drop.category) return;
    const cardId = String(event.active.data.current?.cardId ?? event.active.id);
    updateCard(cardId, { groupId: drop.groupId, category: drop.category });
  };

  const activeCard = activeId ? cards.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex h-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-4 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-700 dark:bg-slate-800">
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white">Matrix</h1>
            <p className="text-xs text-slate-500">Structure by group and category of work</p>
          </div>
          <select
            aria-label="Matrix view"
            value={mode}
            onChange={(e) => setMode(e.target.value as 'category' | 'ownership')}
            className="ml-auto h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          >
            <option value="category">Groups × categories</option>
            <option value="ownership">Teams × systems</option>
          </select>
          <select
            aria-label="Matrix level"
            value={level}
            onChange={(e) => setLevel(e.target.value as 'root' | 'children')}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          >
            <option value="root">Top-level groups</option>
            <option value="children">Sub-groups</option>
          </select>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {mode === 'ownership' ? (
            <OwnershipMatrix onEditCard={onEditCard} />
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No groups at this level. Add groups in the Structure editor.
            </p>
          ) : (
            <div
              className="grid min-w-[1100px] gap-2"
              style={{ gridTemplateColumns: `180px repeat(${COLUMN_CATEGORIES.length}, minmax(160px, 1fr))` }}
            >
              <div />
              {COLUMN_CATEGORIES.map((category) => (
                <div
                  key={category}
                  className="flex items-center gap-2 rounded-lg bg-white p-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800"
                >
                  <span
                    className="material-symbols-outlined text-base"
                    style={{ color: CATEGORY_COLORS[category]?.primary }}
                  >
                    {CATEGORY_ICONS[category]}
                  </span>
                  {CATEGORY_LABELS[category]}
                </div>
              ))}
              {rows.map((group) => (
                <div key={group.id} className="contents">
                  <div
                    className="flex items-center gap-2 rounded-lg bg-white p-2 dark:bg-slate-800"
                    style={{ borderLeft: `4px solid ${group.color}` }}
                  >
                    <span className="material-icons text-sm text-slate-400">{group.icon || 'folder'}</span>
                    <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {group.name}
                    </span>
                  </div>
                  {COLUMN_CATEGORIES.map((category) => (
                    <MatrixCell
                      key={`${group.id}-${category}`}
                      groupId={group.id}
                      category={category}
                      cards={Array.from(cards.values()).filter(
                        (card) => card.groupId === group.id && card.category === category
                      )}
                      ownerNames={ownerNames}
                      onEditCard={onEditCard}
                      onAddCard={onAddCard}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {activeCard && (
          <div className="w-40 rounded-lg border border-primary bg-white p-2 text-xs font-semibold shadow-xl dark:bg-slate-800">
            {activeCard.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

export default MatrixLens;
