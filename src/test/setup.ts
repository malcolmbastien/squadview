import { vi } from 'vitest';

// Faithful Map-backed localStorage mock. The previous vi.fn() stubs returned
// undefined where the real API returns null, which broke hydrate() paths.
const backing = new Map<string, string>();

export const localStorageMock = {
  getItem: vi.fn((key: string) => backing.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => {
    backing.set(key, String(value));
  }),
  removeItem: vi.fn((key: string) => {
    backing.delete(key);
  }),
  clear: vi.fn(() => backing.clear()),
  key: vi.fn((index: number) => Array.from(backing.keys())[index] ?? null),
  get length() {
    return backing.size;
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// jsdom lacks these SVG/layout APIs that the graph view relies on.
Object.defineProperty(globalThis, 'ResizeObserver', {
  value: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  writable: true,
});

if (typeof SVGElement !== 'undefined') {
  Object.defineProperty(SVGElement.prototype, 'getBBox', {
    value: () => ({ x: 0, y: 0, width: 80, height: 14 }),
    writable: true,
  });
  Object.defineProperty(SVGElement.prototype, 'getComputedTextLength', {
    value: () => 80,
    writable: true,
  });
}
