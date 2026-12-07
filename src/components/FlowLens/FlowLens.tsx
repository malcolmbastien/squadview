/**
 * Flow view — a guided trace from a source of demand through the teams,
 * rituals and boards that serve it.
 */

import { useMemo, useState } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import {
  CardType,
  Category,
  ConnectionDirection,
  ConnectionType,
  type Card,
  type Connection,
} from '@/types';
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS_SINGULAR,
  CATEGORY_DISPLAY_COLORS,
} from '@/constants';
import {
  relationshipLabel,
  suggestConnectionType,
} from '@/utils/relationshipSemantics';
import {
  ownedSystems,
  ownerTeams,
  usedSystems,
} from '@/utils/systemOwnership';

const CARD_TYPE_BY_CATEGORY: Record<Category, CardType> = {
  [Category.SOURCES_OF_DEMAND]: CardType.DEMAND,
  [Category.TEAMS_UNITS]: CardType.TEAM,
  [Category.RITUALS_MEETINGS]: CardType.RITUAL,
  [Category.WORK_ITEMS]: CardType.WORK_ITEM,
  [Category.DELIVERY_BOARDS]: CardType.WORK,
  [Category.SYSTEMS_PLATFORMS]: CardType.SYSTEM,
};

interface FlowLensProps {
  /** Controlled selection from the URL. */
  selectedCardId?: string;
  onSelectDemand?: (card: Card) => void;
  /** Select the card's group and open it in the Modeller. */
  onInspectCard?: (card: Card) => void;
  /** Switch to the Graph view with this node highlighted. */
  onShowInGraph?: (card: Card) => void;
  /** Open the card editor explicitly. */
  onEditCard?: (card: Card) => void;
}

interface Step {
  card: Card;
  via?: Connection;
  depth: number;
}

function StepCard({
  step,
  index,
  detail,
  onInspectCard,
  onShowInGraph,
  onEditCard,
}: {
  step: Step;
  index: number;
  detail?: string;
  onInspectCard?: (card: Card) => void;
  onShowInGraph?: (card: Card) => void;
  onEditCard?: (card: Card) => void;
}) {
  const config = CATEGORY_DISPLAY_COLORS[step.card.category];
  const typeLabel = step.via?.type
    ? relationshipLabel(step.via.type, true)
    : step.via
      ? 'linked to'
      : '';

  return (
    <div className="relative pl-8">
      {/* Connector and relationship label */}
      <div className="absolute left-3 top-0 h-full w-px bg-slate-200 dark:bg-slate-600" />
      <span className="absolute -top-2 left-0 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
        {index + 1}
      </span>

      <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-600 dark:bg-slate-800">
        <div className="flex items-center gap-2">
          <span className={`material-symbols-outlined text-lg ${config.icon}`}>
            {CATEGORY_ICONS[step.card.category]}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {CATEGORY_LABELS_SINGULAR[step.card.category]}
          </span>
          {typeLabel && (
            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-500 dark:bg-slate-700 dark:text-slate-300">
              {typeLabel}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
          {step.card.title}
        </p>
        {detail && (
          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
            {detail}
          </p>
        )}
        {step.via?.description && (
          <p className="mt-0.5 text-xs italic text-slate-500">{step.via.description}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => onInspectCard?.(step.card)}
            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-primary hover:text-primary dark:border-slate-600 dark:text-slate-300"
          >
            Inspect in Modeller
          </button>
          <button
            onClick={() => onShowInGraph?.(step.card)}
            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-primary hover:text-primary dark:border-slate-600 dark:text-slate-300"
          >
            Show in Graph
          </button>
          <button
            onClick={() => onEditCard?.(step.card)}
            className="rounded px-2 py-1 text-[11px] font-semibold text-slate-400 hover:text-primary"
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyFlowState({
  icon,
  title,
  description,
  card,
  tone = "slate",
  onShowInGraph,
}: {
  icon: string;
  title: string;
  description: string;
  card: Card;
  tone?: "slate" | "amber";
  onShowInGraph?: (card: Card) => void;
}) {
  const toneClass =
    tone === "amber"
      ? "border-amber-200 bg-amber-50/60 text-amber-700 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-300"
      : "border-slate-300 bg-slate-50/60 text-slate-600 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-300";

  return (
    <div className={`rounded-lg border border-dashed p-4 ${toneClass}`}>
      <div className="flex items-start gap-3">
        <span className="material-icons text-xl">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onShowInGraph && (
              <button
                onClick={() => onShowInGraph(card)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-primary hover:text-primary dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Show in Graph
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FlowLens({
  selectedCardId,
  onSelectDemand,
  onInspectCard,
  onShowInGraph,
  onEditCard,
}: FlowLensProps) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const addCard = useCardStore((state) => state.addCard);
  const addConnection = useCardStore((state) => state.addConnection);
  const groups = useGroupStore((state) => state.groups);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState<Category | null>(null);
  const [sourceCardId, setSourceCardId] = useState("");
  const [targetCardId, setTargetCardId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newGroupId, setNewGroupId] = useState("");
  const effectiveId = selectedCardId ?? chosenId;

  const demands = useMemo(
    () => Array.from(cards.values()).filter((c) => c.category === Category.SOURCES_OF_DEMAND),
    [cards]
  );
  // "Trace in Flow" can be invoked from any graph node: start from a demand
  // connected to it, or from the first demand if none is linked.
  const selected = useMemo(() => {
    const candidate = effectiveId ? cards.get(effectiveId) : undefined;
    if (candidate?.category === Category.SOURCES_OF_DEMAND) return candidate;
    if (candidate) {
      const link = Array.from(connections.values()).find((conn) => {
        const touches =
          conn.sourceCardId === candidate.id || conn.targetCardId === candidate.id;
        return (
          touches &&
          (cards.get(conn.sourceCardId)?.category === Category.SOURCES_OF_DEMAND ||
            cards.get(conn.targetCardId)?.category === Category.SOURCES_OF_DEMAND)
        );
      });
      if (link) {
        const source = cards.get(link.sourceCardId);
        const target = cards.get(link.targetCardId);
        const demand =
          source?.category === Category.SOURCES_OF_DEMAND ? source : target;
        if (demand) return demand;
      }
    }
    return demands[0];
  }, [cards, connections, demands, effectiveId]);

  const chooseDemand = (id: string) => {
    const card = cards.get(id);
    setAddingCategory(null);
    if (onSelectDemand && card) onSelectDemand(card);
    else setChosenId(id);
  };

  const walk = (startId: string): Step[] => {
    const result: Step[] = [];
    const visited = new Set<string>([startId]);
    let frontier = [startId];

    for (let depth = 1; depth <= 6 && frontier.length > 0; depth++) {
      const next: string[] = [];
      for (const id of frontier) {
        connections.forEach((conn) => {
          const undirected =
            conn.direction === ConnectionDirection.BIDIRECTIONAL ||
            conn.direction === ConnectionDirection.NEUTRAL;
          const matches = (from: string, to: string) =>
            from === id && !visited.has(to) && cards.has(to);
          const pairs: Array<[string, string]> = [
            [conn.sourceCardId, conn.targetCardId],
          ];
          if (undirected) pairs.push([conn.targetCardId, conn.sourceCardId]);

          for (const [from, to] of pairs) {
            if (matches(from, to)) {
              visited.add(to);
              next.push(to);
              const card = cards.get(to);
              if (card) result.push({ card, via: conn, depth });
            }
          }
        });
      }
      frontier = next;
    }
    return result;
  };

  const downstream = selected ? walk(selected.id) : [];

  const flowCards = Array.from(
    new Map(downstream.map((step) => [step.card.id, step.card])).values()
  );
  const flowStageDefinitions: Array<{
    category: Category;
    label: string;
    hint: string;
    optional?: boolean;
  }> = [
    {
      category: Category.TEAMS_UNITS,
      label: "Team",
      hint: "No team is connected. Link the demand to the team that owns the response.",
    },
    {
      category: Category.DELIVERY_BOARDS,
      label: "Board / work system",
      hint: "No board is connected. Add a delivery board or link one so the work has a system.",
    },
    {
      category: Category.WORK_ITEMS,
      label: "Work item",
      hint: "No work item type is connected. Add one to show what this demand produces.",
    },
    {
      category: Category.RITUALS_MEETINGS,
      label: "Ritual / meeting",
      hint: "No ritual is connected. Link the meeting where this demand is discussed and decided.",
    },
    {
      category: Category.SYSTEMS_PLATFORMS,
      label: "System / platform",
      hint: "No system is connected. Link or add a system the team owns or uses.",
      optional: true,
    },
  ];
  const flowStages = flowStageDefinitions.map((stage) => ({
    ...stage,
    cards: flowCards.filter((card) => card.category === stage.category),
  }));
  const presentStages = flowStages.filter((stage) => stage.cards.length > 0).length;

  const preferredSources: Partial<Record<Category, Category[]>> = {
    [Category.TEAMS_UNITS]: [Category.SOURCES_OF_DEMAND],
    [Category.DELIVERY_BOARDS]: [
      Category.TEAMS_UNITS,
      Category.SOURCES_OF_DEMAND,
    ],
    [Category.WORK_ITEMS]: [
      Category.DELIVERY_BOARDS,
      Category.TEAMS_UNITS,
      Category.SOURCES_OF_DEMAND,
    ],
    [Category.RITUALS_MEETINGS]: [
      Category.TEAMS_UNITS,
      Category.SOURCES_OF_DEMAND,
    ],
    [Category.SYSTEMS_PLATFORMS]: [
      Category.TEAMS_UNITS,
      Category.SOURCES_OF_DEMAND,
    ],
  };

  const sourceFor = (category: Category): Card | undefined => {
    const order = preferredSources[category] ?? [Category.SOURCES_OF_DEMAND];
    for (const sourceCategory of order) {
      if (sourceCategory === Category.SOURCES_OF_DEMAND) return selected;
      const match = flowCards.find((card) => card.category === sourceCategory);
      if (match) return match;
    }
    return selected;
  };

  const sourceOptions = (category: Category): Card[] => {
    const allowed = preferredSources[category] ?? [Category.SOURCES_OF_DEMAND];
    const options: Card[] = [];
    allowed.forEach((sourceCategory) => {
      if (sourceCategory === Category.SOURCES_OF_DEMAND) {
        if (selected) options.push(selected);
      } else {
        options.push(
          ...flowCards.filter((card) => card.category === sourceCategory)
        );
      }
    });
    return Array.from(new Map(options.map((card) => [card.id, card])).values());
  };

  const existingOptions = (category: Category) =>
    Array.from(cards.values())
      .filter(
        (card) =>
          card.category === category &&
          card.id !== selected?.id &&
          !flowCards.some((flowCard) => flowCard.id === card.id)
      )
      .sort((a, b) => a.title.localeCompare(b.title));

  const beginAdd = (category: Category) => {
    setAddingCategory(category);
    setSourceCardId(sourceOptions(category)[0]?.id ?? selected?.id ?? "");
    setTargetCardId("");
    setNewTitle("");
    setNewGroupId(selected?.groupId ?? "");
  };

  const connectCard = (card: Card, category: Category) => {
    const source = (sourceCardId ? cards.get(sourceCardId) : undefined) ??
      sourceFor(category);
    if (!source) return;
    const type =
      suggestConnectionType(source.category, card.category) ?? ConnectionType.INFORMS;
    addConnection(
      source.id,
      card.id,
      ConnectionDirection.SOURCE_TO_TARGET,
      type
    );
  };

  const connectExisting = () => {
    if (!addingCategory || !targetCardId) return;
    const target = cards.get(targetCardId);
    if (!target) return;
    connectCard(target, addingCategory);
    setAddingCategory(null);
    setSourceCardId("");
    setTargetCardId("");
  };

  const createAndConnect = () => {
    if (!addingCategory) return;
    const title = newTitle.trim();
    const groupId = newGroupId || selected?.groupId;
    if (!title || !groupId) return;
    const card = addCard({
      groupId,
      category: addingCategory,
      type: CARD_TYPE_BY_CATEGORY[addingCategory],
      title,
      metadata: {},
    });
    connectCard(card, addingCategory);
    setAddingCategory(null);
    setSourceCardId("");
    setNewTitle("");
  };

  const addingStage = flowStages.find(
    (stage) => stage.category === addingCategory
  );

  const unownedSystems = flowCards.filter(
    (card) =>
      card.category === Category.SYSTEMS_PLATFORMS &&
      ownerTeams(card.id, cards, connections.values()).length === 0
  );

  const stepDetail = (card: Card): string | undefined => {
    if (card.category === Category.SYSTEMS_PLATFORMS) {
      const owners = ownerTeams(card.id, cards, connections.values());
      return owners.length
        ? `Owner: ${owners.map((owner) => owner.title).join(', ')}`
        : 'No owner assigned';
    }
    if (card.category === Category.TEAMS_UNITS) {
      const owned = ownedSystems(card.id, cards, connections.values());
      const used = usedSystems(card.id, cards, connections.values());
      const unownedUsed = used.filter(
        (system) => ownerTeams(system.id, cards, connections.values()).length === 0
      );
      const boundaryCrossings = used
        .filter(
          (system) => !owned.some((ownedSystem) => ownedSystem.id === system.id)
        )
        .map((system) => {
          const owners = ownerTeams(system.id, cards, connections.values());
          return owners.length > 0
            ? `${system.title} (${owners.map((owner) => owner.title).join(', ')})`
            : `${system.title} (unowned)`;
        });
      const parts: string[] = [];
      if (owned.length) parts.push(`Owns: ${owned.map((s) => s.title).join(', ')}`);
      if (used.length) parts.push(`Uses: ${used.map((s) => s.title).join(', ')}`);
      if (boundaryCrossings.length) {
        parts.push(`Boundary crossing: ${boundaryCrossings.join(', ')}`);
      }
      if (unownedUsed.length) {
        parts.push(
          `Unowned dependency: ${unownedUsed.map((s) => s.title).join(', ')}`
        );
      }
      return parts.join(' · ') || undefined;
    }
    return undefined;
  };

  const renderSteps = (steps: Step[]) =>
    steps.map((step, index) => (
      <StepCard
        key={step.card.id}
        step={step}
        index={index}
        detail={stepDetail(step.card)}
        onInspectCard={onInspectCard}
        onShowInGraph={onShowInGraph}
        onEditCard={onEditCard}
      />
    ));

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-900">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          Flow
        </h1>
        <p className="text-sm text-slate-500">
          See how a demand turns into work. A source of demand is the start of the flow;
          pick one and follow the path to the teams, boards, work items and rituals that
          respond to it.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              CATEGORY_DISPLAY_COLORS[Category.SOURCES_OF_DEMAND].badgeBg
            } ${
              CATEGORY_DISPLAY_COLORS[Category.SOURCES_OF_DEMAND].icon
            }`}
          >
            <span className="material-icons text-lg">record_voice_over</span>
          </span>

          <div className="min-w-0 flex-1">
            <label
              htmlFor="flow-demand-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-400"
            >
              Source of demand to trace
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select
                id="flow-demand-select"
                aria-label="Source of demand"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:w-72"
                value={selected?.id ?? ""}
                onChange={(e) => chooseDemand(e.target.value)}
                disabled={demands.length === 0}
              >
                {demands.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.title}
                  </option>
                ))}
              </select>

              {selected && (
                <>
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    <span className="material-icons text-sm text-slate-400">
                      sell
                    </span>
                    {selected.metadata.demandType ?? "Source of demand"}
                  </span>
                  {selected.metadata.originGroupId &&
                    groups.get(selected.metadata.originGroupId) && (
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        <span className="material-icons text-sm text-slate-400">
                          account_tree
                        </span>
                        Origin: {groups.get(selected.metadata.originGroupId)?.name}
                      </span>
                    )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {!selected ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-600">
          No sources of demand yet. Add one in the Modeller, connect it to a team, then come back
          to trace the flow.
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Flow checklist
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  A complete flow usually moves from the demand to a team, then to a board or
                  work item, with a ritual where decisions happen.
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  presentStages === flowStages.length
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                }`}
              >
                {presentStages}/{flowStages.length} present
              </span>
            </div>

            <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
              {flowStages.map((stage) => {
                const present = stage.cards.length > 0;
                const optional = stage.optional === true;
                const display = CATEGORY_DISPLAY_COLORS[stage.category];
                return (
                  <li
                    key={stage.category}
                    className={`rounded-lg border p-3 ${
                      present
                        ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20"
                        : optional
                          ? "border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/40"
                          : "border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`material-symbols-outlined text-lg ${display?.icon ?? "text-slate-400"}`}
                      >
                        {CATEGORY_ICONS[stage.category]}
                      </span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {stage.label}
                      </span>
                      <span
                        className={`ml-auto text-[10px] font-bold uppercase tracking-wider ${
                          present
                            ? "text-emerald-600 dark:text-emerald-400"
                            : optional
                              ? "text-slate-400 dark:text-slate-500"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {present
                          ? `${stage.cards.length} connected`
                          : optional
                            ? "Optional"
                            : "Missing"}
                      </span>
                    </div>
                    {present ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {stage.cards.map((card) => (
                          <span
                            key={card.id}
                            className="rounded-md border border-emerald-200 bg-white/70 px-2 py-0.5 text-[10px] font-medium text-emerald-800 dark:border-emerald-800 dark:bg-slate-900/40 dark:text-emerald-300"
                          >
                            {card.title}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {stage.hint}
                      </p>
                    )}
                    <button
                      onClick={() => beginAdd(stage.category)}
                      className="mt-2 rounded border border-amber-300 bg-white/70 px-2 py-1 text-[10px] font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900/40 dark:text-amber-300 dark:hover:bg-amber-900/30"
                    >
                      {present
                        ? `Add another ${stage.label.toLowerCase()}`
                        : `Add ${stage.label.toLowerCase()}`}
                    </button>
                  </li>
                );
              })}
            </ul>

            {addingStage && addingCategory && (
              <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3 dark:border-primary/40 dark:bg-primary/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    Add {addingStage.label}
                  </p>
                  <button
                    onClick={() => setAddingCategory(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <label className="flex min-w-[180px] flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Connect from
                    <select
                      aria-label={`Connect ${addingStage.label} from`}
                      value={sourceCardId}
                      onChange={(e) => setSourceCardId(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-normal normal-case tracking-normal dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    >
                      {sourceOptions(addingCategory).map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Existing {addingStage.label}
                    <select
                      aria-label={`Existing ${addingStage.label}`}
                      value={targetCardId}
                      onChange={(e) => setTargetCardId(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-normal normal-case tracking-normal dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="">Choose an existing card…</option>
                      {existingOptions(addingCategory).map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    onClick={connectExisting}
                    disabled={!targetCardId}
                    className="h-9 rounded-lg bg-primary px-3 text-[11px] font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Connect
                  </button>
                </div>

                <div className="mt-3 border-t border-primary/20 pt-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Or create a new {addingStage.label.toLowerCase()}
                  </p>
                  <div className="mt-1 flex flex-wrap items-end gap-2">
                    <input
                      aria-label={`New ${addingStage.label} name`}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={`${addingStage.label} name`}
                      className="h-9 min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    />
                    <select
                      aria-label={`${addingStage.label} group`}
                      value={newGroupId}
                      onChange={(e) => setNewGroupId(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    >
                      {Array.from(groups.values())
                        .sort((a, b) => a.name.localeCompare(b.name))
                        .map((group) => (
                          <option key={group.id} value={group.id}>
                            {group.name}
                          </option>
                        ))}
                    </select>
                    <button
                      onClick={createAndConnect}
                      disabled={!newTitle.trim() || !newGroupId}
                      className="h-9 rounded-lg bg-primary px-3 text-[11px] font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Create &amp; connect
                    </button>
                  </div>
                </div>
              </div>
            )}

            {unownedSystems.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
                <p className="font-semibold">Systems without an owner</p>
                <p className="mt-1">
                  These systems are on this flow but have no OWNS connection. Assign
                  one accountable team.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {unownedSystems.map((system) => (
                    <button
                      key={system.id}
                      onClick={() => onEditCard?.(system)}
                      className="rounded border border-amber-300 bg-white/70 px-2 py-1 text-[11px] font-semibold hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900/40 dark:hover:bg-amber-900/30"
                    >
                      Edit {system.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Flow from this demand
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  A source of demand is the start of the model. Teams, rituals, boards and
                  work items reached from it appear in order.
                </p>
              </div>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                {downstream.length}
              </span>
            </div>
            {downstream.length === 0 ? (
              <EmptyFlowState
                icon="call_made"
                title="No downstream work yet"
                description="Use the checklist above to add the team that owns this response so the flow can continue."
                card={selected}
                tone="amber"
                onShowInGraph={onShowInGraph}
              />
            ) : (
              <div className="flex flex-col gap-5">{renderSteps(downstream)}</div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default FlowLens;
