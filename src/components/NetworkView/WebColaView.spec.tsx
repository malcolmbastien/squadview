import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WebColaView } from './WebColaView';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';

describe('WebColaView graph visibility', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().resetToDefault();
    useGroupStore.getState().resetToDefault();
  });

  it('always renders labels and group boundaries without toolbar toggles', () => {
    const { container } = render(<WebColaView />);
    const label = container.querySelector('.label') as HTMLElement | null;
    const groups = container.querySelector(
      '.groups-layer'
    ) as HTMLElement | null;

    expect(label).not.toBeNull();
    expect(label?.style.display).not.toBe('none');
    expect(groups).not.toBeNull();
    expect(groups?.style.display).not.toBe('none');

    expect(screen.queryByTitle('Hide labels')).toBeNull();
    expect(screen.queryByTitle('Show labels')).toBeNull();
    expect(screen.queryByTitle('Hide group boundaries')).toBeNull();
    expect(screen.queryByTitle('Show group boundaries')).toBeNull();
  });

  it('renders a type badge sized to clear the node labels', () => {
    const { container } = render(<WebColaView />);
    const badge = container.querySelector('.node-type-badge');
    const icon = container.querySelector('.node-type-icon') as HTMLElement | null;
    expect(badge?.getAttribute('r')).toBe('12');
    expect(icon?.getAttribute('font-size')).toBe('15px');
  });

  it('color-matches arrowheads to the relationship legend', () => {
    const { container } = render(<WebColaView />);
    const line = container.querySelector('line.link') as SVGLineElement | null;
    expect(line).not.toBeNull();

    const markerRef = line?.getAttribute('marker-end') ?? '';
    const match = markerRef.match(/^url\(#(arrowhead-end-.+)\)$/);
    expect(match).not.toBeNull();

    const marker = container.querySelector(`marker#${match?.[1]}`);
    expect(marker).not.toBeNull();
    expect(marker?.querySelector('path')?.getAttribute('fill')).toBe(
      line?.getAttribute('stroke')
    );
  });

  it('lets edge labels capture clicks instead of the group behind them', () => {
    const { container } = render(<WebColaView />);
    const label = container.querySelector(
      '.link-description-group'
    ) as SVGElement | null;

    expect(label).not.toBeNull();
    expect(label?.style.pointerEvents).toBe('auto');
  });

  it('toggles connector labels from the toolbar', () => {
    const { container } = render(<WebColaView />);
    const label = container.querySelector(
      '.link-description-group'
    ) as SVGElement | null;
    expect(label).not.toBeNull();
    expect(label?.style.display).not.toBe('none');

    fireEvent.click(screen.getByTitle('Hide connector labels'));
    expect(label?.style.display).toBe('none');

    fireEvent.click(screen.getByTitle('Show connector labels'));
    expect(label?.style.display).not.toBe('none');
  });

  it('portals the details drawer to the body so app chrome cannot clip it', () => {
    const card = useCardStore.getState().cards.values().next().value;
    expect(card).toBeDefined();

    render(<WebColaView selectedCardId={card?.id} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement?.parentElement).toBe(document.body);
  });
});
