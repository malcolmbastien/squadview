/** Compact key for the Graph view. */
export function GraphLegend() {
  const relationships = [
    { label: 'MANAGES', color: 'border-amber-500' },
    { label: 'HOSTS', color: 'border-violet-500' },
    { label: 'INFORMS', color: 'border-sky-500' },
    { label: 'DEPENDS_ON', color: 'border-rose-500' },
    { label: 'OWNS', color: 'border-emerald-600' },
    { label: 'USES', color: 'border-teal-600' },
  ] as const;

  const nodeTypes = [
    { label: 'DEMAND', icon: 'record_voice_over' },
    { label: 'TEAM', icon: 'group' },
    { label: 'RITUAL', icon: 'calendar_today' },
    { label: 'WORK_ITEM', icon: 'layers' },
    { label: 'WORK', icon: 'view_kanban' },
    { label: 'SYSTEM', icon: 'dns' },
  ] as const;

  return (
    <div className="w-fit rounded-lg border border-slate-200 bg-white/90 p-3 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/90">
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-5">
        <section aria-label="Relationship legend">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Relationships
          </h3>
          <ul className="flex flex-col gap-1.5">
            {relationships.map((relationship) => (
              <li
                key={relationship.label}
                className="flex items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200"
              >
                <span className="flex w-12 shrink-0 items-center">
                  <span
                    className={`h-0 w-6 border-t-2 border-solid ${relationship.color}`}
                    aria-hidden="true"
                  />
                </span>
                <span>{relationship.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <span
          className="hidden w-px self-stretch bg-slate-200 dark:bg-slate-700 sm:block"
          aria-hidden="true"
        />

        <section aria-label="Node type legend">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Node types
          </h3>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-1">
            {nodeTypes.map((nodeType) => (
              <li
                key={nodeType.label}
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
              >
                <span
                  className="material-icons text-base text-slate-500 dark:text-slate-400"
                  aria-hidden="true"
                >
                  {nodeType.icon}
                </span>
                <span>{nodeType.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default GraphLegend;
