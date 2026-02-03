import { useMemo } from "react";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { Category, type Card } from "@/types";

interface TeamDetailsPanelProps {
  groupId: string;
  onAddCard: (groupId: string, category: Category) => void;
  onEditCard: (card: Card) => void;
  onEditGroup?: (groupId: string) => void;
}

// Category section component - Sources of Demand style (list view)
function CategoryListSection({
  cards,
  onAddCard,
  onEditCard,
  icon,
  title,
  colorClass,
}: {
  cards: Card[];
  onAddCard: () => void;
  onEditCard: (card: Card) => void;
  icon: string;
  title: string;
  colorClass: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a212e] border border-slate-200 dark:border-slate-800 rounded shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/50 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`material-icons ${colorClass} text-lg`}>{icon}</span>
          <h2 className="text-xs font-extrabold uppercase tracking-tight">{title}</h2>
          <span className={`${colorClass.replace('text-', 'bg-').replace('500', '100')} ${colorClass.replace('500', '700')} text-[10px] px-1.5 rounded-full font-bold`}>
            {String(cards.length).padStart(2, '0')}
          </span>
        </div>
        <button 
          onClick={onAddCard}
          className="text-primary hover:bg-primary/10 p-1 rounded transition-colors"
        >
          <span className="material-icons text-sm">add</span>
        </button>
      </div>

      {/* List */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {cards.length === 0 ? (
          <div className="px-3 py-4 text-center text-slate-400 text-xs">
            No items - Click + to add
          </div>
        ) : (
          cards.map((card) => (
            <div 
              key={card.id}
              onClick={() => onEditCard(card)}
              className="flex items-center justify-between px-3 py-2 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className={`material-icons ${colorClass} text-sm`}>{icon}</span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{card.title}</p>
                  {card.description && (
                    <p className="text-[10px] text-slate-500 truncate max-w-[200px]">{card.description}</p>
                  )}
                </div>
              </div>
              <div className="flex gap-2 items-center">
                <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded">
                  ID: {card.id.slice(-6).toUpperCase()}
                </span>
                <span className="material-icons text-slate-400 text-sm">more_vert</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// Category section component - Work Types style (grid view)
function CategoryGridSection({
  cards,
  onAddCard,
  onEditCard,
  icon,
  title,
  colorClass,
}: {
  cards: Card[];
  onAddCard: () => void;
  onEditCard: (card: Card) => void;
  icon: string;
  title: string;
  colorClass: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a212e] border border-slate-200 dark:border-slate-800 rounded shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/50 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`material-icons ${colorClass} text-lg`}>{icon}</span>
          <h2 className="text-xs font-extrabold uppercase tracking-tight">{title}</h2>
          <span className={`${colorClass.replace('text-', 'bg-').replace('500', '100')} ${colorClass.replace('500', '700')} text-[10px] px-1.5 rounded-full font-bold`}>
            {String(cards.length).padStart(2, '0')}
          </span>
        </div>
        <button 
          onClick={onAddCard}
          className="text-primary hover:bg-primary/10 p-1 rounded transition-colors"
        >
          <span className="material-icons text-sm">add</span>
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800">
        {cards.length === 0 ? (
          <div className="col-span-2 px-3 py-4 text-center text-slate-400 text-xs">
            No items - Click + to add
          </div>
        ) : (
          cards.map((card, index) => (
            <div 
              key={card.id}
              onClick={() => onEditCard(card)}
              className={`px-3 py-2 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer ${index % 2 === 1 ? '' : ''}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`material-icons ${colorClass} text-sm`}>{icon}</span>
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{card.title}</p>
              </div>
              {card.description && (
                <p className="text-[10px] text-slate-500 truncate">{card.description}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// Boards section component
function BoardsSection({
  cards,
  onEditCard,
}: {
  cards: Card[];
  onEditCard: (card: Card) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#1a212e] border border-slate-200 dark:border-slate-800 rounded shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/50 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-icons text-indigo-500 text-lg">view_kanban</span>
          <h2 className="text-xs font-extrabold uppercase tracking-tight">Boards</h2>
        </div>
        <button className="text-primary hover:bg-primary/10 p-1 rounded transition-colors">
          <span className="material-icons text-sm">open_in_new</span>
        </button>
      </div>

      {/* Content */}
      <div className="p-3">
        {cards.length === 0 ? (
          <div className="text-center text-slate-400 text-xs py-2">
            No boards linked
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {cards.map((card) => (
              <div 
                key={card.id}
                onClick={() => onEditCard(card)}
                className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 p-2 rounded cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">{card.title}</span>
                <span className="text-[9px] text-green-600 font-bold">SYNC ON</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Teams section component
function TeamsSection({
  cards,
  onAddCard,
  onEditCard,
}: {
  cards: Card[];
  onAddCard: () => void;
  onEditCard: (card: Card) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#1a212e] border border-slate-200 dark:border-slate-800 rounded shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/50 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-icons text-emerald-500 text-lg">groups</span>
          <h2 className="text-xs font-extrabold uppercase tracking-tight">Teams</h2>
        </div>
        <button 
          onClick={onAddCard}
          className="text-primary hover:bg-primary/10 p-1 rounded transition-colors"
        >
          <span className="material-icons text-sm">add</span>
        </button>
      </div>

      {/* Content */}
      <div className="p-3">
        {cards.length === 0 ? (
          <div className="text-center text-slate-400 text-xs py-2">
            No teams defined
          </div>
        ) : (
          cards.map((card) => (
            <div 
              key={card.id}
              onClick={() => onEditCard(card)}
              className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 p-2 rounded transition-colors"
            >
              <div className="flex -space-x-1.5 overflow-hidden">
                <div className="inline-block size-6 rounded-full ring-2 ring-white dark:ring-slate-800 bg-emerald-100 flex items-center justify-center text-[8px] font-bold text-emerald-600">T1</div>
                <div className="inline-block size-6 rounded-full ring-2 ring-white dark:ring-slate-800 bg-blue-100 flex items-center justify-center text-[8px] font-bold text-blue-600">T2</div>
                <div className="inline-block size-6 rounded-full ring-2 ring-white dark:ring-slate-800 bg-slate-200 flex items-center justify-center text-[8px] font-bold text-slate-600">+{Math.max(1, card.metadata?.members?.length || 0)}</div>
              </div>
              <span className="text-[11px] font-bold text-slate-900 dark:text-white">{card.title}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// Meetings section component with table
function MeetingsSection({
  cards,
  onAddCard,
  onEditCard,
}: {
  cards: Card[];
  onAddCard: () => void;
  onEditCard: (card: Card) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#1a212e] border border-slate-200 dark:border-slate-800 rounded shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/50 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-icons text-rose-500 text-lg">event</span>
          <h2 className="text-xs font-extrabold uppercase tracking-tight">Meetings</h2>
          <span className="bg-rose-100 text-rose-700 text-[10px] px-1.5 rounded-full font-bold">
            {cards.length > 0 ? 'Active' : 'None'}
          </span>
        </div>
        <button 
          onClick={onAddCard}
          className="text-primary hover:bg-primary/10 p-1 rounded transition-colors"
        >
          <span className="material-icons text-sm">calendar_today</span>
        </button>
      </div>

      {/* Table */}
      <div className="p-0">
        {cards.length === 0 ? (
          <div className="px-3 py-4 text-center text-slate-400 text-xs">
            No meetings scheduled - Click calendar to add
          </div>
        ) : (
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2 font-bold text-slate-500">Meeting Name</th>
                <th className="px-3 py-2 font-bold text-slate-500">Cadence</th>
                <th className="px-3 py-2 font-bold text-slate-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {cards.map((card, index) => (
                <tr 
                  key={card.id}
                  onClick={() => onEditCard(card)}
                  className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">{card.title}</td>
                  <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                    {card.metadata?.frequency || 'Ad-hoc'}
                  </td>
                  <td className="px-3 py-2">
                    {index === 0 ? (
                      <><span className="size-2 rounded-full bg-green-500 inline-block mr-1"></span> Active</>
                    ) : (
                      <span className="text-slate-400">Scheduled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function TeamDetailsPanel({
  groupId,
  onAddCard,
  onEditCard,
  onEditGroup,
}: TeamDetailsPanelProps) {
  const cards = useCardStore((state) => state.cards);
  const groups = useGroupStore((state) => state.groups);

  const group = groups.get(groupId);

  const cardsByCategory = useMemo(() => {
    const byCategory: Record<Category, Card[]> = {
      [Category.SOURCES_OF_DEMAND]: [],
      [Category.TEAMS_UNITS]: [],
      [Category.RITUALS_MEETINGS]: [],
      [Category.WORK_ITEMS]: [],
      [Category.DELIVERY_BOARDS]: [],
    };

    cards.forEach((card) => {
      if (card.groupId === groupId) {
        byCategory[card.category].push(card);
      }
    });

    // Sort by title
    Object.keys(byCategory).forEach((key) => {
      byCategory[key as Category].sort((a, b) =>
        a.title.localeCompare(b.title)
      );
    });

    return byCategory;
  }, [cards, groupId]);

  const totalCards = useMemo(
    () => Object.values(cardsByCategory).flat().length,
    [cardsByCategory]
  );

  const breadcrumbPath = useMemo(() => {
    if (!group) return [];

    const path: { id: string; name: string }[] = [];
    let currentId: string | undefined = group.id;

    while (currentId) {
      const current = groups.get(currentId);
      if (!current) break;
      path.unshift({ id: current.id, name: current.name });
      currentId = current.parentId;
    }

    return path;
  }, [group, groups]);

  if (!group) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500">
        <div className="text-center">
          <span className="material-icons text-4xl mb-2">folder_off</span>
          <p>Group not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-background-dark">
      {/* Sticky header with team info */}
      <div className="sticky top-0 z-40 bg-white/80 dark:bg-background-dark/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-8 py-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-2">
          {breadcrumbPath.map((item, index) => (
            <span key={item.id} className="flex items-center gap-2">
              {index > 0 && (
                <span className="text-slate-300 dark:text-slate-600">/</span>
              )}
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  index === breadcrumbPath.length - 1
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 hover:text-primary cursor-pointer"
                }`}
              >
                {item.name}
              </span>
            </span>
          ))}
        </div>

        {/* Team header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0 shadow-lg"
              style={{ backgroundColor: group.color }}
            >
              <span className="material-icons text-2xl">
                {group.icon || "folder"}
              </span>
            </div>
            <div>
              <h1 className="text-[#111318] dark:text-white text-2xl font-black tracking-tight">
                {group.name}
              </h1>
              <p className="text-slate-500 text-xs line-clamp-1">
                {group.description || `${totalCards} items across 5 categories`}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            {onEditGroup && (
              <button
                onClick={() => onEditGroup(groupId)}
                className="flex items-center gap-2 rounded-lg h-9 px-3 bg-primary text-white text-xs font-bold hover:bg-blue-700 transition-colors"
              >
                <span className="material-icons text-sm">edit</span>
                <span>Edit Group</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable dense content */}
      <section className="flex-1 overflow-y-auto bg-slate-50 dark:bg-background-dark p-4 flex flex-col gap-4">
        {/* Sources of Demand - List Style */}
        <CategoryListSection
          cards={cardsByCategory[Category.SOURCES_OF_DEMAND]}
          onAddCard={() => onAddCard(groupId, Category.SOURCES_OF_DEMAND)}
          onEditCard={onEditCard}
          icon="campaign"
          title="Sources of Demand"
          colorClass="text-blue-500"
        />

        {/* Work Types - Grid Style */}
        <CategoryGridSection
          cards={cardsByCategory[Category.WORK_ITEMS]}
          onAddCard={() => onAddCard(groupId, Category.WORK_ITEMS)}
          onEditCard={onEditCard}
          icon="settings_suggest"
          title="Work Types"
          colorClass="text-green-500"
        />

        {/* Boards and Teams - Side by Side */}
        <div className="grid grid-cols-2 gap-4">
          <BoardsSection
            cards={cardsByCategory[Category.DELIVERY_BOARDS]}
            onEditCard={onEditCard}
          />
          <TeamsSection
            cards={cardsByCategory[Category.TEAMS_UNITS]}
            onAddCard={() => onAddCard(groupId, Category.TEAMS_UNITS)}
            onEditCard={onEditCard}
          />
        </div>

        {/* Meetings - Table Style */}
        <MeetingsSection
          cards={cardsByCategory[Category.RITUALS_MEETINGS]}
          onAddCard={() => onAddCard(groupId, Category.RITUALS_MEETINGS)}
          onEditCard={onEditCard}
        />
      </section>
    </div>
  );
}

export default TeamDetailsPanel;
