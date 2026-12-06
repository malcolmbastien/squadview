import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MatrixLens } from './MatrixLens';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { Category, CardType } from '@/types';

describe('MatrixLens', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
  });

  it('places cards into their group and category cell', () => {
    useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Matrix Team',
      metadata: {},
    });
    render(<MatrixLens />);
    expect(screen.getByText('Matrix Team')).toBeTruthy();
    expect(screen.getByLabelText('Matrix level')).toBeTruthy();
    expect(screen.getByText(/Sources of Demand/i)).toBeTruthy();
  });
});
