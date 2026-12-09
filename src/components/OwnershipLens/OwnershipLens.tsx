import { useCallback, useMemo, useState } from 'react';

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import {
  SystemType,
  type Card,
  type Group,
} from '@/types';
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS,
} from '@/constants';
import {
  buildOwnershipInsights,
  type SystemInsight,
} from '@/utils/ownershipInsights';
import {
  buildSystemRelationships,
  type RelatedCard,
} from '@/utils/systemRelationships';

import { Pill } from './ownershipUi';
import { severityClasses } from './ownershipStyles';

interface OwnershipLensProps {
  onEditCard?: (card: Card) => void;
  onShowInGraph?: (card: Card) => void;
  onOpenGroup?: (groupId: string) => void;
}

type OwnershipFilter = 'all' | 'owned' | 'unowned';

function groupOptions(groups: Group[]) {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const byParent = new Map<string | undefined, Group[]>();
  groups.forEach((group) => {
    const parent =
      group.parentId && byId.has(group.parentId) ? group.parentId : undefined;
    const list = byParent.get(parent) ?? [];
    list.push(group);
    byParent.set(parent, list);
  });
  const result: Array<{ id: string; name: string; depth: number }> = [];
  const visit = (parentId: string | undefined, depth: number) => {
    const list = (byParent.get(parentId) ?? []).sort(
      (a, b) => a.order - b.order || a.name.localeCompare(b.name)
    );
    list.forEach((group) => {
      result.push({ id: group.id, name: group.name, depth });
      visit(group.id, depth + 1);
    });
  };
  visit(undefined, 0);
  return result;
}

const SYSTEM_TYPE_ICONS: Record<SystemType, string> = {
  PLATFORM: 'dns',
  APPLICATION: 'apps',
  DATA_STORE: 'storage',
  EXTERNAL_SERVICE: 'cloud',
  TOOL: 'build',
};

function systemIcon(systemType: SystemType | undefined): string {
  return systemType ? SYSTEM_TYPE_ICONS[systemType] ?? 'dns' : 'dns';
}

function SystemRow({
  insight,
  selected,
  onSelect,
}: {
  insight: SystemInsight;
  selected: boolean;
  onSelect: () => void;
}) {
  const metadata = insight.system.metadata;
  const unowned = insight.owners.length === 0;
  return (
    <button
      onClick={onSelect}
      className={`w-full border-l-2 px-4 py-2.5 text-left transition-colors ${
        selected
          ? 'border-primary bg-sky-50 dark:bg-sky-950/30'
          : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-700/40'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300"
          title={metadata.systemType?.replace(/_/g, ' ') ?? 'System'}
        >
          <span className="material-icons text-base">
            {systemIcon(metadata.systemType)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
              {insight.system.title}
            </span>
            {unowned && (
              <Pill
                className={severityClasses('warning')}
                title="No accountable team"
              >
                Unowned
              </Pill>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            <span>
              {insight.owners.length > 0
                ? insight.owners.map((owner) => owner.title).join(', ')
                : 'No owner'}
            </span>
          </div>
        </span>
      </div>
    </button>
  );
}

function RelatedCardRow({
  related,
  onEditCard,
}: {
  related: RelatedCard;
  onEditCard?: (card: Card) => void;
}) {
  return (
    <button
      onClick={() => onEditCard?.(related.card)}
      className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:border-primary dark:border-slate-600 dark:bg-slate-900"
      title={`${related.card.title} — ${related.label}`}
    >
      <span className="material-icons text-base text-slate-500">
        {CATEGORY_ICONS[related.card.category] ?? 'link'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
          {related.card.title}
        </span>
        <span className="block text-[10px] text-slate-500">
          {CATEGORY_LABELS[related.card.category] ?? related.card.category} ·{" "}
          {related.label}
        </span>
      </span>
    </button>
  );
}

function TeamReferenceRow({
  team,
  groupPath,
  onEditCard,
}: {
  team: Card;
  groupPath?: string;
  onEditCard?: (card: Card) => void;
}) {
  return (
    <button
      onClick={() => onEditCard?.(team)}
      className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-primary dark:border-slate-600 dark:bg-slate-900"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
        <span className="material-icons text-base">groups</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
          {team.title}
        </span>
        <span className="block truncate text-[11px] text-slate-600 dark:text-slate-300">
          {groupPath ?? 'Team'}
        </span>
      </span>
    </button>
  );
}

function SystemReferenceRow({
  insight,
  onEditCard,
}: {
  insight: SystemInsight;
  onEditCard?: (card: Card) => void;
}) {
  const owner =
    insight.owners.length > 0
      ? insight.owners.map((team) => team.title).join(', ')
      : 'Unowned';
  return (
    <button
      onClick={() => onEditCard?.(insight.system)}
      className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-primary dark:border-slate-600 dark:bg-slate-900"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300">
        <span className="material-icons text-base">
          {systemIcon(insight.system.metadata.systemType)}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
          {insight.system.title}
        </span>
        <span className="block truncate text-[11px] text-slate-600 dark:text-slate-300">
          {insight.system.metadata.systemType?.replace(/_/g, ' ') ?? 'System'} ·{" "}
          {owner}
        </span>
      </span>
    </button>
  );
}

export function OwnershipLens({
  onEditCard,
  onShowInGraph,
  onOpenGroup,
}: OwnershipLensProps) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const groups = useGroupStore((state) => state.groups);

  const [search, setSearch] = useState('');
  const [groupId, setGroupId] = useState('');
  const [systemType, setSystemType] = useState('');
  const [ownership, setOwnership] = useState<OwnershipFilter>('all');
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);

  const groupList = useMemo(() => Array.from(groups.values()), [groups]);
  const model = useMemo(
    () => buildOwnershipInsights(cards, connections.values(), groupList),
    [cards, connections, groupList]
  );
  const options = useMemo(() => groupOptions(groupList), [groupList]);
  const parentById = useMemo(
    () => new Map(groupList.map((group) => [group.id, group.parentId])),
    [groupList]
  );
  const groupById = useMemo(
    () => new Map(groupList.map((group) => [group.id, group])),
    [groupList]
  );

  const groupTrail = (groupId: string | undefined) => {
    const trail: Group[] = [];
    let current = groupId;
    while (current) {
      const group = groupById.get(current);
      if (!group) break;
      trail.unshift(group);
      current = group.parentId;
    }
    return trail;
  };

  const inGroup = useCallback(
    (systemGroupId: string | undefined, filterGroupId: string) => {
      let current = systemGroupId;
      while (current) {
        if (current === filterGroupId) return true;
        current = parentById.get(current);
      }
      return false;
    },
    [parentById]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return model.systems
      .filter((insight) => {
        const metadata = insight.system.metadata;
        if (groupId && !inGroup(insight.system.groupId, groupId)) return false;
        if (systemType && metadata.systemType !== systemType) return false;
        if (ownership === 'owned' && insight.owners.length === 0) return false;
        if (ownership === 'unowned' && insight.owners.length > 0) return false;
        if (query) {
          const haystack = [
            insight.system.title,
            insight.groupPath,
            metadata.systemType,
            ...insight.owners.map((owner) => owner.title),
            ...insight.consumers.map((consumer) => consumer.title),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.groupPath.localeCompare(b.groupPath) ||
          a.system.title.localeCompare(b.system.title)
      );
  }, [
    groupId,
    inGroup,
    model.systems,
    ownership,
    search,
    systemType,
  ]);

  const grouped = useMemo(() => {
    const map = new Map<string, SystemInsight[]>();
    filtered.forEach((insight) => {
      const list = map.get(insight.groupPath) ?? [];
      list.push(insight);
      map.set(insight.groupPath, list);
    });
    return Array.from(map.entries())
      .map(([path, list]) => ({
        path,
        systems: [...list].sort((a, b) =>
          a.system.title.localeCompare(b.system.title)
        ),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [filtered]);

  const selected =
    filtered.find((insight) => insight.system.id === selectedSystemId) ??
    filtered[0];
  const relationships = selected
    ? buildSystemRelationships(selected.system.id, cards, connections.values())
    : undefined;

  const ownedCount = model.systems.filter(
    (insight) => insight.owners.length > 0
  ).length;
  const unownedCount = model.systems.length - ownedCount;

  return (
    <div className="flex h-full overflow-hidden bg-slate-50 dark:bg-slate-900">
      <aside className="flex w-[310px] shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="border-b border-slate-200 p-4 dark:border-slate-700">
          <h1 className="text-lg font-black text-slate-900 dark:text-white">
            System ownership
          </h1>

          <input
            aria-label="Search systems"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search systems..."
            className="mt-3 h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select
              aria-label="Org group filter"
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              className="h-8 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All groups</option>
              {options.map((group) => (
                <option key={group.id} value={group.id}>
                  {`${'— '.repeat(group.depth)}${group.name}`}
                </option>
              ))}
            </select>
            <select
              aria-label="System type filter"
              value={systemType}
              onChange={(event) => setSystemType(event.target.value)}
              className="h-8 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All types</option>
              {Object.values(SystemType).map((type) => (
                <option key={type} value={type}>
                  {type.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <select
              aria-label="Ownership filter"
              value={ownership}
              onChange={(event) =>
                setOwnership(event.target.value as OwnershipFilter)
              }
              className="h-8 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <option value="all">All systems</option>
              <option value="owned">Owned</option>
              <option value="unowned">Unowned</option>
            </select>
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            {model.systems.length} systems · {ownedCount} owned ·{" "}
            {unownedCount} unowned
          </p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">
              No systems match these filters.
            </p>
          ) : (
            grouped.map((group) => (
              <section key={group.path}>
                <h2 className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/90 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-300">
                  {group.path}
                </h2>
                {group.systems.map((insight) => (
                  <SystemRow
                    key={insight.system.id}
                    insight={insight}
                    selected={selected?.system.id === insight.system.id}
                    onSelect={() => setSelectedSystemId(insight.system.id)}
                  />
                ))}
              </section>
            ))
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-6">
        {!selected || !relationships ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-slate-500">
              Add a system to see who owns it and what it supports.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col gap-5">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300">
                    <span className="material-icons text-2xl">
                      {systemIcon(selected.system.metadata.systemType)}
                    </span>
                  </span>
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                    {selected.system.title}
                  </h2>
                </div>
                {selected.system.description && (
                  <p className="mt-1 max-w-2xl text-xs text-slate-500">
                    {selected.system.description}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  <Pill className="border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {selected.system.metadata.systemType?.replace(/_/g, ' ') ??
                      'System'}
                  </Pill>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {onEditCard && (
                  <button
                    onClick={() => onEditCard(selected.system)}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
                  >
                    Edit system
                  </button>
                )}
                {onShowInGraph && (
                  <button
                    onClick={() => onShowInGraph(selected.system)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Open in Graph
                  </button>
                )}
              </div>
            </header>

            {selected.owners.length === 0 && (
              <p className={`rounded-xl border px-3 py-2 text-xs ${severityClasses('warning')}`}>
                This system has no accountable owner. Assign one team so it is
                clear who is responsible.
              </p>
            )}
            {selected.owners.length > 1 && (
              <p className={`rounded-xl border px-3 py-2 text-xs ${severityClasses('error')}`}>
                This system has more than one owner. Choose one accountable team.
              </p>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Owner
                </h3>
                <div className="mt-3 flex flex-col gap-2">
                  {relationships.owners.length === 0 ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      No accountable team
                    </p>
                  ) : (
                    relationships.owners.map((owner) => {
                      const team = model.teams.find(
                        (item) => item.team.id === owner.id
                      );
                      return (
                        <button
                          key={owner.id}
                          onClick={() => onEditCard?.(owner)}
                          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left dark:border-emerald-800 dark:bg-emerald-950/20"
                        >
                          <span className="material-icons text-base text-emerald-600 dark:text-emerald-400">
                            groups
                          </span>
                          <span>
                            <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                              {owner.title}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {team?.groupPath ?? 'Team'}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Used by
                </h3>
                <div className="mt-3 flex flex-col gap-2">
                  {relationships.consumers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No teams use this system yet.
                    </p>
                  ) : (
                    relationships.consumers.map((consumer) => (
                      <TeamReferenceRow
                        key={consumer.id}
                        team={consumer}
                        groupPath={
                          model.teams.find(
                            (item) => item.team.id === consumer.id
                          )?.groupPath
                        }
                        onEditCard={onEditCard}
                      />
                    ))
                  )}
                </div>
              </section>
            </div>

            <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                What it supports
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {relationships.supports.length === 0 &&
                relationships.otherTeams.length === 0 &&
                relationships.otherConnections.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No boards, demands, or rituals are linked yet.
                  </p>
                ) : (
                  <>
                    {relationships.supports.map((related) => (
                      <RelatedCardRow
                        key={`${related.card.id}-${related.relation}`}
                        related={related}
                        onEditCard={onEditCard}
                      />
                    ))}
                    {relationships.otherTeams.map((related) => (
                      <RelatedCardRow
                        key={`${related.card.id}-${related.relation}`}
                        related={related}
                        onEditCard={onEditCard}
                      />
                    ))}
                    {relationships.otherConnections.map((related) => (
                      <RelatedCardRow
                        key={`${related.card.id}-${related.relation}`}
                        related={related}
                        onEditCard={onEditCard}
                      />
                    ))}
                  </>
                )}
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Depends on
                </h3>
                <div className="mt-2 flex flex-col gap-2">
                  {relationships.dependsOn.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No system dependencies.
                    </p>
                  ) : (
                    relationships.dependsOn.map((dependency) => {
                      const insight = model.systems.find(
                        (item) => item.system.id === dependency.id
                      );
                      if (!insight) return null;
                      return (
                        <SystemReferenceRow
                          key={dependency.id}
                          insight={insight}
                          onEditCard={onEditCard}
                        />
                      );
                    })
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Required by
                </h3>
                <div className="mt-2 flex flex-col gap-2">
                  {relationships.requiredBy.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No systems depend on this one.
                    </p>
                  ) : (
                    relationships.requiredBy.map((dependency) => {
                      const insight = model.systems.find(
                        (item) => item.system.id === dependency.id
                      );
                      if (!insight) return null;
                      return (
                        <SystemReferenceRow
                          key={dependency.id}
                          insight={insight}
                          onEditCard={onEditCard}
                        />
                      );
                    })
                  )}
                </div>
              </section>
            </div>

            <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Details
              </h3>
              <dl className="mt-2 grid grid-cols-[90px_1fr] gap-x-3 gap-y-1.5 text-xs">
                <dt className="text-slate-500">Org group</dt>
                <dd className="flex flex-wrap items-center gap-1 text-slate-700 dark:text-slate-200">
                  {groupTrail(selected.system.groupId).map((group, index) => (
                    <span key={group.id} className="inline-flex items-center gap-1">
                      {index > 0 && (
                        <span className="text-slate-400">/</span>
                      )}
                      {onOpenGroup ? (
                        <button
                          onClick={() => onOpenGroup(group.id)}
                          className="font-medium text-primary hover:underline"
                        >
                          {group.name}
                        </button>
                      ) : (
                        <span>{group.name}</span>
                      )}
                    </span>
                  ))}
                </dd>
              </dl>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default OwnershipLens;
