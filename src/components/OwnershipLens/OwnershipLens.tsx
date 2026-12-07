import { useMemo, useState } from 'react';

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import {
  Category,
  ConnectionType,
  SystemOwnership,
  SystemType,
  type Card,
} from '@/types';
import { CATEGORY_COLORS } from '@/constants';

const NODE_WIDTH = 168;
const NODE_HEIGHT = 34;
const ROW_HEIGHT = 54;
const PADDING = 24;
const GAP = 220;
const WIDTH = NODE_WIDTH * 2 + GAP + PADDING * 2;

interface OwnershipLensProps {
  onEditCard?: (card: Card) => void;
}

interface SystemSummary {
  system: Card;
  owners: Card[];
  consumers: Card[];
  fanIn: number;
  fanOut: number;
}

export function OwnershipLens({ onEditCard }: OwnershipLensProps) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const groups = useGroupStore((state) => state.groups);
  const [systemType, setSystemType] = useState('');
  const [scope, setScope] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    groups.forEach((group) => map.set(group.id, group.name));
    return map;
  }, [groups]);

  const teams = useMemo(
    () =>
      Array.from(cards.values())
        .filter((card) => card.category === Category.TEAMS_UNITS)
        .sort((a, b) => {
          const groupA = groupNameById.get(a.groupId) ?? '';
          const groupB = groupNameById.get(b.groupId) ?? '';
          return groupA.localeCompare(groupB) || a.title.localeCompare(b.title);
        }),
    [cards, groupNameById]
  );

  const systems = useMemo(
    () =>
      Array.from(cards.values())
        .filter((card) => card.category === Category.SYSTEMS_PLATFORMS)
        .filter(
          (card) =>
            (!systemType || card.metadata.systemType === systemType) &&
            (!scope || card.metadata.ownershipScope === scope)
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
    [cards, scope, systemType]
  );

  const summaries = useMemo<SystemSummary[]>(() => {
    const connectionList = connections.values();
    const allDependencies = Array.from(connectionList).filter(
      (connection) => connection.type === ConnectionType.DEPENDS_ON
    );

    return systems.map((system) => {
      const owners: Card[] = [];
      const consumers: Card[] = [];
      for (const connection of connections.values()) {
        if (
          connection.type !== ConnectionType.OWNS &&
          connection.type !== ConnectionType.USES
        ) {
          continue;
        }
        const otherId =
          connection.sourceCardId === system.id
            ? connection.targetCardId
            : connection.targetCardId === system.id
              ? connection.sourceCardId
              : undefined;
        if (!otherId) continue;
        const other = cards.get(otherId);
        if (other?.category !== Category.TEAMS_UNITS) continue;
        if (connection.type === ConnectionType.OWNS) owners.push(other);
        else consumers.push(other);
      }

      const fanIn = allDependencies.filter(
        (connection) => connection.targetCardId === system.id
      ).length;
      const fanOut = allDependencies.filter(
        (connection) => connection.sourceCardId === system.id
      ).length;

      return { system, owners, consumers, fanIn, fanOut };
    });
  }, [cards, connections, systems]);

  const dependencies = useMemo(() => {
    const systemIds = new Set(systems.map((system) => system.id));
    return Array.from(connections.values())
      .filter(
        (connection) =>
          connection.type === ConnectionType.DEPENDS_ON &&
          systemIds.has(connection.sourceCardId) &&
          systemIds.has(connection.targetCardId)
      )
      .map((connection) => ({
        id: connection.id,
        source: cards.get(connection.sourceCardId),
        target: cards.get(connection.targetCardId),
      }))
      .filter(
        (dependency): dependency is { id: string; source: Card; target: Card } =>
          !!dependency.source && !!dependency.target
      )
      .sort((a, b) => a.source.title.localeCompare(b.source.title));
  }, [cards, connections, systems]);

  const ownershipEdges = useMemo(() => {
    const edges: Array<{
      id: string;
      from: string;
      to: string;
      type: ConnectionType;
    }> = [];
    const systemIds = new Set(systems.map((system) => system.id));
    for (const connection of connections.values()) {
      if (
        connection.type !== ConnectionType.OWNS &&
        connection.type !== ConnectionType.USES
      ) {
        continue;
      }
      const sourceIsSystem = systemIds.has(connection.sourceCardId);
      const targetIsSystem = systemIds.has(connection.targetCardId);
      if (sourceIsSystem === targetIsSystem) continue;
      edges.push({
        id: connection.id,
        from: sourceIsSystem
          ? connection.targetCardId
          : connection.sourceCardId,
        to: sourceIsSystem ? connection.sourceCardId : connection.targetCardId,
        type: connection.type,
      });
    }
    return edges;
  }, [connections, systems]);

  const rows = Math.max(teams.length, systems.length);
  const height = PADDING * 2 + Math.max(rows, 1) * ROW_HEIGHT;
  const systemTop = PADDING + Math.max(0, (teams.length - systems.length) * ROW_HEIGHT) / 2;

  const position = (
    index: number,
    x: number,
    top: number
  ): { x: number; y: number } => ({
    x,
    y: top + index * ROW_HEIGHT + (ROW_HEIGHT - NODE_HEIGHT) / 2,
  });

  const teamPositions = new Map(
    teams.map((team, index) => [
      team.id,
      position(index, PADDING, PADDING),
    ])
  );
  const systemPositions = new Map(
    systems.map((system, index) => [
      system.id,
      position(index, WIDTH - PADDING - NODE_WIDTH, systemTop),
    ])
  );

  const isDimmed = (id: string) => selectedId !== null && selectedId !== id;
  const edgeTouchesSelection = (from: string, to: string) =>
    !selectedId || selectedId === from || selectedId === to;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-700 dark:bg-slate-800">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white">
            Ownership
          </h1>
          <p className="text-xs text-slate-500">
            Teams on the left, systems on the right. Solid lines are ownership,
            dashed lines are usage.
          </p>
        </div>
        <select
          aria-label="System type filter"
          value={systemType}
          onChange={(event) => setSystemType(event.target.value)}
          className="ml-auto h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All system types</option>
          {Object.values(SystemType).map((value) => (
            <option key={value} value={value}>
              {value.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          aria-label="Ownership scope filter"
          value={scope}
          onChange={(event) => setScope(event.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          <option value="">Internal and external</option>
          {Object.values(SystemOwnership).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-1 gap-4 overflow-auto p-4">
        <section
          aria-label="Team and system ownership map"
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
        >
          {teams.length === 0 || systems.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Add at least one team and one system to see the ownership map.
            </p>
          ) : (
            <svg
              role="img"
              aria-label="Bipartite ownership map"
              viewBox={`0 0 ${WIDTH} ${height}`}
              className="h-auto w-full"
            >
              <text
                x={PADDING}
                y={PADDING - 8}
                className="fill-slate-500 text-[11px] font-bold uppercase tracking-wider"
              >
                Teams
              </text>
              <text
                x={WIDTH - PADDING}
                y={PADDING - 8}
                textAnchor="end"
                className="fill-slate-500 text-[11px] font-bold uppercase tracking-wider"
              >
                Systems
              </text>

              {ownershipEdges.map((edge) => {
                const from = teamPositions.get(edge.from);
                const to = systemPositions.get(edge.to);
                if (!from || !to) return null;
                const ownership = edge.type === ConnectionType.OWNS;
                return (
                  <line
                    key={edge.id}
                    x1={from.x + NODE_WIDTH}
                    y1={from.y + NODE_HEIGHT / 2}
                    x2={to.x}
                    y2={to.y + NODE_HEIGHT / 2}
                    stroke={ownership ? '#059669' : '#0d9488'}
                    strokeWidth={ownership ? 2.5 : 1.5}
                    strokeDasharray={ownership ? undefined : '5 4'}
                    opacity={edgeTouchesSelection(edge.from, edge.to) ? 0.9 : 0.15}
                  />
                );
              })}

              {teams.map((team) => {
                const point = teamPositions.get(team.id)!;
                return (
                  <g
                    key={team.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Team ${team.title}`}
                    onClick={() => setSelectedId(team.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        setSelectedId(team.id);
                      }
                    }}
                    opacity={isDimmed(team.id) ? 0.4 : 1}
                    className="cursor-pointer"
                  >
                    <rect
                      x={point.x}
                      y={point.y}
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={8}
                      stroke={selectedId === team.id ? '#3b82f6' : '#cbd5e1'}
                      strokeWidth={selectedId === team.id ? 2.5 : 1}
                      className="fill-white dark:fill-slate-900"
                    />
                    <rect
                      x={point.x}
                      y={point.y}
                      width={4}
                      height={NODE_HEIGHT}
                      rx={2}
                      fill={CATEGORY_COLORS[Category.TEAMS_UNITS].primary}
                    />
                    <text
                      x={point.x + 12}
                      y={point.y + 14}
                      className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
                    >
                      {team.title}
                    </text>
                    <text
                      x={point.x + 12}
                      y={point.y + 27}
                      className="fill-slate-400 text-[9px]"
                    >
                      {groupNameById.get(team.groupId) ?? 'No group'}
                    </text>
                  </g>
                );
              })}

              {summaries.map((summary) => {
                const point = systemPositions.get(summary.system.id)!;
                const system = summary.system;
                return (
                  <g
                    key={system.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`System ${system.title}`}
                    onClick={() => setSelectedId(system.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        setSelectedId(system.id);
                      }
                    }}
                    opacity={isDimmed(system.id) ? 0.4 : 1}
                    className="cursor-pointer"
                  >
                    <rect
                      x={point.x}
                      y={point.y}
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={8}
                      stroke={
                        selectedId === system.id
                          ? '#3b82f6'
                          : summary.owners.length === 0
                            ? '#f59e0b'
                            : '#cbd5e1'
                      }
                      strokeWidth={selectedId === system.id ? 2.5 : 1}
                      className="fill-white dark:fill-slate-900"
                    />
                    <rect
                      x={point.x + NODE_WIDTH - 4}
                      y={point.y}
                      width={4}
                      height={NODE_HEIGHT}
                      rx={2}
                      fill={CATEGORY_COLORS[Category.SYSTEMS_PLATFORMS].primary}
                    />
                    <text
                      x={point.x + 10}
                      y={point.y + 14}
                      className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
                    >
                      {system.title}
                    </text>
                    <text
                      x={point.x + 10}
                      y={point.y + 27}
                      className="fill-slate-400 text-[9px]"
                    >
                      {summary.owners.length > 0
                        ? `Owner: ${summary.owners.map((owner) => owner.title).join(', ')}`
                        : 'Unowned'}
                      {' · '}
                      in {summary.fanIn} · out {summary.fanOut}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-6 bg-emerald-600" />
              OWNS
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-6 border-t-2 border-dashed border-teal-600" />
              USES
            </span>
            <span className="ml-auto">
              Solid green = accountability · dashed teal = consumption
            </span>
          </div>
        </section>

        <aside
          aria-label="System dependencies"
          className="w-80 shrink-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            System dependencies
          </h2>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            DEPENDS_ON links between systems. Fan-in counts systems that depend
            on a system; fan-out counts systems it depends on.
          </p>

          {dependencies.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-600">
              No system-to-system dependencies yet. Link two systems with
              DEPENDS_ON in the editor.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {dependencies.map((dependency) => (
                <li
                  key={dependency.id}
                  className="rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {dependency.source.title}
                  </span>
                  <span className="mx-1 text-slate-400">→</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {dependency.target.title}
                  </span>
                  <span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">
                    {dependency.source.title} fan-out{' '}
                    {summaries.find((summary) => summary.system.id === dependency.source.id)?.fanOut ?? 0}
                    {' · '}
                    {dependency.target.title} fan-in{' '}
                    {summaries.find((summary) => summary.system.id === dependency.target.id)?.fanIn ?? 0}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Ownership gaps
          </h3>
          <ul className="mt-2 flex flex-col gap-1 text-xs">
            {summaries.filter((summary) => summary.owners.length === 0).length ===
            0 ? (
              <li className="text-slate-500">Every system has an owner.</li>
            ) : (
              summaries
                .filter((summary) => summary.owners.length === 0)
                .map((summary) => (
                  <li
                    key={summary.system.id}
                    className="flex items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50/60 px-2 py-1 text-amber-700 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-300"
                  >
                    <span className="truncate">{summary.system.title}</span>
                    <button
                      onClick={() => onEditCard?.(summary.system)}
                      className="shrink-0 text-[10px] font-bold uppercase tracking-wider"
                    >
                      Edit
                    </button>
                  </li>
                ))
            )}
          </ul>
        </aside>
      </div>
    </div>
  );
}

export default OwnershipLens;
