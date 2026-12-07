import { describe, it, expect } from 'vitest';
import { Category, ConnectionType } from '@/types';
import {
  isUnusualPairing,
  relationshipLabel,
  suggestConnectionType,
} from './relationshipSemantics';

describe('relationshipSemantics', () => {
  it('returns inverse labels from each perspective', () => {
    expect(relationshipLabel(ConnectionType.MANAGES, true)).toBe('manages');
    expect(relationshipLabel(ConnectionType.MANAGES, false)).toBe('managed by');
    expect(relationshipLabel(ConnectionType.DEPENDS_ON, false)).toBe('required by');
    expect(relationshipLabel(ConnectionType.HOSTS, true)).toBe('hosts');
    expect(relationshipLabel(ConnectionType.OWNS, true)).toBe('owns');
    expect(relationshipLabel(ConnectionType.OWNS, false)).toBe('owned by');
    expect(relationshipLabel(ConnectionType.USES, true)).toBe('uses');
    expect(relationshipLabel(ConnectionType.USES, false)).toBe('used by');
  });

  it('suggests types from category pairs', () => {
    expect(suggestConnectionType(Category.SOURCES_OF_DEMAND, Category.TEAMS_UNITS)).toBe(
      ConnectionType.INFORMS
    );
    expect(suggestConnectionType(Category.RITUALS_MEETINGS, Category.TEAMS_UNITS)).toBe(
      ConnectionType.HOSTS
    );
    expect(suggestConnectionType(Category.TEAMS_UNITS, Category.DELIVERY_BOARDS)).toBe(
      ConnectionType.DEPENDS_ON
    );
    expect(
      suggestConnectionType(Category.SYSTEMS_PLATFORMS, Category.SYSTEMS_PLATFORMS)
    ).toBe(ConnectionType.DEPENDS_ON);
    expect(
      suggestConnectionType(Category.TEAMS_UNITS, Category.SYSTEMS_PLATFORMS)
    ).toBe(ConnectionType.USES);
  });

  it('flags unusual pairings but not normal ones', () => {
    expect(isUnusualPairing(Category.TEAMS_UNITS, Category.TEAMS_UNITS, ConnectionType.MANAGES)).toBe(true);
    expect(isUnusualPairing(Category.SOURCES_OF_DEMAND, Category.TEAMS_UNITS, ConnectionType.INFORMS)).toBe(false);
  });
});
