/**
 * Human-readable relationship semantics: category-aware type suggestions and
 * inverse labels, so connections read the same from either card's perspective.
 */

import { Category, ConnectionType } from '@/types';

const INVERSE_LABELS: Record<ConnectionType, { forward: string; inverse: string }> = {
  [ConnectionType.MANAGES]: { forward: 'manages', inverse: 'managed by' },
  [ConnectionType.HOSTS]: { forward: 'hosts', inverse: 'hosted by' },
  [ConnectionType.INFORMS]: { forward: 'informs', inverse: 'informed by' },
  [ConnectionType.DEPENDS_ON]: { forward: 'depends on', inverse: 'required by' },
};

/** Label from the perspective of the card that owns the connection row. */
export function relationshipLabel(
  type: ConnectionType,
  isSource: boolean
): string {
  const labels = INVERSE_LABELS[type];
  return isSource ? labels.forward : labels.inverse;
}

/** Suggest a relationship type from the pair of categories being connected. */
export function suggestConnectionType(
  source: Category,
  target: Category
): ConnectionType | undefined {
  if (source === Category.SOURCES_OF_DEMAND) return ConnectionType.INFORMS;
  if (source === Category.RITUALS_MEETINGS) return ConnectionType.HOSTS;
  if (source === Category.TEAMS_UNITS) {
    return target === Category.DELIVERY_BOARDS || target === Category.WORK_ITEMS
      ? ConnectionType.DEPENDS_ON
      : ConnectionType.MANAGES;
  }
  if (source === Category.DELIVERY_BOARDS || source === Category.WORK_ITEMS) {
    return ConnectionType.DEPENDS_ON;
  }
  return undefined;
}

/** Flag pairings that are unusual but not invalid (advisory warning only). */
export function isUnusualPairing(
  source: Category,
  target: Category,
  type: ConnectionType
): boolean {
  if (source === target && type === ConnectionType.MANAGES) return true;
  if (
    source === Category.SOURCES_OF_DEMAND &&
    target === Category.SOURCES_OF_DEMAND &&
    type !== ConnectionType.INFORMS
  ) {
    return true;
  }
  if (
    source === Category.RITUALS_MEETINGS &&
    target === Category.DELIVERY_BOARDS &&
    type === ConnectionType.MANAGES
  ) {
    return true;
  }
  return false;
}
