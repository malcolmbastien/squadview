/** Cadence lens — rituals grouped by frequency, each opening its brief. */

import { useMemo, useState } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { Category, Frequency, type Card } from '@/types';
import { RitualCanvas } from '@/components/RitualCanvas/RitualCanvas';
import { analyzeModelHealth } from '@/utils/modelHealth';
import { useGroupStore } from '@/stores/groupStore';

const CADENCE_ORDER: Frequency[] = [
  Frequency.DAILY,
  Frequency.WEEKLY,
  Frequency.BI_WEEKLY,
  Frequency.MONTHLY,
  Frequency.QUARTERLY,
  Frequency.AD_HOC,
];

/** Compact "label: values" row used to surface linked teams, boards and work. */
function LinkedRow({
  icon,
  label,
  values,
}: {
  icon: string;
  label: string;
  values: string[];
}) {
  if (values.length === 0) return null;

  return (
    <span className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
      <span className="material-icons mt-0.5 text-[14px] text-slate-400">
        {icon}
      </span>
      <span className="line-clamp-2 min-w-0">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          {label}:{" "}
        </span>
        {values.join(", ")}
      </span>
    </span>
  );
}

export function CadenceLens({
  selectedCardId,
  onSelectRitual,
  onClearSelection,
}: {
  selectedCardId?: string;
  onSelectRitual?: (card: Card) => void;
  onClearSelection?: () => void;
}) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const groups = useGroupStore((state) => state.groups);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const effectiveId = selectedCardId ?? selectedId;

  const rituals = useMemo(
    () => Array.from(cards.values()).filter((card) => card.category === Category.RITUALS_MEETINGS),
    [cards]
  );
  const findings = useMemo(
    () => analyzeModelHealth(cards, connections, groups),
    [cards, connections, groups]
  );

  // Cards connected to each ritual, grouped when rendering by category so the
  // lens can show who attends, which boards host the work and what is discussed.
  const linkedByCard = useMemo(() => {
    const map = new Map<string, Card[]>();
    const add = (cardId: string, other: Card) => {
      const list = map.get(cardId) ?? [];
      list.push(other);
      map.set(cardId, list);
    };
    connections.forEach((conn) => {
      const source = cards.get(conn.sourceCardId);
      const target = cards.get(conn.targetCardId);
      if (source && target) {
        add(conn.sourceCardId, target);
        add(conn.targetCardId, source);
      }
    });
    return map;
  }, [connections, cards]);
  const selected: Card | undefined = effectiveId ? cards.get(effectiveId) : undefined;

  const openRitual = (card: Card) => {
    if (onSelectRitual) onSelectRitual(card);
    else setSelectedId(card.id);
  };
  const clearRitual = () => {
    if (onClearSelection) onClearSelection();
    else setSelectedId(null);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
      <div className="shrink-0 px-6 pt-6">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          Cadence
        </h1>
        <p className="text-sm text-slate-500">
          When rituals happen, who participates, and the decisions they support.
        </p>
      </div>

      {/* Board and brief stay side by side: opening a ritual never leaves this
          screen, so its teams, boards, work items and brief stay in context. */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden p-6 pt-4">
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {rituals.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-600">
              No rituals yet. Add one in the Modeller to map governance cadence.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
              {CADENCE_ORDER.map((frequency) => {
                const items = rituals.filter((card) => card.metadata.frequency === frequency);
                return (
                  <section
                    key={frequency}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      {frequency.replace(/_/g, ' ')} ({items.length})
                    </h2>
                    <div className="flex flex-col gap-2">
                      {items.map((card) => {
                        const hasFinding = findings.some((f) => f.cardIds.includes(card.id));
                        const isSelected = selected?.id === card.id;
                        const purpose = card.metadata.purpose?.trim();
                        const linked = linkedByCard.get(card.id) ?? [];
                        const boards = linked
                          .filter((other) => other.category === Category.DELIVERY_BOARDS)
                          .map((other) => other.title);
                        const workItems = linked
                          .filter((other) => other.category === Category.WORK_ITEMS)
                          .map((other) => other.title);
                        const demands = linked
                          .filter((other) => other.category === Category.SOURCES_OF_DEMAND)
                          .map((other) => other.title);

                        return (
                          <button
                            key={card.id}
                            onClick={() => openRitual(card)}
                            aria-pressed={isSelected}
                            className={`flex w-full flex-col gap-2 rounded-lg border p-3 text-left transition-colors ${
                              isSelected
                                ? 'border-primary bg-primary/5 dark:bg-primary/10'
                                : 'border-slate-200 hover:border-primary dark:border-slate-600'
                            }`}
                          >
                            <span className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {card.title}
                              </span>
                              {hasFinding && (
                                <span className="material-icons text-sm text-amber-500" title="Needs attention">
                                  warning
                                </span>
                              )}
                            </span>
                            <span
                              className={`line-clamp-2 text-[11px] leading-relaxed ${
                                purpose
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'italic text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {purpose || 'No purpose recorded yet.'}
                            </span>
                            <span className="flex flex-col gap-1">
                              <LinkedRow
                                icon="view_kanban"
                                label="Boards"
                                values={boards}
                              />
                              <LinkedRow
                                icon="layers"
                                label="Work items"
                                values={workItems}
                              />
                              <LinkedRow
                                icon="record_voice_over"
                                label="Demands"
                                values={demands}
                              />
                            </span>
                          </button>
                        );
                      })}
                      {items.length === 0 && (
                        <p className="text-xs text-slate-400">No rituals at this cadence.</p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {/* The detail column is always present so selecting a ritual swaps its
            content in place instead of reflowing the board. */}
        <aside className="min-h-0 w-[420px] max-w-[48%] shrink-0 overflow-y-auto pb-2">
          {selected ? (
            <RitualCanvas
              key={selected.id}
              card={selected}
              connectedCards={linkedByCard.get(selected.id) ?? []}
              onClose={clearRitual}
            />
          ) : (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-600 dark:bg-slate-800/60">
              <span className="material-icons text-4xl text-slate-300 dark:text-slate-600">
                event_note
              </span>
              <h2 className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
                Ritual brief
              </h2>
              <p className="mt-1 max-w-[240px] text-xs text-slate-400 dark:text-slate-500">
                Select a ritual to see its purpose, decisions, attending teams,
                boards and work items.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default CadenceLens;
