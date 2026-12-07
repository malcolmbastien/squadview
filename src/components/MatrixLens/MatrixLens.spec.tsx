import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MatrixLens } from './MatrixLens';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { Category, CardType, ConnectionType } from '@/types';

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

  it('switches to a team × system ownership matrix', () => {
    const owner = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Platform Team',
      metadata: {},
    });
    const consumer = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Web Team',
      metadata: {},
    });
    const system = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SYSTEMS_PLATFORMS,
      type: CardType.SYSTEM,
      title: 'Delivery Platform',
      metadata: { systemType: 'PLATFORM' },
    });

    useCardStore
      .getState()
      .addConnection(
        owner.id,
        system.id,
        'SOURCE_TO_TARGET',
        ConnectionType.OWNS
      );
    useCardStore
      .getState()
      .addConnection(
        consumer.id,
        system.id,
        'SOURCE_TO_TARGET',
        ConnectionType.USES
      );

    render(<MatrixLens />);
    fireEvent.change(screen.getByLabelText('Matrix view'), {
      target: { value: 'ownership' },
    });

    expect(screen.getByText('Delivery Platform')).toBeTruthy();
    expect(screen.getByText('Owner')).toBeTruthy();
    expect(screen.getByText('Uses')).toBeTruthy();
  });
});
