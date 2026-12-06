import { describe, expect, it } from 'vitest';

import { parseImport } from '@/utils/dataPortability';

import { STARTER_TEMPLATES } from './templates';

describe('STARTER_TEMPLATES', () => {
  it('provides the three built-in starters', () => {
    expect(STARTER_TEMPLATES.map((template) => template.id)).toEqual([
      'team-topologies',
      'flight-levels',
      'safe',
    ]);
  });

  for (const template of STARTER_TEMPLATES) {
    describe(template.name, () => {
      it('serializes to a payload that parseImport accepts', () => {
        const result = parseImport(JSON.stringify(template.payload));
        expect(result.success).toBe(true);
      });

      it('contains groups, cards and connections', () => {
        expect(template.payload.groups.length).toBeGreaterThan(0);
        expect(template.payload.cards.length).toBeGreaterThan(0);
        expect(template.payload.connections.length).toBeGreaterThan(0);
      });

      it('uses the current schema version and export defaults', () => {
        expect(template.payload.version).toBe(1);
        expect(typeof template.payload.exportedAt).toBe('string');
        expect(template.payload.exportedAt.length).toBeGreaterThan(0);
        expect(template.payload.nodePositions).toEqual({});
        expect(template.payload.isDarkMode).toBe(false);
      });

      it('has no duplicate ids', () => {
        const ids = [
          ...template.payload.groups,
          ...template.payload.cards,
          ...template.payload.connections,
        ].map((entity) => entity.id);
        expect(new Set(ids).size).toBe(ids.length);
      });

      it('has connections with existing endpoints and no self-loops', () => {
        const cardIds = new Set(template.payload.cards.map((card) => card.id));
        for (const connection of template.payload.connections) {
          expect(connection.sourceCardId).not.toBe(connection.targetCardId);
          expect(cardIds.has(connection.sourceCardId)).toBe(true);
          expect(cardIds.has(connection.targetCardId)).toBe(true);
        }
      });

      it('has groups whose parent ids exist', () => {
        const groupIds = new Set(template.payload.groups.map((group) => group.id));
        for (const group of template.payload.groups) {
          if (group.parentId !== undefined) {
            expect(groupIds.has(group.parentId)).toBe(true);
          }
        }
      });
    });
  }
});
