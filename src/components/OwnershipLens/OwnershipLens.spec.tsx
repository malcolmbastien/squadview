import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { CardType, Category, ConnectionType, SystemType } from '@/types';

import { OwnershipLens } from './OwnershipLens';

function addSystem(title: string, systemType: SystemType) {
  return useCardStore.getState().addCard({
    groupId: 'group-executive',
    category: Category.SYSTEMS_PLATFORMS,
    type: CardType.SYSTEM,
    title,
    metadata: { systemType, ownershipScope: 'INTERNAL' },
  });
}

describe('OwnershipLens', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
  });

  function seed() {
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
    const platform = addSystem('Delivery Platform', SystemType.PLATFORM);
    const dataStore = addSystem('Customer Database', SystemType.DATA_STORE);

    useCardStore
      .getState()
      .addConnection(
        owner.id,
        platform.id,
        'SOURCE_TO_TARGET',
        ConnectionType.OWNS
      );
    useCardStore
      .getState()
      .addConnection(
        consumer.id,
        platform.id,
        'SOURCE_TO_TARGET',
        ConnectionType.USES
      );
    useCardStore
      .getState()
      .addConnection(
        platform.id,
        dataStore.id,
        'SOURCE_TO_TARGET',
        ConnectionType.DEPENDS_ON
      );

    return { owner, consumer, platform, dataStore };
  }

  it('renders a bipartite map with teams, systems and ownership labels', () => {
    seed();
    render(<OwnershipLens />);

    expect(screen.getByText('Platform Team')).toBeTruthy();
    expect(screen.getAllByText('Delivery Platform').length).toBeGreaterThan(0);
    expect(screen.getByText(/Owner: Platform Team/)).toBeTruthy();
    expect(screen.getByText('OWNS')).toBeTruthy();
    expect(screen.getByText('USES')).toBeTruthy();
  });

  it('lists system-to-system dependencies with fan-in and fan-out context', () => {
    seed();
    render(<OwnershipLens />);

    expect(screen.getByText('System dependencies')).toBeTruthy();
    expect(
      screen.getByText(/fan-out 1 · Customer Database fan-in 1/)
    ).toBeTruthy();
  });

  it('filters systems by type', () => {
    seed();
    render(<OwnershipLens />);

    fireEvent.change(screen.getByLabelText('System type filter'), {
      target: { value: SystemType.DATA_STORE },
    });

    expect(screen.getAllByText('Customer Database').length).toBeGreaterThan(0);
    expect(screen.queryByText('Delivery Platform')).toBeNull();
  });

  it('reports each system without an owner', () => {
    seed();
    render(<OwnershipLens />);

    expect(screen.getByText('Ownership gaps')).toBeTruthy();
    expect(screen.getAllByText('Customer Database').length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: 'Edit' }).length
    ).toBeGreaterThan(0);
  });
});
