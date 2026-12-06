import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { useCardStore } from '@/stores/cardStore';
import { useGroupStore } from '@/stores/groupStore';

describe('App header', () => {
  beforeEach(() => {
    localStorage.clear();
    useCardStore.getState().clear();
    useGroupStore.getState().resetToDefault();
    window.history.replaceState(null, '', '/');
  });

  it('dismisses the views menu on an outside click', () => {
    render(<App />);

    const views = screen.getByRole('button', { name: /Views/ });
    fireEvent.click(views);
    expect(screen.getByRole('menu')).toBeTruthy();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('dismisses the views menu on Escape', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Views/ }));
    expect(screen.getByRole('menu')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
