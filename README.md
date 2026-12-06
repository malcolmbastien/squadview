# SquadView

An organizational mapping and visualization tool. Model how an organization is
structured — groups, teams, rituals, demand sources, delivery boards — and explore
the dependency network between them in two complementary views.

## What it does

- **Modeller** — a department tree on the left; select a group to see its items in a
  table grouped by category. Type-specific fields (team topology, ritual cadence,
  demand type, board/WIP) are editable in the item editor.
- **Graph** — a force-directed view with nested group boundaries, drag/pan/zoom,
  relationship type encoding, type icons and degree-based node sizing,
  zoom/fit/export toolbar, legend, filters, group collapse, node-to-node connection
  creation (Shift-drag), and a node details panel.
- **Views** (menu in the header):
  - **Flow** — trace a demand downstream through teams, rituals and boards, and upstream to its origin.
  - **Matrix** — groups as rows, the five categories as columns, drag cards between cells.
  - **Cadence** — rituals by frequency with the teams attending, connected boards/work items, and an app-styled ritual brief editor.
  - **Structure** — rearrange the group hierarchy.
- **Templates & import** — start from Team Topologies / Flight Levels / SAFe starters,
  import JSON, CSV, Jira or Azure DevOps exports, and export a JSON backup.
- **Undo/redo** (Ctrl/Cmd+Z) and impact previews before destructive changes.

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19 + TypeScript 5.9 (strict), Vite 8 |
| Styling | Tailwind CSS 4 (CSS-first `@theme`, class-based dark mode) |
| State | Zustand 5 + Immer (cards, groups, theme, plus node positions) |
| Graph | D3 + WebCola (`webcola`), lazy-loaded with the Graph view |
| Drag & drop | `@dnd-kit/core` (typed drop payloads) |
| Tests | Vitest 5 + React Testing Library (jsdom 27+) |
| Lint | ESLint 10 + typescript-eslint 8 |

## URLs & navigation

Views, selections and dialogs live in the URL, so browser Back/Forward work inside
the app:

```
/modeller[/group/:groupId]
/graph[/card/:cardId]
/flow[/demand/:cardId]
/matrix  /cadence[/ritual/:cardId]  /structure
?edit=<cardId>  ?new=<groupId>|<category>  ?settings=<groupId>
```

Links can be shared and reloaded. Static production hosts must rewrite unknown
paths to `index.html` (SPA fallback); Vite's dev server does this automatically.

## Development

```bash
npm install
npm run dev          # dev server
npm run build        # typecheck (tsc -b) + production bundle
npm run typecheck    # types only
npm run lint         # ESLint
npm run test         # Vitest (use `npx vitest run` for a single pass)
```

TypeScript path alias: `@/` → `src/`.

## Data model

Defined in `src/types/index.ts`:

- **Group** — user-defined, hierarchical (`parentId`, `order`, `color`, `icon`).
  Replaced the original fixed Strategic/Portfolio/Team "tier" model.
- **Card** — belongs to a group and a category
  (`SOURCES_OF_DEMAND`, `TEAMS_UNITS`, `RITUALS_MEETINGS`, `WORK_ITEMS`,
  `DELIVERY_BOARDS`), with a type (`DEMAND`, `TEAM`, `RITUAL`, `WORK_ITEM`,
  `WORK`) and optional type-specific metadata.
- **Connection** — links two cards with a `direction`, optional descriptive
  `type` and description. Self-loops are rejected; duplicate pairs
  (in either direction) are rejected by the store.

### Persistence

**Local-first:** everything is stored in the browser's `localStorage` — there is
no backend and no authentication. Keys: `squadview-data`, `squadview-groups`,
`squadview-theme`, `squadview-network-storage`. The **Reset** button in the header
restores the sample organization (groups + cards + connections). No environment
variables are needed to run the app.

Use the **download** button in the header to export a versioned JSON backup, and
the **upload** button to import one (with schema validation and a confirmation
step) — this is how you move a model between browsers or machines.

## Project structure

```
src/
├── components/        # Views (ArchitectView, NetworkView, HierarchyArchitect),
│                      # editors (ObjectModal, GroupSettingsPage), panels, Card
├── stores/            # Zustand stores (+ specs)
├── utils/             # networkMetrics
├── types/             # domain types
├── constants/         # category colors, labels, icons, sample data
├── test/              # Vitest setup (localStorage mock)
└── App.tsx            # shell, view switching, header search, modals
```

## Task tracking

This project uses [Task Master AI](https://www.npmjs.com/package/task-master-ai).
Tasks live in `.taskmaster/tasks/tasks.json`; the backlog and review notes are in
`.taskmaster/docs/`. See the "Task Management" section of `AGENTS.md` for the
workflow and commands.
