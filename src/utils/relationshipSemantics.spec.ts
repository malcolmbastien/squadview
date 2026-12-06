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
  });

  it('flags unusual pairings but not normal ones', () => {
    expect(isUnusualPairing(Category.TEAMS_UNITS, Category.TEAMS_UNITS, ConnectionType.MANAGES)).toBe(true);
    expect(isUnusualPairing(Category.SOURCES_OF_DEMAND, Category.TEAMS_UNITS, ConnectionType.INFORMS)).toBe(false);
  });
});
