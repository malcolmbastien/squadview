import { useMemo } from "react";
import { useCardStore } from "@/stores/cardStore";
import {
  TEAM_TYPE_LABELS,
  FREQUENCY_LABELS,
  DEMAND_TYPE_LABELS,
} from "@/constants";
import { Category, CardType, TeamType, Frequency, DemandType, ConnectionDirection } from "@/types";
import type { Card, Connection } from "@/types";

// Get category color class for card border
function getCategoryColorClass(category: Category): string {
  const categoryColorMap: Record<Category, string> = {
    [Category.SOURCES_OF_DEMAND]: "border-l-category-demand",
    [Category.TEAMS_UNITS]: "border-l-category-team",
    [Category.RITUALS_MEETINGS]: "border-l-category-ritual",
    [Category.WORK_ITEMS]: "border-l-category-work-item",
    [Category.DELIVERY_BOARDS]: "border-l-category-board",
  };
  return categoryColorMap[category] || "border-l-slate-400";
}

// Get category bg color class for dots
function getCategoryBgClass(category: Category): string {
  const categoryBgMap: Record<Category, string> = {
    [Category.SOURCES_OF_DEMAND]: "bg-category-demand",
    [Category.TEAMS_UNITS]: "bg-category-team",
    [Category.RITUALS_MEETINGS]: "bg-category-ritual",
    [Category.WORK_ITEMS]: "bg-category-work-item",
    [Category.DELIVERY_BOARDS]: "bg-category-board",
  };
  return categoryBgMap[category] || "bg-slate-300";
}

interface CardComponentProps {
  card: Card;
  onEdit?: (card: Card) => void;
  onConnectStart?: (card: Card, event: React.MouseEvent) => void;
  showConnections?: boolean;
  compact?: boolean;
  isDragSource?: boolean;
  isDragTarget?: boolean;
}

// Get card type badge classes
function getCardTypeClasses(type: CardType): string {
  const typeClassMap: Record<CardType, string> = {
    [CardType.DEMAND]: "card-tag-demand",
    [CardType.TEAM]: "card-tag-team",
    [CardType.RITUAL]: "card-tag-ritual",
    [CardType.WORK_ITEM]: "card-tag-work-item",
    [CardType.WORK]: "card-tag-work",
  };
  return typeClassMap[type] || "bg-slate-100 text-slate-800";
}

// Get team type label
function getTeamTypeLabel(teamType: TeamType | undefined): string | null {
  if (!teamType) return null;
  return TEAM_TYPE_LABELS[teamType] || teamType;
}

// Get frequency label
function getFrequencyLabel(frequency: Frequency | undefined): string | null {
  if (!frequency) return null;
  return FREQUENCY_LABELS[frequency] || frequency;
}

// Get demand type label
function getDemandTypeLabel(demandType: DemandType | undefined): string | null {
  if (!demandType) return null;
  return DEMAND_TYPE_LABELS[demandType] || demandType;
}

// Get display label for card type
function getCardTypeLabel(type: CardType): string {
  const labelMap: Record<CardType, string> = {
    [CardType.DEMAND]: "DEMAND",
    [CardType.TEAM]: "TEAM",
    [CardType.RITUAL]: "RITUAL",
    [CardType.WORK_ITEM]: "WORK",
    [CardType.WORK]: "BOARD",
  };
  return labelMap[type] || type;
}

// Type badge component
function TypeBadge({ type }: { type: CardType }) {
  const classes = getCardTypeClasses(type);

  return (
    <span className={`card-tag ${classes}`}>{getCardTypeLabel(type)}</span>
  );
}

// Metadata tag component
function MetadataTag({
  label,
  value,
  colorClass = "text-slate-600 dark:text-slate-400",
}: {
  label: string;
  value: string;
  colorClass?: string;
}) {
  return (
    <div className="flex items-center gap-1 text-xs">
      <span className="text-slate-400 dark:text-slate-500">{label}:</span>
      <span className={`${colorClass} font-medium`}>{value}</span>
    </div>
  );
}

// Member/Attendee chip component
function MemberChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-50 dark:bg-slate-700 text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-600">
      {name}
    </span>
  );
}

// Team-specific metadata
function TeamMetadata({ metadata }: { metadata: Card["metadata"] }) {
  const teamTypeLabel = getTeamTypeLabel(metadata.teamType);

  return (
    <div className="flex flex-col gap-1">
      {teamTypeLabel && (
        <MetadataTag
          label="Type"
          value={teamTypeLabel}
          colorClass="text-indigo-600 dark:text-indigo-400"
        />
      )}
      {metadata.members && metadata.members.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {metadata.members.slice(0, 3).map((member, idx) => (
            <MemberChip key={idx} name={member} />
          ))}
          {metadata.members.length > 3 && (
            <span className="text-xs text-slate-400 dark:text-slate-500">
              +{metadata.members.length - 3}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Ritual-specific metadata
function RitualMetadata({ metadata }: { metadata: Card["metadata"] }) {
  const frequencyLabel = getFrequencyLabel(metadata.frequency);

  return (
    <div className="flex flex-col gap-1">
      {frequencyLabel && (
        <MetadataTag
          label="Frequency"
          value={frequencyLabel}
          colorClass="text-cyan-600 dark:text-cyan-400"
        />
      )}
      {metadata.attendees && metadata.attendees.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {metadata.attendees.slice(0, 3).map((attendee, idx) => (
            <MemberChip key={idx} name={attendee} />
          ))}
          {metadata.attendees.length > 3 && (
            <span className="text-xs text-slate-400 dark:text-slate-500">
              +{metadata.attendees.length - 3}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Demand-specific metadata
function DemandMetadata({ metadata }: { metadata: Card["metadata"] }) {
  const demandTypeLabel = getDemandTypeLabel(metadata.demandType);

  return (
    <div className="flex flex-col gap-1">
      {demandTypeLabel && (
        <MetadataTag
          label="Source"
          value={demandTypeLabel}
          colorClass="text-amber-600 dark:text-amber-400"
        />
      )}
    </div>
  );
}

// Connection item component
function ConnectionItem({ 
  targetCard,
  description,
  direction,
  isSourcePerspective,
}: { 
  targetCard: Card | undefined;
  description?: string;
  direction?: ConnectionDirection;
  isSourcePerspective?: boolean;
}) {
  if (!targetCard) return null;
  
  const bgClass = getCategoryBgClass(targetCard.category);

  const getDirectionIcon = () => {
    if (!direction) return null;
    switch (direction) {
      case "BIDIRECTIONAL": return "swap_horiz";
      case "SOURCE_TO_TARGET": return isSourcePerspective ? "east" : "west";
      case "TARGET_TO_SOURCE": return isSourcePerspective ? "west" : "east";
      case "NEUTRAL": return "remove";
      default: return null;
    }
  };

  const icon = getDirectionIcon();
  
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${bgClass}`} />
        <span className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300 tracking-tight">
          {targetCard.title}
        </span>
        {icon && (
          <span className="material-icons text-[10px] text-slate-400">{icon}</span>
        )}
      </div>
      {description && (
        <div className="pl-3 text-[9px] text-slate-400 dark:text-slate-500 italic leading-none">
          {description}
        </div>
      )}
    </div>
  );
}

// Dependency paths section
function DependencyPaths({ cardId }: { cardId: string }) {
  const connectionsMap = useCardStore((state) => state.connections);
  const getCard = useCardStore((state) => state.getCard);

  // Use useMemo to create stable array reference
  const connections = useMemo(() => {
    const result: Connection[] = [];
    connectionsMap.forEach((conn) => {
      if (conn.sourceCardId === cardId || conn.targetCardId === cardId) {
        result.push(conn);
      }
    });
    return result;
  }, [connectionsMap, cardId]);

  if (connections.length === 0) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
      <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
        Dependency Paths
      </div>
      <div className="flex flex-col gap-1.5">
        {connections.slice(0, 5).map((connection) => {
          const targetId = connection.sourceCardId === cardId 
            ? connection.targetCardId 
            : connection.sourceCardId;
          const isSource = connection.sourceCardId === cardId;
          const dir = connection.direction;
          
          // Only show description if it makes sense from this perspective
          // Actually, since there's only one description, we show it always.
          
          return (
            <ConnectionItem
              key={connection.id}
              targetCard={getCard(targetId)}
              description={connection.description}
              direction={dir}
              isSourcePerspective={isSource}
            />
          );
        })}
        {connections.length > 5 && (
          <div className="text-[9px] text-slate-400 dark:text-slate-500 italic px-3">
            +{connections.length - 5} more
          </div>
        )}
      </div>
    </div>
  );
}

// Type-specific metadata renderer
function TypeSpecificMetadata({ card }: { card: Card }) {
  switch (card.type) {
    case CardType.TEAM:
      return <TeamMetadata metadata={card.metadata} />;
    case CardType.RITUAL:
      return <RitualMetadata metadata={card.metadata} />;
    case CardType.DEMAND:
      return <DemandMetadata metadata={card.metadata} />;
    default:
      return null;
  }
}

// Main Card component
export function CardComponent({
  card,
  onEdit,
  onConnectStart,
  showConnections = true,
  compact = false,
  isDragSource = false,
  isDragTarget = false,
}: CardComponentProps) {
  const categoryBorderClass = getCategoryColorClass(card.category);

  const handleConnectStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onConnectStart?.(card, e);
  };

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onEdit?.(card);
      }}
      className={`
        flex flex-col
        ${compact ? "p-3" : "p-4"}
        ${isDragSource ? "ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20" : ""}
        ${isDragTarget ? "ring-2 ring-green-500 bg-green-50 dark:bg-green-900/20 scale-105" : ""}
        bg-white dark:bg-slate-800
        rounded-lg
        border border-slate-200 dark:border-slate-700
        border-l-4 ${categoryBorderClass}
        cursor-pointer
        transition-all duration-200 ease-in-out
        shadow-sm hover:shadow-md
        dark-transition
        relative
        group
      `}
    >
      {/* Connection Handle */}
      {onConnectStart && (
        <div
          onMouseDown={handleConnectStart}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-600
                     flex items-center justify-center cursor-crosshair opacity-0 group-hover:opacity-100
                     hover:bg-blue-500 hover:text-white dark:hover:bg-blue-500 transition-all z-10"
          title="Drag to connect"
        >
          <span className="material-icons text-xs">call_made</span>
        </div>
      )}

      {/* Header */}
      <div
        className={`flex items-start justify-between gap-2 ${compact ? "mb-2" : "mb-3"}`}
      >
        <h3
          className={`
          font-bold uppercase tracking-wide text-slate-900 dark:text-white
          leading-tight flex-1
          ${compact ? "text-xs" : "text-sm"}
        `}
        >
          {card.title}
        </h3>
        <TypeBadge type={card.type} />
      </div>

      {/* Description */}
      {card.description && (
        <div className="border-l-2 border-slate-100 dark:border-slate-700 pl-2 mb-3">
          <p className="text-[10px] italic text-slate-500 dark:text-slate-400 leading-tight">
            {card.description}
          </p>
        </div>
      )}

      {/* Type-specific metadata */}
      <TypeSpecificMetadata card={card} />

      {/* Dependency paths */}
      {showConnections && <DependencyPaths cardId={card.id} />}
    </div>
  );
}

export default CardComponent;
