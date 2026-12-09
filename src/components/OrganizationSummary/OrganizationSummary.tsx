import { useGroupStore } from "@/stores/groupStore";
import { useCardStore } from "@/stores/cardStore";
import { useMemo } from "react";

interface OrganizationSummaryProps {
  onSelectGroup: (groupId: string) => void;
}

export function OrganizationSummary({
  onSelectGroup,
}: OrganizationSummaryProps) {
  const groupsMap = useGroupStore((state) => state.groups);
  const cardsMap = useCardStore((state) => state.cards);

  const groups = useMemo(() => Array.from(groupsMap.values()), [groupsMap]);
  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);

  const groupStats = useMemo(() => {
    const stats: Record<string, { cardCount: number; childCount: number }> = {};

    groups.forEach((group) => {
      const groupCards = cards.filter((c) => c.groupId === group.id);
      const childGroups = groups.filter((g) => g.parentId === group.id);
      stats[group.id] = {
        cardCount: groupCards.length,
        childCount: childGroups.length,
      };
    });

    return stats;
  }, [groups, cards]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-background-dark p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
            Organization Summary
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            Overview of all departments and teams across the organization.
          </p>
        </header>
        <section>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
            All Groups
          </h2>
          <div className="bg-white dark:bg-[#1a212e] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-6 py-3 text-[11px] font-bold uppercase text-slate-500">
                    Name
                  </th>
                  <th className="px-6 py-3 text-[11px] font-bold uppercase text-slate-500">
                    Parent
                  </th>
                  <th className="px-6 py-3 text-[11px] font-bold uppercase text-slate-500 text-center">
                    Objects
                  </th>
                  <th className="px-6 py-3 text-[11px] font-bold uppercase text-slate-500 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {groups
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((group) => {
                    const parent = groups.find((g) => g.id === group.parentId);
                    return (
                      <tr
                        key={group.id}
                        onClick={() => onSelectGroup(group.id)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded flex items-center justify-center text-white text-xs shadow-sm flex-shrink-0"
                              style={{ backgroundColor: group.color }}
                            >
                              <span className="material-icons text-base">
                                {group.icon || "folder"}
                              </span>
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900 dark:text-white group-hover:text-primary">
                                {group.name}
                              </span>
                              {group.description && (
                                <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {group.description}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {parent ? (
                            <div className="flex items-center gap-2 text-slate-500 text-xs">
                              <span className="material-icons text-xs">
                                subdirectory_arrow_right
                              </span>
                              {parent.name}
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600 text-xs">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-bold text-slate-600 dark:text-slate-400">
                            {groupStats[group.id]?.cardCount || 0}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="material-icons text-slate-300 group-hover:text-primary transition-colors">
                            chevron_right
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
