# SquadView - Agent Guidelines

## Project Overview

SquadView is an organizational mapping and visualization platform built with React/TypeScript. It provides dual perspectives: a structured "Architect" view (3x4 matrix) and a dynamic "Network" view (force-directed graph).

## Tech Stack

- **Framework**: React 18+ with TypeScript
- **State Management**: Zustand (preferred) or Redux Toolkit
- **Styling**: Tailwind CSS
- **Visualization**: D3.js or react-force-graph
- **Drag & Drop**: @dnd-kit/core or react-beautiful-dnd
- **Build Tool**: Vite (recommended) or Create React App
- **Testing**: Vitest + React Testing Library

## Build Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Run all tests
npm run test

# Run single test file
npm run test -- path/to/test.spec.ts

# Run tests in watch mode
npm run test -- --watch

# Run type checking
npm run typecheck

# Run linting
npm run lint

# Fix linting issues
npm run lint -- --fix
```

## Code Style Guidelines

### TypeScript

- Use strict mode (`strict: true` in tsconfig.json)
- Prefer `interface` over `type` for object definitions
- Use explicit return types on public functions
- Avoid `any`; use `unknown` with type guards
- Use optional chaining (`?.`) and nullish coalescing (`??`)

### Naming Conventions

- **Components**: PascalCase (e.g., `Card.tsx`, `NetworkView.tsx`)
- **Hooks**: camelCase starting with `use` (e.g., `useCardStore.ts`)
- **Types/Interfaces**: PascalCase (e.g., `Card`, `ConnectionType`)
- **Enums**: PascalCase, members UPPER_SNAKE_CASE
- **Constants**: UPPER_SNAPE_CASE for true constants
- **Files**: camelCase for utilities, PascalCase for components

### Imports

```typescript
// Order: React/External → Internal → Types/Constants
import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';

import { Card } from '@/components/Card';
import { useCardStore } from '@/hooks/useCardStore';

import type { Card as CardType, Tier } from '@/types';
import { GOVERNANCE_TIERS } from '@/constants';
```

### Component Structure

```typescript
// 1. Imports
// 2. Types (if not in separate file)
interface Props {
  card: Card;
  onEdit?: (id: string) => void;
}

// 3. Component
export function CardComponent({ card, onEdit }: Props) {
  // Hooks first
  const store = useCardStore();
  
  // Callbacks
  const handleClick = useCallback(() => {
    onEdit?.(card.id);
  }, [card.id, onEdit]);
  
  // Render
  return (
    <div className="card" onClick={handleClick}>
      {/* JSX */}
    </div>
  );
}
```

### State Management (Zustand)

```typescript
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

interface CardState {
  cards: Map<string, Card>;
  addCard: (card: Card) => void;
  updateCard: (id: string, updates: Partial<Card>) => void;
}

export const useCardStore = create<CardState>()(
  immer((set) => ({
    cards: new Map(),
    addCard: (card) =>
      set((state) => {
        state.cards.set(card.id, card);
      }),
    updateCard: (id, updates) =>
      set((state) => {
        const card = state.cards.get(id);
        if (card) Object.assign(card, updates);
      }),
  }))
);
```

### Error Handling

- Use try/catch for async operations
- Return Result types for operations that can fail:

```typescript
type Result<T, E = Error> = 
  | { success: true; data: T }
  | { success: false; error: E };

async function fetchCards(): Promise<Result<Card[]>> {
  try {
    const response = await api.get('/cards');
    return { success: true, data: response.data };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}
```

### Styling (Tailwind)

- Use semantic class ordering: Layout → Box Model → Visual → Typography
- Extract repeated patterns to component classes
- Use CSS variables for theme colors (supports dark mode)

```tsx
// Good: Ordered logically
<div className="flex items-center p-4 border-l-4 border-red-500 bg-white shadow-sm">

// Bad: Random order
<div className="shadow-sm p-4 flex bg-white border-red-500 border-l-4 items-center">
```

### Testing

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

describe('Card', () => {
  it('renders card title', () => {
    render(<Card title="Test Card" type="TEAM" />);
    expect(screen.getByText('Test Card')).toBeInTheDocument();
  });

  it('calls onEdit when clicked', () => {
    const onEdit = vi.fn();
    render(<Card title="Test" type="TEAM" onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onEdit).toHaveBeenCalled();
  });
});
```

## Project Structure

```
src/
├── components/          # React components
│   ├── Card/
│   ├── NetworkView/
│   └── ui/             # Generic UI components
├── hooks/              # Custom React hooks
├── stores/             # Zustand stores
├── types/              # TypeScript types
├── constants/          # Constants & enums
├── utils/              # Utility functions
├── services/           # API services
└── styles/             # Global styles
```

## Domain-Specific Rules

1. **Bidirectional Connections**: Always create inverse relationships automatically
2. **Tier Colors**: Strategic (Red/Orange), Portfolio (Purple), Team (Teal)
3. **No Self-Loops**: Validate connections don't connect card to itself
4. **Type Safety**: Use strict typing for Card types (DEMAND, TEAM, RITUAL, WORK)

## Environment Variables

Copy `.env.example` to `.env` and fill in required values:

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-api03-...

# Optional
PERPLEXITY_API_KEY=pplx-...
OPENAI_API_KEY=sk-proj-...
```
