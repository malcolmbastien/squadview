import { Category, ConnectionType, type Card, type Connection } from '@/types';
import { relationshipLabel } from '@/utils/relationshipSemantics';
import { consumerTeams, ownerTeams } from '@/utils/systemOwnership';

export interface RelatedCard {
  card: Card;
  relation?: ConnectionType;
  label: string;
}

export interface SystemRelationshipProfile {
  owners: Card[];
  consumers: Card[];
  supports: RelatedCard[];
  otherTeams: RelatedCard[];
  dependsOn: Card[];
  requiredBy: Card[];
  otherConnections: RelatedCard[];
}

function otherId(connection: Connection, cardId: string): string | undefined {
  if (connection.sourceCardId === cardId) return connection.targetCardId;
  if (connection.targetCardId === cardId) return connection.sourceCardId;
  return undefined;
}

/**
 * Everything connected to a system, split into the groups the ownership view
 * shows: accountable owner, consuming teams, supported work, dependencies and
 * any remaining connections.
 */
export function buildSystemRelationships(
  systemId: string,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): SystemRelationshipProfile {
  const connectionList = Array.from(connections);
  const owners = ownerTeams(systemId, cards, connectionList);
  const consumers = consumerTeams(systemId, cards, connectionList);
  const ownerIds = new Set(owners.map((owner) => owner.id));
  const consumerIds = new Set(consumers.map((consumer) => consumer.id));

  const supports: RelatedCard[] = [];
  const otherTeams: RelatedCard[] = [];
  const dependsOn: Card[] = [];
  const requiredBy: Card[] = [];
  const otherConnections: RelatedCard[] = [];

  connectionList.forEach((connection) => {
    const id = otherId(connection, systemId);
    if (!id) return;
    const other = cards.get(id);
    if (!other) return;

    const otherIsSource = connection.sourceCardId === other.id;
    const label = connection.type
      ? relationshipLabel(connection.type, otherIsSource)
      : 'connected to';

    if (other.category === Category.SYSTEMS_PLATFORMS) {
      if (connection.type === ConnectionType.DEPENDS_ON) {
        if (otherIsSource) requiredBy.push(other);
        else dependsOn.push(other);
      } else {
        otherConnections.push({ card: other, relation: connection.type, label });
      }
      return;
    }

    if (other.category === Category.TEAMS_UNITS) {
      if (
        (connection.type === ConnectionType.OWNS && ownerIds.has(other.id)) ||
        (connection.type === ConnectionType.USES && consumerIds.has(other.id))
      ) {
        return;
      }
      otherTeams.push({ card: other, relation: connection.type, label });
      return;
    }

    // Boards, demands, rituals, work item types: this is the work the system
    // supports or participates in.
    supports.push({ card: other, relation: connection.type, label });
  });

  const byCategoryAndTitle = (a: RelatedCard, b: RelatedCard) =>
    a.card.category.localeCompare(b.card.category) ||
    a.card.title.localeCompare(b.card.title);

  return {
    owners,
    consumers,
    supports: supports.sort(byCategoryAndTitle),
    otherTeams: otherTeams.sort(byCategoryAndTitle),
    dependsOn: dependsOn.sort((a, b) => a.title.localeCompare(b.title)),
    requiredBy: requiredBy.sort((a, b) => a.title.localeCompare(b.title)),
    otherConnections: otherConnections.sort(byCategoryAndTitle),
  };
}
