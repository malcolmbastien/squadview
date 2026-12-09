import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ObjectModal } from './ObjectModal';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';
import { useConfirmStore } from '@/stores/confirmStore';
import {
  Category,
  CardType,
  ConnectionType,
} from '@/types';

function makeCard(title: string) {
  return useCardStore.getState().addCard({
    groupId: 'group-executive',
    category: Category.TEAMS_UNITS,
    type: CardType.TEAM,
    title,
    metadata: {},
  });
}

describe('ObjectModal', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
    useConfirmStore.setState({ request: null });
  });

  it('creates a card when the associated form is submitted', () => {
    render(
      <ObjectModal
        isOpen
        onClose={vi.fn()}
        groupId="group-executive"
        initialCategory={Category.TEAMS_UNITS}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. New/), {
      target: { value: 'Submit Test' },
    });
    // The Save button is outside the form but associated via form="object-form".
    fireEvent.submit(document.getElementById('object-form')!);

    const titles = Array.from(useCardStore.getState().cards.values()).map((c) => c.title);
    expect(titles).toContain('Submit Test');
  });

  it('captures type-specific metadata when creating a team card', () => {
    render(
      <ObjectModal
        isOpen
        onClose={vi.fn()}
        groupId="group-executive"
        initialCategory={Category.TEAMS_UNITS}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. New/), {
      target: { value: 'Metadata Team' },
    });
    fireEvent.change(screen.getByLabelText('Members'), {
      target: { value: 'Alice, Bob' },
    });
    fireEvent.submit(document.getElementById('object-form')!);

    const created = Array.from(useCardStore.getState().cards.values()).find(
      (c) => c.title === 'Metadata Team'
    );
    expect(created?.metadata.members).toEqual(['Alice', 'Bob']);
  });

  it('reports an error instead of creating a card with no group', () => {
    render(<ObjectModal isOpen onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. New/), {
      target: { value: 'Orphan' },
    });
    fireEvent.submit(document.getElementById('object-form')!);

    expect(screen.getByText(/No group selected/)).toBeTruthy();
    expect(useCardStore.getState().cards.size).toBe(0);
  });

  it('discards connection changes when the modal is cancelled', () => {
    const card1 = makeCard('Alpha');
    const card2 = makeCard('Beta');
    const result = useCardStore
      .getState()
      .addConnection(
        card1.id,
        card2.id,
        'BIDIRECTIONAL',
        ConnectionType.INFORMS
      );
    if (!result.success) throw new Error(result.error);

    render(<ObjectModal isOpen onClose={vi.fn()} card={card1} />);

    fireEvent.change(screen.getAllByLabelText('Connection type')[0], {
      target: { value: ConnectionType.MANAGES },
    });
    fireEvent.click(screen.getByText('Cancel'));

    expect(
      useCardStore.getState().connections.get(result.connection.id)?.type
    ).toBe(ConnectionType.INFORMS);
  });

  it('applies connection changes on save', () => {
    const card1 = makeCard('Alpha');
    const card2 = makeCard('Beta');
    const result = useCardStore
      .getState()
      .addConnection(
        card1.id,
        card2.id,
        'BIDIRECTIONAL',
        ConnectionType.INFORMS
      );
    if (!result.success) throw new Error(result.error);

    render(<ObjectModal isOpen onClose={vi.fn()} card={card1} />);

    fireEvent.change(screen.getAllByLabelText('Connection type')[0], {
      target: { value: ConnectionType.MANAGES },
    });

    // Nothing is written yet.
    expect(
      useCardStore.getState().connections.get(result.connection.id)?.type
    ).toBe(ConnectionType.INFORMS);

    fireEvent.submit(document.getElementById('object-form')!);

    expect(
      useCardStore.getState().connections.get(result.connection.id)?.type
    ).toBe(ConnectionType.MANAGES);
  });

  it('stages a new connection until save', () => {
    const card1 = makeCard('Alpha');
    makeCard('Beta');

    render(<ObjectModal isOpen onClose={vi.fn()} card={card1} />);

    const search = screen.getByPlaceholderText('Search objects...');
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'Beta' } });
    fireEvent.click(screen.getByText('Beta'));
    fireEvent.click(screen.getByLabelText('Add connection'));

    // The row is visible in the modal but nothing has been written yet.
    expect(useCardStore.getState().connections.size).toBe(0);

    fireEvent.submit(document.getElementById('object-form')!);

    expect(useCardStore.getState().connections.size).toBe(1);
  });

  it('offers deletion from the edit modal footer', () => {
    const card = makeCard('Delete Me');
    const onClose = vi.fn();

    render(<ObjectModal isOpen onClose={onClose} card={card} />);

    fireEvent.click(screen.getByText('Delete item'));

    const request = useConfirmStore.getState().request;
    expect(request?.title).toContain('Delete Me');
    request?.onConfirm();

    expect(useCardStore.getState().cards.has(card.id)).toBe(false);
    expect(onClose).toHaveBeenCalled();
  });

  it('does not offer deletion when creating an item', () => {
    render(
      <ObjectModal
        isOpen
        onClose={vi.fn()}
        groupId="group-executive"
        initialCategory={Category.TEAMS_UNITS}
      />
    );

    expect(screen.queryByText('Delete item')).toBeNull();
  });

  it('does not ask for relationship strength', () => {
    const card1 = makeCard('Alpha');
    const card2 = makeCard('Beta');
    useCardStore.getState().addConnection(card1.id, card2.id);

    render(<ObjectModal isOpen onClose={vi.fn()} card={card1} />);

    expect(screen.queryByLabelText('Connection strength')).toBeNull();
    expect(screen.getAllByLabelText('Connection type').length).toBeGreaterThan(0);
  });

  it('names the create dialog after the item type and group', () => {
    render(
      <ObjectModal
        isOpen
        onClose={vi.fn()}
        groupId="group-executive"
        initialCategory={Category.WORK_ITEMS}
      />
    );

    expect(
      screen.getByRole('dialog', {
        name: 'New Work Item in Executive Leadership',
      })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Create Work Item' })
    ).toBeTruthy();
  });

  it('labels the meeting form and places frequency after the name', () => {
    const ritual = useCardStore.getState().addCard({
      groupId: 'group-executive',
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: 'Board Meeting',
      metadata: { frequency: 'QUARTERLY' },
    });

    render(<ObjectModal isOpen onClose={vi.fn()} card={ritual} />);

    expect(screen.getByText('Ritual/Meeting Name *')).toBeTruthy();
    const form = document.getElementById('object-form');
    const content = form?.textContent ?? '';
    expect(content.indexOf('Frequency')).toBeGreaterThan(
      content.indexOf('Ritual/Meeting Name')
    );
    expect(content.indexOf('Frequency')).toBeLessThan(
      content.indexOf('Description')
    );
  });

  it('omits board type, status and WIP limit from the delivery board editor', () => {
    const board = useCardStore.getState().addCard({
      groupId: 'group-sales',
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: 'Sales Board',
      metadata: { boardType: 'Kanban', status: 'ACTIVE', wipLimit: 5 },
    });

    render(<ObjectModal isOpen onClose={vi.fn()} card={board} />);

    expect(screen.getByDisplayValue('Sales Board')).toBeTruthy();
    expect(screen.getByText('Delivery Board Name *')).toBeTruthy();
    expect(screen.queryByText('Board type')).toBeNull();
    expect(screen.queryByText('Status')).toBeNull();
    expect(screen.queryByText('WIP limit')).toBeNull();
  });

  it('exposes connection descriptions as editable fields', () => {
    const card1 = makeCard('Alpha');
    const card2 = makeCard('Beta');
    const result = useCardStore
      .getState()
      .addConnection(
        card1.id,
        card2.id,
        'BIDIRECTIONAL',
        ConnectionType.INFORMS,
        'Initial context'
      );
    if (!result.success) throw new Error(result.error);

    render(<ObjectModal isOpen onClose={vi.fn()} card={card1} />);

    const input = screen.getByLabelText('Description for connection to Beta');
    expect(input.tagName).toBe('INPUT');
    expect((input as HTMLInputElement).placeholder).toContain(
      'Add context or description'
    );

    fireEvent.change(input, { target: { value: 'Updated context' } });
    fireEvent.blur(input);
    fireEvent.submit(document.getElementById('object-form')!);

    expect(
      useCardStore.getState().connections.get(result.connection.id)?.description
    ).toBe('Updated context');
  });

  it('captures system metadata when creating a system', () => {
    render(
      <ObjectModal
        isOpen
        onClose={vi.fn()}
        groupId="group-executive"
        initialCategory={Category.SYSTEMS_PLATFORMS}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. New/), {
      target: { value: 'Delivery Platform' },
    });
    fireEvent.change(screen.getByLabelText('System type'), {
      target: { value: 'PLATFORM' },
    });
    fireEvent.submit(document.getElementById('object-form')!);

    const created = Array.from(useCardStore.getState().cards.values()).find(
      (card) => card.title === 'Delivery Platform'
    );
    expect(created?.type).toBe(CardType.SYSTEM);
    expect(created?.category).toBe(Category.SYSTEMS_PLATFORMS);
    expect(created?.metadata).toMatchObject({
      systemType: 'PLATFORM',
    });
  });
});
