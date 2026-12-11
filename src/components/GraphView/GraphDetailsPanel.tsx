import { createPortal } from 'react-dom';

import { Category, ConnectionType } from '@/types';
import type { Card, Connection, Group } from '@/types';
import {
  CATEGORY_COLORS,
  CATEGORY_DISPLAY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_LABELS,
} from '@/constants';
import { relationshipLabel } from '@/utils/relationshipSemantics';
import {
  consumerTeams,
  ownedSystems,
  ownerTeams,
  usedSystems,
} from '@/utils/systemOwnership';

export interface GraphDetailsPanelProps {
  card: Card;
  connections: Connection[];
  cardById: Map<string, Card>;
  group?: Group;
  onClose: () => void;
  onEdit: (card: Card) => void;
  onInspect: (card: Card) => void;
  onTrace: (card: Card) => void;
  onOpenCanvas: (card: Card) => void;
  onSelectCard: (card: Card) => void;
  onHoverCard?: (card: Card | null) => void;
  onFocus: (card: Card) => void;
}

interface MetadataItem {
  label: string;
  value: string;
}

/** Type-specific fields, flattened into label/value rows for the summary. */
function metadataItems(card: Card): MetadataItem[] {
  const meta = card.metadata;
  const items: MetadataItem[] = [];

  if (meta.members?.length) {
    items.push({ label: 'Members', value: `${meta.members.length} members` });
  }
  if (meta.frequency) {
    items.push({ label: 'Frequency', value: meta.frequency.replace(/_/g, ' ') });
  }
  if (meta.attendees?.length) {
    items.push({ label: 'Attendees', value: meta.attendees.join(', ') });
  }
  if (meta.demandType) {
    items.push({ label: 'Demand type', value: meta.demandType });
  }
  if (meta.boardType) {
    items.push({ label: 'Board type', value: meta.boardType });
  }
  if (meta.status) {
    items.push({ label: 'Status', value: meta.status });
  }
  if (meta.wipLimit !== undefined) {
    items.push({ label: 'WIP limit', value: String(meta.wipLimit) });
  }
  if (meta.systemType) {
    items.push({ label: 'System type', value: meta.systemType.replace(/_/g, ' ') });
  }

  return items;
}

export function GraphDetailsPanel({
  card,
  connections,
  cardById,
  group,
  onClose,
  onEdit,
  onInspect,
  onTrace,
  onOpenCanvas,
  onFocus,
  onSelectCard,
  onHoverCard,
}: GraphDetailsPanelProps) {
  const display = CATEGORY_DISPLAY_COLORS[card.category];
  const categoryLabel = CATEGORY_LABELS[card.category] ?? card.category;
  const categoryIcon = CATEGORY_ICONS[card.category] ?? 'label';
  const details = metadataItems(card);

  const related = connections
    .filter(
      (connection) =>
        connection.sourceCardId === card.id ||
        connection.targetCardId === card.id,
    )
    .map((connection) => {
      const isSource = connection.sourceCardId === card.id;
      const otherId = isSource
        ? connection.targetCardId
        : connection.sourceCardId;
      return {
        connection,
        otherCard: cardById.get(otherId),
        label:
          connection.description?.trim() ||
          relationshipLabel(connection.type ?? ConnectionType.INFORMS, isSource),
      };
    })
    .filter(
      (
        entry,
      ): entry is {
        connection: Connection;
        otherCard: Card;
        label: string;
      } => entry.otherCard !== undefined,
    );

  const isSystemCard = card.category === Category.SYSTEMS_PLATFORMS;
  const isTeamCard = card.category === Category.TEAMS_UNITS;
  const owners = isSystemCard
    ? ownerTeams(card.id, cardById, connections)
    : [];
  const consumers = isSystemCard
    ? consumerTeams(card.id, cardById, connections)
    : [];
  const owned = isTeamCard
    ? ownedSystems(card.id, cardById, connections)
    : [];
  const used = isTeamCard
    ? usedSystems(card.id, cardById, connections)
    : [];

  const actions = [
    { label: 'Focus connections', icon: 'center_focus_strong', onClick: onFocus },
    { label: 'Edit', icon: 'edit', onClick: onEdit },
    { label: 'Inspect in Modeller', icon: 'grid_view', onClick: onInspect },
    { label: 'Trace in Flow', icon: 'account_tree', onClick: onTrace },
    ...(card.category === Category.RITUALS_MEETINGS
      ? [
          {
            label: 'Ritual details',
            icon: 'event_note',
            onClick: onOpenCanvas,
          },
        ]
      : []),
  ];

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50 flex justify-end">
      <div
        role="dialog"
        aria-label={`Details for ${card.title}`}
        className="pointer-events-auto relative flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Header */}
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold text-slate-900 dark:text-white">
              {card.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                  display?.badgeBg ?? 'bg-slate-200 dark:bg-slate-700'
                } ${display?.badgeText ?? 'text-slate-700 dark:text-slate-300'}`}
              >
                <span
                  className="material-icons text-xs"
                  aria-hidden="true"
                >
                  {categoryIcon}
                </span>
                {categoryLabel}
              </span>
              {group && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: group.color }}
                    aria-hidden="true"
                  />
                  {group.name}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close details"
            aria-label="Close details"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <span className="material-icons text-lg" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex flex-col gap-6 px-5 py-5">
          {/* Description */}
          {card.description && (
            <section aria-label="Description">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Description
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {card.description}
              </p>
            </section>
          )}

          {/* Type-specific metadata */}
          {details.length > 0 && (
            <section aria-label="Details">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Details
              </h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                {details.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      {item.label}
                    </dt>
                    <dd className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Related cards */}
          {(isSystemCard || isTeamCard) && (
            <section aria-label="System ownership">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                System ownership
              </h3>
              <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
                {isSystemCard ? (
                  <>
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Owner:{" "}
                      </span>
                      {owners.length > 0 ? (
                        owners.map((team) => team.title).join(", ")
                      ) : (
                        <span className="italic text-amber-600 dark:text-amber-400">
                          No owner assigned
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Consumers:{" "}
                      </span>
                      {consumers.length > 0
                        ? consumers.map((team) => team.title).join(", ")
                        : "None recorded"}
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Owns:{" "}
                      </span>
                      {owned.length > 0
                        ? owned.map((system) => system.title).join(", ")
                        : "No systems"}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Uses:{" "}
                      </span>
                      {used.length > 0
                        ? used.map((system) => system.title).join(", ")
                        : "No systems"}
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* Actions */}
          <section aria-label="Actions">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Actions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => action.onClick(card)}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary/5 dark:border-slate-700 dark:text-slate-200 dark:hover:border-primary/40 dark:hover:bg-primary/10"
                >
                  <span className="material-icons text-base" aria-hidden="true">
                    {action.icon}
                  </span>
                  {action.label}
                </button>
              ))}
            </div>
          </section>

          <section aria-label="Relationships">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Relationships ({related.length})
            </h3>
            {related.length === 0 ? (
              <p className="text-xs italic text-slate-500 dark:text-slate-500">
                No connections yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {related.map(({ connection, otherCard, label }) => (
                  <li key={connection.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCard(otherCard)}
                      onMouseEnter={() => onHoverCard?.(otherCard)}
                      onMouseLeave={() => onHoverCard?.(null)}
                      onFocus={() => onHoverCard?.(otherCard)}
                      onBlur={() => onHoverCard?.(null)}
                      title={`View ${otherCard.title} — ${label}`}
                      className="flex w-full items-start gap-2 rounded-md border border-slate-200 px-2.5 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 dark:border-slate-700 dark:hover:border-primary/40 dark:hover:bg-primary/10"
                    >
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[otherCard.category]?.primary ??
                            '#64748b',
                        }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100">
                          {label}
                        </span>
                        <span className="mt-1 flex items-start gap-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                          <span className="break-words font-medium text-slate-700 dark:text-slate-200">
                            {otherCard.title}
                          </span>
                          <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                            {CATEGORY_LABELS[otherCard.category] ??
                              otherCard.category}
                          </span>
                        </span>
                      </span>
                      <span
                        className="material-icons mt-0.5 shrink-0 text-base text-slate-500"
                        aria-hidden="true"
                      >
                        chevron_right
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default GraphDetailsPanel;
