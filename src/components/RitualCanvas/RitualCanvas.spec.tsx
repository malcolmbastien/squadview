import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RitualCanvas } from './RitualCanvas';
import { useCardStore } from '@/stores/cardStore';
import { Category, CardType, type CardMetadata } from '@/types';

function addRitual(metadata: Partial<CardMetadata> = {}) {
  return useCardStore.getState().addCard({
    groupId: 'group-executive',
    category: Category.RITUALS_MEETINGS,
    type: CardType.RITUAL,
    title: 'Weekly Sync',
    metadata: {
      frequency: 'WEEKLY',
      attendees: ['Alice', 'Bob', 'Cara'],
      purpose: 'Original purpose',
      outcome: 'Original outcome',
      decisions: 'Original decisions',
      informationNeeded: 'Original inputs',
      process: 'Original process',
      ...metadata,
    },
  });
}

describe('RitualCanvas', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
  });

  it('shows the brief read-only by default', () => {
    const card = addRitual();
    render(<RitualCanvas card={card} />);

    expect(screen.getByText('Ritual brief')).toBeTruthy();
    expect(screen.getByText('Original purpose')).toBeTruthy();
    expect(screen.getByText('Original decisions')).toBeTruthy();

    // Viewing must not expose editors or save controls.
    expect(screen.queryByLabelText('Purpose')).toBeNull();
    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull();
    expect(screen.queryByText('Save changes')).toBeNull();

    // The attendee badge was removed from the editor.
    expect(screen.queryByText(/attendees/i)).toBeNull();
  });

  it('discards edits when Cancel is used', () => {
    const card = addRitual();
    render(<RitualCanvas card={card} />);

    fireEvent.click(screen.getByText('Edit'));
    fireEvent.change(screen.getByLabelText('Purpose'), {
      target: { value: 'Changed purpose' },
    });
    fireEvent.click(screen.getByText('Cancel'));

    expect(useCardStore.getState().getCard(card.id)?.metadata.purpose).toBe(
      'Original purpose'
    );
    expect(screen.getByText('Original purpose')).toBeTruthy();
    expect(screen.queryByText('Changed purpose')).toBeNull();
    expect(screen.queryByLabelText('Purpose')).toBeNull();
  });

  it('saves edits and keeps the rest of the metadata', () => {
    const card = addRitual();
    render(<RitualCanvas card={card} />);

    fireEvent.click(screen.getByText('Edit'));

    for (const label of [
      'Purpose',
      'Outcome',
      'Decisions',
      'Information needed',
      'Process',
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }

    fireEvent.change(screen.getByLabelText('Purpose'), {
      target: { value: 'Align the team' },
    });
    fireEvent.change(screen.getByLabelText('Decisions'), {
      target: { value: 'Priorities — team lead' },
    });
    fireEvent.click(screen.getByText('Save changes'));

    const saved = useCardStore.getState().getCard(card.id);
    expect(saved?.metadata.purpose).toBe('Align the team');
    expect(saved?.metadata.decisions).toBe('Priorities — team lead');
    expect(saved?.metadata.frequency).toBe('WEEKLY');
    expect(saved?.metadata.attendees).toEqual(['Alice', 'Bob', 'Cara']);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.queryByText('Save changes')).toBeNull();
  });

  it('shows connected objects grouped by category', () => {
    const card = addRitual();
    const team = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: 'Platform Team',
      metadata: {},
    });
    const board = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: 'Delivery Board',
      metadata: {},
    });
    const workItem = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: 'Incident Review',
      metadata: {},
    });
    const demand = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: 'Market Demand',
      metadata: {},
    });

    render(
      <RitualCanvas
        card={card}
        connectedCards={[team, board, workItem, demand]}
      />
    );

    expect(screen.getByText('Teams attending')).toBeTruthy();
    expect(screen.getByText('Platform Team')).toBeTruthy();
    expect(screen.getByText('Boards / work systems')).toBeTruthy();
    expect(screen.getByText('Delivery Board')).toBeTruthy();
    expect(screen.getByText('Work items discussed')).toBeTruthy();
    expect(screen.getByText('Incident Review')).toBeTruthy();
    expect(screen.getByText('Related demands')).toBeTruthy();
    expect(screen.getByText('Market Demand')).toBeTruthy();
  });

  it('no longer shows the literal activity canvas framing', () => {
    const card = addRitual();
    render(<RitualCanvas card={card} />);

    expect(screen.queryByText(/Activity Canvas/i)).toBeNull();
    expect(screen.queryByText(/Flight Levels/i)).toBeNull();
    expect(screen.queryByText(/CC BY-SA/i)).toBeNull();
    expect(screen.queryByLabelText('Activity date')).toBeNull();
    expect(screen.queryByLabelText('Activity version')).toBeNull();
  });
});
