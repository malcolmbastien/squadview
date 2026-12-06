import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CadenceLens } from './CadenceLens';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { Category, CardType, Frequency } from '@/types';

function cardByTitle(title: string) {
  const found = Array.from(useCardStore.getState().cards.values()).find(
    (card) => card.title === title
  );
  if (!found) throw new Error(`Missing card ${title}`);
  return found;
}

describe('CadenceLens', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().resetToDefault();
    useGroupStore.getState().resetToDefault();
  });

  it('surfaces who attends, boards and work items instead of counts', () => {
    const ritual = cardByTitle('Board Meeting');
    useCardStore.getState().addConnection(ritual.id, cardByTitle('Sales CRM').id);
    useCardStore.getState().addConnection(ritual.id, cardByTitle('User Research').id);

    render(<CadenceLens />);

    // Purpose snapshot.
    expect(
      screen.getByText(/Align the organization on strategic direction/)
    ).toBeTruthy();

    // Connected systems and work are summarised on the card.
    expect(screen.getAllByText(/Boards:/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Sales CRM/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Work items:/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/User Research/).length).toBeGreaterThan(0);

    // Attendee summaries were removed from the cards.
    expect(screen.queryByText(/Attends:/)).toBeNull();

    // Counting/scorekeeping UI is gone.
    expect(screen.queryByText(/Brief complete/)).toBeNull();
    expect(screen.queryByText(/\d+ attendees?/i)).toBeNull();
    expect(screen.queryByText(/\d+ links?/i)).toBeNull();
  });

  it('reserves the detail column before a ritual is selected', () => {
    const { container } = render(<CadenceLens />);

    expect(
      screen.getByText(/Select a ritual to see its purpose, decisions/)
    ).toBeTruthy();
    expect(screen.getByText('Ritual brief')).toBeTruthy();
    expect(container.querySelector('aside')).not.toBeNull();
  });

  it('keeps the board visible while showing a selected ritual', () => {
    const ritual = cardByTitle('Board Meeting');

    render(<CadenceLens selectedCardId={ritual.id} />);

    // Board and detail are on the same screen; there is no separate page or
    // "back" action.
    expect(screen.getAllByText('Board Meeting').length).toBeGreaterThan(0);
    expect(screen.getByText('Engineering All-Hands')).toBeTruthy();
    expect(screen.getByText('Ritual brief')).toBeTruthy();
    expect(screen.getByText('Connected objects')).toBeTruthy();
    expect(screen.queryByText('All rituals')).toBeNull();
    expect(screen.queryByText(/arrow_back/)).toBeNull();
  });

  it('explains when a ritual has no recorded purpose', () => {
    useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: 'Monthly Retro',
      metadata: { frequency: Frequency.MONTHLY },
    });

    render(<CadenceLens />);

    expect(screen.getByText('No purpose recorded yet.')).toBeTruthy();
  });
});
