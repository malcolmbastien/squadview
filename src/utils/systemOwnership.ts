import { Category, ConnectionType, type Card, type Connection } from '@/types';

function otherId(connection: Connection, cardId: string): string | undefined {
  if (connection.sourceCardId === cardId) return connection.targetCardId;
  if (connection.targetCardId === cardId) return connection.sourceCardId;
  return undefined;
}

function cardsOfType(
  cardId: string,
  type: ConnectionType,
  category: Category,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): Card[] {
  const result: Card[] = [];
  for (const connection of connections) {
    if (connection.type !== type) continue;
    const other = otherId(connection, cardId);
    if (!other) continue;
    const card = cards.get(other);
    if (card?.category === category) result.push(card);
  }
  return result;
}

export function ownerTeams(
  systemId: string,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): Card[] {
  return cardsOfType(
    systemId,
    ConnectionType.OWNS,
    Category.TEAMS_UNITS,
    cards,
    connections
  );
}

export function consumerTeams(
  systemId: string,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): Card[] {
  return cardsOfType(
    systemId,
    ConnectionType.USES,
    Category.TEAMS_UNITS,
    cards,
    connections
  );
}

export function ownedSystems(
  teamId: string,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): Card[] {
  return cardsOfType(
    teamId,
    ConnectionType.OWNS,
    Category.SYSTEMS_PLATFORMS,
    cards,
    connections
  );
}

export function usedSystems(
  teamId: string,
  cards: Map<string, Card>,
  connections: Iterable<Connection>
): Card[] {
  return cardsOfType(
    teamId,
    ConnectionType.USES,
    Category.SYSTEMS_PLATFORMS,
    cards,
    connections
  );
}

export function isSystem(card: Card | undefined): boolean {
  return card?.category === Category.SYSTEMS_PLATFORMS;
}
