import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import {
  CardType,
  Category,
  ConnectionType,
  SystemType,
} from '@/types';

import { OwnershipLens } from './OwnershipLens';

function addSystem(title: string, systemType: SystemType) {
  return useCardStore.getState().addCard({
    groupId: 'group-executive',
    category: Category.SYSTEMS_PLATFORMS,
    type: CardType.SYSTEM,
    title,
    metadata: { systemType },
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
    const board = useCardStore.getState().addCard({
      groupId: 'group-product',
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: 'Product Roadmap',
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
        board.id,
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

    return { owner, consumer, board, platform, dataStore };
  }

  function selectSystem(title: string) {
    const aside = screen.getByRole('complementary');
    fireEvent.click(
      within(aside).getByRole('button', { name: new RegExp(title) })
    );
  }

  it('shows the system list and a clear owner / used-by picture', () => {
    seed();
    render(<OwnershipLens />);

    expect(
      screen.getByRole('heading', { name: 'System ownership' })
    ).toBeTruthy();
    const aside = screen.getByRole('complementary');
    expect(within(aside).getByText('Delivery Platform')).toBeTruthy();
    expect(within(aside).getByText('Customer Database')).toBeTruthy();

    selectSystem('Delivery Platform');

    expect(
      screen.getByRole('heading', { name: 'Delivery Platform' })
    ).toBeTruthy();
    expect(screen.getByText('Owner')).toBeTruthy();
    expect(screen.getByText('Used by')).toBeTruthy();
    expect(screen.getAllByText('Platform Team').length).toBeGreaterThan(0);
    expect(screen.getByText('Web Team')).toBeTruthy();
  });

  it('shows what the system supports separately from who owns it', () => {
    seed();
    render(<OwnershipLens />);

    selectSystem('Delivery Platform');

    expect(screen.getByText('What it supports')).toBeTruthy();
    expect(screen.getByText('Product Roadmap')).toBeTruthy();
    expect(screen.getByText(/Delivery Boards · uses/i)).toBeTruthy();
  });

  it('shows system dependencies', () => {
    seed();
    render(<OwnershipLens />);

    selectSystem('Delivery Platform');

    expect(screen.getByText('Depends on')).toBeTruthy();
    expect(screen.getAllByText('Customer Database').length).toBeGreaterThan(0);
  });

  it('filters the system list by type', () => {
    seed();
    render(<OwnershipLens />);

    fireEvent.change(screen.getByLabelText('System type filter'), {
      target: { value: SystemType.DATA_STORE },
    });

    const aside = screen.getByRole('complementary');
    expect(within(aside).getByText('Customer Database')).toBeTruthy();
    expect(within(aside).queryByText('Delivery Platform')).toBeNull();
  });

  it('filters to unowned systems and explains the gap', () => {
    seed();
    render(<OwnershipLens />);

    fireEvent.change(screen.getByLabelText('Ownership filter'), {
      target: { value: 'unowned' },
    });

    const aside = screen.getByRole('complementary');
    expect(within(aside).getByText('Customer Database')).toBeTruthy();
    expect(within(aside).queryByText('Delivery Platform')).toBeNull();
    expect(
      screen.getByText(/no accountable owner/i)
    ).toBeTruthy();
  });

  it('exposes edit and graph actions for the selected system', () => {
    const onEditCard = vi.fn();
    const onShowInGraph = vi.fn();
    seed();
    render(
      <OwnershipLens
        onEditCard={onEditCard}
        onShowInGraph={onShowInGraph}
      />
    );

    selectSystem('Delivery Platform');
    fireEvent.click(screen.getByText('Edit system'));
    expect(onEditCard).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Delivery Platform' })
    );

    fireEvent.click(screen.getByText('Open in Graph'));
    expect(onShowInGraph).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Delivery Platform' })
    );
  });

  it('links the org-group breadcrumb to the modeller group', () => {
    const onOpenGroup = vi.fn();
    seed();
    render(<OwnershipLens onOpenGroup={onOpenGroup} />);

    selectSystem('Delivery Platform');
    fireEvent.click(
      screen.getByRole('button', { name: 'Executive Leadership' })
    );

    expect(onOpenGroup).toHaveBeenCalledWith('group-executive');
  });

  it('shows an empty state when there are no systems', () => {
    render(<OwnershipLens />);

    expect(
      screen.getByText(/Add a system to see who owns it/i)
    ).toBeTruthy();
  });
});
