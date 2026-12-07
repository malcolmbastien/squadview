/**
 * Ritual brief for RITUAL cards: the purpose, outcome, decisions, inputs and
 * process behind a recurring meeting, plus the objects connected to it.
 * Read-only by default, with an explicit edit mode so viewing never mutates it.
 */

import { useState } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { CATEGORY_DISPLAY_COLORS, CATEGORY_ICONS } from '@/constants';
import { Category, type Card, type CardMetadata } from '@/types';

type BriefField =
  | 'purpose'
  | 'outcome'
  | 'decisions'
  | 'informationNeeded'
  | 'process';

const SECTIONS: Array<{
  key: BriefField;
  label: string;
  icon: string;
  placeholder: string;
}> = [
  {
    key: 'purpose',
    label: 'Purpose',
    icon: 'lightbulb',
    placeholder: 'Why does this ritual exist, and what should it achieve?',
  },
  {
    key: 'outcome',
    label: 'Outcome',
    icon: 'flag',
    placeholder: 'What should be true when it ends?',
  },
  {
    key: 'decisions',
    label: 'Decisions',
    icon: 'gavel',
    placeholder: 'Which decisions get made here, and by whom?',
  },
  {
    key: 'informationNeeded',
    label: 'Information needed',
    icon: 'feed',
    placeholder: 'What inputs do participants need to decide well?',
  },
  {
    key: 'process',
    label: 'Process',
    icon: 'format_list_numbered',
    placeholder: 'How does the ritual run, step by step?',
  },
];

const CONNECTION_GROUPS: Array<{ category: Category; label: string }> = [
  { category: Category.TEAMS_UNITS, label: 'Teams attending' },
  { category: Category.DELIVERY_BOARDS, label: 'Boards / work systems' },
  { category: Category.WORK_ITEMS, label: 'Work items discussed' },
  { category: Category.SOURCES_OF_DEMAND, label: 'Related demands' },
  { category: Category.SYSTEMS_PLATFORMS, label: 'Related systems' },
  { category: Category.RITUALS_MEETINGS, label: 'Related rituals' },
];

const textareaClass =
  'min-h-24 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

function SectionLabel({
  icon,
  label,
  htmlFor,
}: {
  icon: string;
  label: string;
  htmlFor?: string;
}) {
  const content = (
    <>
      <span className="material-icons text-sm text-slate-400">{icon}</span>
      {label}
    </>
  );
  const className =
    'mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';

  return htmlFor ? (
    <label htmlFor={htmlFor} className={className}>
      {content}
    </label>
  ) : (
    <h3 className={className}>{content}</h3>
  );
}

function ConnectedObjects({ cards }: { cards: Card[] }) {
  const groups = CONNECTION_GROUPS.map(({ category, label }) => ({
    category,
    label,
    cards: cards.filter((card) => card.category === category),
  })).filter((group) => group.cards.length > 0);

  return (
    <section className="border-t border-slate-200 px-5 py-4 dark:border-slate-700">
      <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Connected objects
      </h3>
      {groups.length === 0 ? (
        <p className="text-xs italic text-slate-400 dark:text-slate-500">
          No connected teams, boards, work items or demands yet.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map((group) => {
            const display = CATEGORY_DISPLAY_COLORS[group.category];
            return (
              <div key={group.category}>
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <span
                    className={`material-icons text-sm ${
                      display?.icon ?? 'text-slate-400'
                    }`}
                  >
                    {CATEGORY_ICONS[group.category]}
                  </span>
                  {group.label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.cards.map((card) => (
                    <span
                      key={card.id}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200"
                    >
                      {card.title}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function RitualCanvas({
  card,
  connectedCards = [],
  onClose,
}: {
  card: Card;
  connectedCards?: Card[];
  onClose?: () => void;
}) {
  const updateCard = useCardStore((state) => state.updateCard);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CardMetadata>(card.metadata ?? {});
  const [saved, setSaved] = useState(false);

  const startEditing = () => {
    setDraft(card.metadata ?? {});
    setSaved(false);
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraft(card.metadata ?? {});
    setEditing(false);
  };

  const save = () => {
    updateCard(card.id, { metadata: draft });
    setEditing(false);
    setSaved(true);
  };

  const frequency = card.metadata.frequency?.replace(/_/g, ' ');

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span className="material-icons text-sm text-primary">
              event_note
            </span>
            Ritual brief
            {frequency && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary dark:bg-primary/20">
                {frequency}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 truncate text-xl font-bold text-slate-900 dark:text-white">
            {card.title}
          </h2>
          {card.description && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {card.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {saved && !editing && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <span className="material-icons text-sm">check_circle</span>
              Saved
            </span>
          )}
          {!editing && (
            <button
              type="button"
              onClick={startEditing}
              className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90"
            >
              <span className="material-icons text-sm">edit</span>
              Edit
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <span className="material-icons text-sm">close</span>
              Close
            </button>
          )}
        </div>
      </header>

      {editing ? (
        <div className="grid grid-cols-1 gap-4 p-5">
          {SECTIONS.map((section) => (
            <div key={section.key}>
              <SectionLabel
                icon={section.icon}
                label={section.label}
                htmlFor={`ritual-${section.key}`}
              />
              <textarea
                id={`ritual-${section.key}`}
                aria-label={section.label}
                className={textareaClass}
                placeholder={section.placeholder}
                autoFocus={section.key === 'purpose'}
                value={draft[section.key] ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    [section.key]: e.target.value,
                  }))
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 p-5">
          {SECTIONS.map((section) => {
            const value = card.metadata[section.key]?.trim();
            return (
              <div key={section.key}>
                <SectionLabel icon={section.icon} label={section.label} />
                <p
                  className={`whitespace-pre-line text-sm leading-relaxed ${
                    value
                      ? 'text-slate-700 dark:text-slate-200'
                      : 'italic text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {value || 'Not captured yet'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <ConnectedObjects cards={connectedCards} />

      {editing && (
        <footer className="flex items-center justify-end gap-3 border-t border-slate-200 px-5 py-3 dark:border-slate-700">
          <button
            type="button"
            onClick={cancelEditing}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90"
          >
            <span className="material-icons text-sm">save</span>
            Save changes
          </button>
        </footer>
      )}
    </div>
  );
}

export default RitualCanvas;
