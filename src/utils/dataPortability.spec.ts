import { describe, it, expect, beforeEach } from 'vitest';
import { applyImport, exportData, parseImport } from './dataPortability';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';

describe('dataPortability', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().resetToDefault();
    useGroupStore.getState().resetToDefault();
  });

  it('round-trips the full model through JSON', () => {
    const json = exportData();
    const parsed = parseImport(json);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const cardCount = useCardStore.getState().cards.size;
    const groupCount = useGroupStore.getState().groups.size;
    const connectionCount = useCardStore.getState().connections.size;
    expect(cardCount).toBeGreaterThan(0);

    useCardStore.getState().clear();
    useGroupStore.getState().clear();
    applyImport(parsed.data);

    expect(useCardStore.getState().cards.size).toBe(cardCount);
    expect(useCardStore.getState().connections.size).toBe(connectionCount);
    expect(useGroupStore.getState().groups.size).toBe(groupCount);
    const restored = Array.from(useCardStore.getState().cards.values())[0];
    expect(restored.createdAt).toBeInstanceOf(Date);
  });

  it('rejects malformed JSON and unsupported versions', () => {
    expect(parseImport('not json').success).toBe(false);
    expect(parseImport('{"version":99}').success).toBe(false);
  });

  it('rejects data with dangling group references or self-loops', () => {
    const valid = JSON.parse(exportData());
    const badGroup = structuredClone(valid);
    badGroup.cards[0].groupId = 'missing-group';
    expect(parseImport(JSON.stringify(badGroup)).success).toBe(false);

    const badLoop = structuredClone(valid);
    badLoop.connections[0].targetCardId = badLoop.connections[0].sourceCardId;
    expect(parseImport(JSON.stringify(badLoop)).success).toBe(false);
  });

  it('rejects more than one connection between the same pair of cards', () => {
    const valid = JSON.parse(exportData());
    const duplicate = structuredClone(valid);
    const first = duplicate.connections[0];
    duplicate.connections.push({
      ...first,
      id: 'duplicate-pair',
      sourceCardId: first.targetCardId,
      targetCardId: first.sourceCardId,
    });
    expect(parseImport(JSON.stringify(duplicate)).success).toBe(false);
  });
});
