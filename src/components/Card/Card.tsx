import { useCardStore } from '@/stores/cardStore';
import { 
  TEAM_TYPE_LABELS,
  FREQUENCY_LABELS,
  DEMAND_TYPE_LABELS,
} from '@/constants';
import { 
  GovernanceTier, 
  CardType, 
  TeamType,
  Frequency,
  DemandType,
} from '@/types';
import type { Card } from '@/types';

interface CardComponentProps {
  card: Card;
  onEdit?: (card: Card) => void;
  showConnections?: boolean;
  compact?: boolean;
}

// Get tier color class from tierId
function getTierColorClass(tierId: string): string {
  const tierName = tierId.replace('tier-', '').toUpperCase() as GovernanceTier;
  const tierColorMap: Record<GovernanceTier, string> = {
    [GovernanceTier.STRATEGIC]: 'border-tier-strategic',
    [GovernanceTier.PORTFOLIO]: 'border-tier-portfolio',
    [GovernanceTier.TEAM]: 'border-tier-team',
  };
  return tierColorMap[tierName] || 'border-slate-400';
}

// Get tier bg color class for dots
function getTierBgClass(tierId: string): string {
  const tierName = tierId.replace('tier-', '').toUpperCase() as GovernanceTier;
  const tierBgMap: Record<GovernanceTier, string> = {
    [GovernanceTier.STRATEGIC]: 'bg-tier-strategic',
    [GovernanceTier.PORTFOLIO]: 'bg-tier-portfolio',
    [GovernanceTier.TEAM]: 'bg-tier-team',
  };
  return tierBgMap[tierName] || 'bg-slate-300';
}

// Get card type badge classes
function getCardTypeClasses(type: CardType): string {
  const typeClassMap: Record<CardType, string> = {
    [CardType.DEMAND]: 'card-tag-demand',
    [CardType.TEAM]: 'card-tag-team',
    [CardType.RITUAL]: 'card-tag-ritual',
    [CardType.WORK]: 'card-tag-work',
  };
  return typeClassMap[type] || 'bg-slate-100 text-slate-800';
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

// Type badge component
function TypeBadge({ type }: { type: CardType }) {
  const classes = getCardTypeClasses(type);
  
  return (
    <span className={`card-tag ${classes}`}>
      {type}
    </span>
  );
}

// Metadata tag component
function MetadataTag({ 
  label, 
  value, 
  colorClass = 'text-slate-600 dark:text-slate-400'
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
function TeamMetadata({ metadata }: { metadata: Card['metadata'] }) {
  const teamTypeLabel = getTeamTypeLabel(metadata.teamType);
  
  return (
    <div className="flex flex-col gap-1">
      {teamTypeLabel && (
        <MetadataTag label="Type" value={teamTypeLabel} colorClass="text-indigo-600 dark:text-indigo-400" />
      )}
      {metadata.members && metadata.members.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {metadata.members.slice(0, 3).map((member, idx) => (
            <MemberChip key={idx} name={member} />
          ))}
          {metadata.members.length > 3 && (
            <span className="text-xs text-slate-400 dark:text-slate-500">+{metadata.members.length - 3}</span>
          )}
        </div>
      )}
    </div>
  );
}

// Ritual-specific metadata
function RitualMetadata({ metadata }: { metadata: Card['metadata'] }) {
  const frequencyLabel = getFrequencyLabel(metadata.frequency);
  
  return (
    <div className="flex flex-col gap-1">
      {frequencyLabel && (
        <MetadataTag label="Frequency" value={frequencyLabel} colorClass="text-cyan-600 dark:text-cyan-400" />
      )}
      {metadata.attendees && metadata.attendees.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {metadata.attendees.slice(0, 3).map((attendee, idx) => (
            <MemberChip key={idx} name={attendee} />
          ))}
          {metadata.attendees.length > 3 && (
            <span className="text-xs text-slate-400 dark:text-slate-500">+{metadata.attendees.length - 3}</span>
          )}
        </div>
      )}
    </div>
  );
}

// Demand-specific metadata
function DemandMetadata({ metadata }: { metadata: Card['metadata'] }) {
  const demandTypeLabel = getDemandTypeLabel(metadata.demandType);
  
  return (
    <div className="flex flex-col gap-1">
      {demandTypeLabel && (
        <MetadataTag label="Source" value={demandTypeLabel} colorClass="text-amber-600 dark:text-amber-400" />
      )}
    </div>
  );
}

// Connection item component
function ConnectionItem({ 
  targetCard,
}: { 
  targetCard: Card | undefined;
}) {
  if (!targetCard) return null;
  
  const bgClass = getTierBgClass(targetCard.tierId);
  
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-1.5 h-1.5 rounded-full ${bgClass}`} />
      <span className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 tracking-tight">
        {targetCard.title}
      </span>
    </div>
  );
}

// Dependency paths section
function DependencyPaths({ cardId }: { cardId: string }) {
  const connections = useCardStore((state) => state.getConnections(cardId));
  const getCard = useCardStore((state) => state.getCard);
  
  if (connections.length === 0) return null;
  
  return (
    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
      <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
        Dependency Paths
      </div>
      <div className="flex flex-col gap-1.5">
        {connections.slice(0, 5).map((connection) => (
          <ConnectionItem
            key={connection.id}
            targetCard={getCard(connection.targetCardId)}
          />
        ))}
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
  showConnections = true,
  compact = false,
}: CardComponentProps) {
  const tierBorderClass = getTierColorClass(card.tierId);
  
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onEdit?.(card);
      }}
      className={`
        flex flex-col 
        ${compact ? 'p-3' : 'p-4'} 
        bg-white dark:bg-slate-800 
        rounded-lg 
        border border-slate-200 dark:border-slate-700 
        border-l-4 ${tierBorderClass}
        cursor-pointer
        transition-all duration-200 ease-in-out
        shadow-sm hover:shadow-md
        hover:translate-x-1
        dark-transition
      `}
    >
      {/* Header */}
      <div className={`flex items-start justify-between gap-2 ${compact ? 'mb-2' : 'mb-3'}`}>
        <h3 className={`
          font-bold uppercase tracking-wide text-slate-900 dark:text-white 
          leading-tight flex-1
          ${compact ? 'text-xs' : 'text-sm'}
        `}>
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
