import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FlowLens } from './FlowLens';
import { useCardStore } from '@/stores/cardStore';
import { Category, CardType, ConnectionDirection, ConnectionType } from '@/types';

describe('FlowLens', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
  });

  it('traces a demand downstream without mutating state', () => {
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Market Demand',
      metadata: {},
    });
    const team = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Serving Team',
      metadata: {},
    });
    useCardStore
      .getState()
      .addConnection(demand.id, team.id, ConnectionDirection.BIDIRECTIONAL);

    render(<FlowLens />);
    expect(screen.getByText(/flow from this demand/i)).toBeTruthy();
    expect(screen.getAllByText(/inspect in modeller/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/show in graph/i).length).toBeGreaterThan(0);
    // Bidirectional links appear in both directions, so the card shows in both lists.
    expect(screen.getAllByText('Serving Team').length).toBeGreaterThan(0);
    expect(screen.getByText(/flow checklist/i)).toBeTruthy();
    expect(screen.getByText(/1\/5 present/i)).toBeTruthy();
    expect(screen.getAllByText('Source of Demand').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Market Demand').length).toBeGreaterThan(1);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '');
    expect(headings.some((heading) => /flow from this demand/i.test(heading))).toBe(true);
    expect(screen.queryByText(/upstream/i)).toBeNull();
  });

  it('connects missing flow elements directly from the checklist', () => {
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Market Demand',
      metadata: {},
    });
    const team = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Serving Team',
      metadata: {},
    });
    const board = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: 'Delivery Board',
      metadata: {},
    });
    useCardStore
      .getState()
      .addConnection(demand.id, team.id, ConnectionDirection.BIDIRECTIONAL);

    render(<FlowLens />);
    fireEvent.click(screen.getByText(/add board \/ work system/i));
    fireEvent.change(screen.getByLabelText('Existing Board / work system'), {
      target: { value: board.id },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

    const linked = Array.from(
      useCardStore.getState().connections.values()
    ).some(
      (connection) =>
        connection.sourceCardId === team.id &&
        connection.targetCardId === board.id
    );
    expect(linked).toBe(true);
  });

  it('supports multiple teams and meetings from one demand', () => {
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Market Demand',
      metadata: {},
    });
    const teamA = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Team A',
      metadata: {},
    });
    const teamB = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Team B',
      metadata: {},
    });
    const teamC = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Team C',
      metadata: {},
    });
    const meetingA = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: 'Meeting A',
      metadata: {},
    });
    const meetingB = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: 'Meeting B',
      metadata: {},
    });
    useCardStore
      .getState()
      .addConnection(demand.id, teamA.id, ConnectionDirection.SOURCE_TO_TARGET);
    useCardStore
      .getState()
      .addConnection(demand.id, teamB.id, ConnectionDirection.SOURCE_TO_TARGET);
    useCardStore
      .getState()
      .addConnection(teamA.id, meetingA.id, ConnectionDirection.SOURCE_TO_TARGET);
    useCardStore
      .getState()
      .addConnection(teamB.id, meetingB.id, ConnectionDirection.SOURCE_TO_TARGET);

    render(<FlowLens />);

    expect(screen.getAllByText('Team A').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Team B').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Meeting A').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Meeting B').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2 connected').length).toBe(2);

    fireEvent.click(screen.getByText(/add another team/i));
    fireEvent.change(screen.getByLabelText('Existing Team'), {
      target: { value: teamC.id },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

    const teamCLinked = Array.from(
      useCardStore.getState().connections.values()
    ).some(
      (connection) =>
        connection.sourceCardId === demand.id &&
        connection.targetCardId === teamC.id
    );
    expect(teamCLinked).toBe(true);
  });

  it('reports unmet demand when there is no downstream card', () => {
    useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Lonely Demand',
      metadata: {},
    });
    render(<FlowLens />);
    expect(screen.getByText(/no downstream work yet/i)).toBeTruthy();
    expect(screen.getAllByText('Lonely Demand').length).toBeGreaterThan(1);
  });

  it('treats systems as an optional stage and flags unowned dependencies', () => {
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Market Demand',
      metadata: {},
    });
    const team = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Serving Team',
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
      .addConnection(demand.id, team.id, ConnectionDirection.SOURCE_TO_TARGET);
    useCardStore
      .getState()
      .addConnection(
        team.id,
        system.id,
        ConnectionDirection.SOURCE_TO_TARGET,
        ConnectionType.USES
      );

    render(<FlowLens />);

    expect(screen.getAllByText(/system \/ platform/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/systems without an owner/i)).toBeTruthy();
    expect(screen.getByText(/boundary crossing/i)).toBeTruthy();
  });
});
