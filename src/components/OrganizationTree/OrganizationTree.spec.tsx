import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrganizationTree } from './OrganizationTree';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { Category, CardType } from '@/types';

function rowFor(name: string) {
  return screen.getByText(name).closest('[role="button"]');
}

describe('OrganizationTree', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
  });

  it('dims groups with no entities in their subtree', () => {
    useCardStore.getState().addCard({
      groupId: 'group-sales-ops',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Sales Ops',
      metadata: {},
    });

    render(<OrganizationTree selectedGroupId={null} onSelectGroup={() => {}} />);

    expect(rowFor('Executive Leadership')?.getAttribute('data-empty')).toBe('true');
    expect(rowFor('Technology')?.getAttribute('data-empty')).toBe('true');

    // The parent has no direct cards but a populated descendant, so it is kept
    // at full strength.
    expect(rowFor('Sales & Marketing')?.getAttribute('data-empty')).toBeNull();
    expect(rowFor('Sales Operations')?.getAttribute('data-empty')).toBeNull();
  });

  it('labels the group list as Org Structure', () => {
    render(<OrganizationTree selectedGroupId={null} onSelectGroup={() => {}} />);

    expect(screen.getByText('Org Structure')).toBeTruthy();
    expect(screen.queryByText('Departments')).toBeNull();
  });
});
