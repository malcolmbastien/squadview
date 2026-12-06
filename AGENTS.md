# SquadView - Agent Guidelines

## Project Overview

SquadView is a local-first organizational mapping tool built with React/TypeScript. It provides two perspectives: the "Modeller" (group hierarchy + categorized items with drag-and-drop) and the "Graph" (force-directed network with group boundaries and live topology metrics). Data is persisted to localStorage; there is no backend.

## Tech Stack

- **Framework**: React 19 + strict TypeScript 5.9 (TS 7 is blocked: typescript-eslint 8 peer requires `<6.1`)
- **State Management**: Zustand 5 with Immer (cards, groups, theme, node positions)
- **Styling**: Tailwind CSS 4 (CSS-first `@theme` in `src/index.css`, class-based dark mode)
- **Visualization**: D3 + WebCola (`webcola`), loaded in a lazy chunk with the Graph view
- **Drag & Drop**: `@dnd-kit/core` with typed structured drop payloads
- **Build Tool**: Vite 8
- **Testing**: Vitest 5 + React Testing Library (jsdom)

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

# Task Master AI (task tracking) — the CLI is also available globally as `task-master`
npx task-master list
npx task-master next
```

## Task Management (Task Master AI)

This project uses [Task Master AI](https://www.npmjs.com/package/task-master-ai) for task tracking. Task state lives in `.taskmaster/` (committed to the repo, except `.env`-style secrets) and is managed via the `task-master` CLI or the `task-master-ai` MCP server (already configured in `opencode.jsonc`).

Common commands:

```bash
npx task-master next                    # Find the next actionable task
npx task-master list                    # Show all tasks
npx task-master add-task --title="..." --description="..."   # Add a task
npx task-master set-status --id=12 --status=done             # Update status
npx task-master parse-prd .taskmaster/docs/prd.txt           # Regenerate tasks from PRD
```

Agent workflow rules:

1. Before starting non-trivial work, check the next actionable task (`npx task-master next`) and prefer the highest-priority, non-blocked task.
2. Keep task statuses in sync with reality: `in-progress` while working, `done` when shipped.
3. Record discovered bugs and improvement opportunities as tasks rather than leaving them in comments or chat.
4. Do not hand-edit `.taskmaster/tasks/tasks.json`; use the CLI or MCP tools.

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
2. **Group Colors**: Groups are user-defined and carry their own colors (the old fixed Strategic/Portfolio/Team tiers were replaced by the Group system in `src/types/index.ts`)
3. **No Self-Loops**: Validate connections don't connect card to itself
4. **Type Safety**: Use strict typing for Card types (DEMAND, TEAM, RITUAL, WORK)

## Environment Variables

The application itself requires **no environment variables** — all data is persisted to the browser's `localStorage`.

`.env` is reserved for **Task Master AI** model provider keys only (optional — Task Master is already configured in `.taskmaster/config.json` to use local CLI providers). Copy `.env.example` to `.env` only if you switch Task Master to a hosted API provider:

```bash
# Optional — Task Master AI providers only, not used by the app
ANTHROPIC_API_KEY=sk-ant-api03-...
OPENAI_API_KEY=sk-proj-...
GOOGLE_API_KEY=...
```
