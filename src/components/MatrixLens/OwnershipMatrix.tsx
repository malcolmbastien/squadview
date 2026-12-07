import { useMemo, useState } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { Category, SystemType, type Card } from '@/types';
import { CATEGORY_COLORS } from '@/constants';
import { consumerTeams, ownerTeams } from '@/utils/systemOwnership';

interface OwnershipMatrixProps {
  onEditCard?: (card: Card) => void;
}

export function OwnershipMatrix({ onEditCard }: OwnershipMatrixProps) {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const [systemType, setSystemType] = useState('');
  const [scope, setScope] = useState('');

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
  const teams = useMemo(
    () =>
      Array.from(cards.values())
        .filter((card) => card.category === Category.TEAMS_UNITS)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [cards]
  );

  const owners = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const consumers = new Map<string, Set<string>>();
    systems.forEach((system) => {
      map.set(
        system.id,
        new Set(ownerTeams(system.id, cards, connections.values()).map((t) => t.id))
      );
      consumers.set(
        system.id,
        new Set(consumerTeams(system.id, cards, connections.values()).map((t) => t.id))
      );
    });
    return { map, consumers };
  }, [cards, connections, systems]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="System type filter"
          value={systemType}
          onChange={(e) => setSystemType(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All system types</option>
          {Object.values(SystemType).map((type) => (
            <option key={type} value={type}>
              {type.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          aria-label="Ownership scope filter"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          <option value="">Internal and external</option>
          <option value="INTERNAL">Internal</option>
          <option value="EXTERNAL">External</option>
        </select>
        <p className="ml-auto text-[11px] text-slate-500">
          OWNER = accountable team · USES = consuming team
        </p>
      </div>

      {systems.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-600">
          No systems match these filters. Add a system in the Modeller or Graph.
        </p>
      ) : (
        <div className="overflow-auto">
          <table className="min-w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 p-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-900">
                  Team
                </th>
                {systems.map((system) => (
                  <th
                    key={system.id}
                    className="min-w-[140px] border-b border-slate-200 p-2 align-bottom text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    <button
                      onClick={() => onEditCard?.(system)}
                      className="text-left hover:text-primary"
                      style={{
                        borderLeft: `3px solid ${
                          CATEGORY_COLORS[system.category]?.primary ?? '#64748b'
                        }`,
                        paddingLeft: 6,
                      }}
                    >
                      {system.title}
                    </button>
                    <span className="mt-1 block text-[9px] font-normal text-slate-400">
                      {system.metadata.systemType ?? 'System'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teams.map((team) => (
                <tr key={team.id}>
                  <th className="sticky left-0 z-10 bg-white p-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <button
                      onClick={() => onEditCard?.(team)}
                      className="text-left hover:text-primary"
                    >
                      {team.title}
                    </button>
                  </th>
                  {systems.map((system) => {
                    const isOwner = owners.map.get(system.id)?.has(team.id);
                    const isConsumer = owners.consumers.get(system.id)?.has(team.id);
                    return (
                      <td
                        key={`${team.id}-${system.id}`}
                        className="border-b border-slate-100 p-2 text-center dark:border-slate-800"
                      >
                        {isOwner ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                            Owner
                          </span>
                        ) : isConsumer ? (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-teal-700 dark:bg-teal-900/30 dark:text-teal-400">
                            Uses
                          </span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default OwnershipMatrix;
