# SquadView — Product & Code Review

**Date:** 2026-11-26 · **Last commit before review:** 2026-02-11 (fb1aff3, ~9.5 months)
**Scope:** full `src/` read, runtime smoke test in browser, dependency/build/test audit.
**Actionable output:** Task Master tasks 36–50 (created from this review).

---

## 1. Product review

**What SquadView is today:** a local-only organizational mapper with two views — a
"Modeller" (ArchitectView: group tree + category columns, drag & drop cards) and a
"Graph" (WebColaView: force-directed layout with group boundaries). All data lives in
`localStorage`; there is no backend, no collaboration, no export.

**Runtime smoke test (dev server, fresh profile):** app boots with **zero console
errors** in both views; sample data seeds correctly; graph renders ~47 SVG elements
(nodes + group boundaries); both views switch cleanly. The fundamentals work.

**Product gaps vs the PRD (`.taskmaster/docs/prd.txt`, Jan 2025):**

| PRD item | Status |
|---|---|
| 3×4 tier/category matrix | ❌ Product evolved: hierarchical user-defined Groups replaced fixed tiers; the app boots into an "Enterprise Manager / Departments" explorer that the PRD never describes |
| Persistent storage / realtime sync ("MVP must-have") | ❌ `localStorage` only; `src/services/` and `src/hooks/` are empty; a `firebase-debug.log` at repo root is the only trace of an abandoned backend experiment |
| Network Dynamics metrics panel ("MVP must-have") | ⚠️ **Built but never mounted** — `NetworkDynamicsPanel.tsx` (330 lines) + `networkMetrics.ts` are imported by nothing |
| 4 view modes + LOOSE/TENSE toggle | ❌ Types exist (`NetworkViewMode`, `ForceScale`) but are used nowhere |
| "SYSTEM LIVE" indicator | ❌ Absent (nothing live to indicate) |
| Connection type/strength; team/ritual metadata fields | ⚠️ In the type system, absent from sample data and mostly absent from UI |
| Bidirectional connections via inverse pairs | ⚠️ Replaced by a single record + `direction` enum — a reasonable design change, but undocumented |

**Product verdict:** the core mapping experience is real and works, but the PRD and
the product have diverged, several advertised MVP features are half-built (components
exist but are disconnected), and single-browser `localStorage` persistence limits the
stated audience (enterprises modeling across teams). Decide deliberately: local-first
tool (then invest in export/import + robustness) or collaborative platform (then the
backend decision, task 25, is the gating item).

## 2. Health check (all run 2026-11-26)

| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ clean |
| `eslint .` | ✅ clean |
| `vitest run` | ✅ 8/8 pass — but **only one test file** (`cardStore.spec.ts`) for ~8.9k lines |
| `vite build` | ✅ builds; ⚠️ single **718 KB JS chunk (227 KB gzip)** — Vite warns; d3/webcola load even if you never open the Graph view |
| Dependencies | ⚠️ 9 months stale: ESLint 9→10, Vite 7→8, vitest 4→5, Tailwind 3→4, TS 5.9→7, React 19.3 minor |
| Security | ⚠️ `.env` was **committed to git** (placeholders only — no real leak; now untracked) |
| Runtime | ✅ zero console errors across both views |

## 3. Top findings

### Bugs — user-visible
1. **Deleting all cards bricks the app** — `App.tsx:109` shows a permanent fake
   "Loading network data…" screen when `cards.size === 0`.
2. **Enter key in the card editor reloads the page** — `ObjectModal.tsx:350` form has
   no `onSubmit` and the Save button is outside it; native form submission fires.
3. **Group deletion leaves ghost groups** — `groupStore.deleteGroup` (L259) deletes
   only direct children; grandchildren survive with dangling `parentId` and haunt
   `OrganizationSummary` forever. `GroupSettingsPage` pre-sweeps cards from the UI
   because the store can't be trusted to.
4. **Graph view degrades on use** — `stroke-solid` is not a real SVG attribute
   (`WebColaView:438`, so dashed group borders never render); the first node hover
   resets every node border to `#fff`, destroying category colors; `layoutKey`
   includes `isDarkMode` and card **titles**, so renaming a card or toggling theme
   tears down the layout and re-randomizes positions.
5. **Same category, different colors per view** — Modeller uses tailwind
   `category-*` (e.g. Teams = purple `#8b5cf6`), Graph uses `CATEGORY_COLORS`
   (Teams = teal `#14b8a6`).
6. **`squadview-groups` is never written on first load** — groups exist only in
   memory until the first edit, while cards persist immediately; corrupt theme JSON
   (`themeStore:58` unguarded `JSON.parse`) crashes startup; `cardStore.hydrate`
   leaves `createdAt/updatedAt` as strings (groupStore does it correctly).
7. **Group settings form races** — component not keyed by `groupId` + a 300 ms
   cleanup timeout in App can show group A's fields while saving group B; the
   "Group Type" field is never loaded or saved (fake UI); header search is
   `readOnly` with `value=""` (fake UI).
8. **Drag-drop ID parsing is fragile** — `ArchitectView:74` `overId.startsWith(group.id)`
   mis-resolves when one group id is a prefix of another.

### Bugs — logic
9. **All network metrics are wrong for this data model** —
   `networkMetrics.buildAdjacencyList` builds a *directed* graph while the default
   connection is `BIDIRECTIONAL`; clustering/avgPath/criticality misrepresent the
   org. Plus O(n²) `queue.shift()` BFS and disconnected-graph inconsistency between
   avgPath and criticality.
10. **Dead layout code in WebColaView** — per-link `length` is silently overwritten by
    `symmetricDiffLinkLengths()` (verified against webcola source); the "explicitly
    set" comment is false.

### Dead code / waste
11. **An entire second card editor ships dead** — `CardDrawer.tsx` (557 lines), never
    imported; plus unreachable `GroupManager` fallback in `ArchitectView`.
12. **5 unused multi-MB runtime deps** — `cytoscape`, `cytoscape-cola`,
    `cytoscape-cose-bilkent`, `cytoscape-elk`, `elkjs` (zero imports; only `.d.ts`
    stubs remain), plus `@dnd-kit/sortable` + `@dnd-kit/utilities` unused
    (`@dnd-kit/core` is used), `@types/webcola` misplaced in `dependencies`.
13. **Orphans** — `NetworkDynamicsPanel` (never rendered), `networkStore` (never
    imported — it was clearly *meant* to persist node positions), `migration.ts`
    (never run; would corrupt data if it did), `DEFAULT_GROUPS` (stale tier-system
    relic), `TIER_COLORS`/`CARD_TYPE_COLORS`/`CATEGORIES` exports, ~90 lines of dead
    CSS, `App.css`, `react.svg`, duplicate font loading, `firebase-debug.log`.

### Performance
14. **Synchronous force layout thrash** — `updateLinks` computes `getIntersect` 12×
    per link per tick + `getBBox()` per label, across 300 synchronous iterations.
15. **Whole-store subscriptions everywhere** — `ObjectModal`, `GroupSettingsPage`,
    `HierarchyNode`, App — re-render on every store change; connection descriptions
    write to the store **per keystroke**. O(n²) `Array.find` inside D3 accessors and
    `OrganizationSummary` stats.

### Foundations
16. **README is the untouched Vite template**; PRD (see §1) describes a different
    product than the one built; AGENTS.md tech-stack section drifted (now partially
    corrected — see §5).
17. **Test coverage ~1 file**; the test `localStorage` mock returns `undefined`
    instead of `null`, so hydrate paths aren't faithfully exercised.
18. **ErrorBoundary wraps only the modals** — the imperative D3/webcola code, the
    most crash-prone code in the app, is unprotected; `buildTree` is copy-pasted 3×.

## 4. What is genuinely good

- Strict TypeScript passes clean; lint passes clean; zero `any`-sprawl except two
  eslint-disabled `drag as any`.
- Zustand + Immer store design is sound; cycle prevention (`isDescendantOf`) exists.
- The Group system (user-defined hierarchy with colors/icons) is a real evolution
  beyond the PRD's fixed tiers, and the nested-boundary rendering in the Graph view
  is a nice piece of work.
- Runtime is error-free; sample data boots the app into a demo-able state.
- No TODO/FIXME debt markers; only 8 `console.error`s, all justified.

## 5. Changes made during this review (setup + hygiene)

1. **Task Master AI set up and verified end-to-end**: MCP server (already in
   `opencode.jsonc`) confirmed working; CLI pinned as devDependency
   (`task-master-ai@^0.43.1`, so `npx` in MCP config resolves locally);
   `config.json` project name corrected `Task Master` → `SquadView`.
2. **Task list synced with reality** (was 11 "pending" tasks describing work that
   shipped in Jan/Feb): 23, 24 cancelled (superseded foundation tasks); 26–33 marked
   done (verified shipped: modals, graph view, header/dark mode); 11 stale subtasks
   of done parents 34/35 marked done. Remaining truthful state: **10 done,
   2 cancelled, 1 pending** (task 25 — the backend decision, still genuinely unshipped).
3. **Repaired corrupted `tasks.json` subtasks** — hand-authored float ids (`34.1`)
   and literal `"parentId": "undefined"` made subtasks un-updatable by both CLI and
   MCP; restored to Task Master's native format (integer ids, no parentId).
4. **Removed stale `.taskmaster/tasks/task_24.json`** (a leftover snapshot describing
   work that actually shipped in fb1aff3; contradicted `tasks.json`).
5. **Untracked `.env`** from git (placeholders only) and added it to `.gitignore`.
6. **AGENTS.md updated**: added Task Management section (workflow rules + commands);
   corrected the Environment Variables section (the app needs **no** env vars —
   those keys are Task Master providers only); updated the tier→group color rule.
7. **Created tasks 36–50** from this review — the improvement backlog.

## 6. Recommended order of attack

| Priority | Tasks | Why first |
|---|---|---|
| 1 | 36, 37, 38, 39 | User-visible correctness bugs (persistence, deletion, modal, graph) |
| 2 | 46 | Tests lock in the fixes above and cover the hierarchy logic that tasks 37/44 touch |
| 3 | 40, 41, 43, 44, 45 | Metrics correctness → wire the metrics panel; perf + consistency |
| 4 | 42, 47, 48 | Cleanup, docs, and the implement-or-cut decisions |
| 5 | 49, 50, 25 | Upgrades, refactors, and the big product decision (backend vs local-first) |

---

## 7. Implementation outcome (2026-11-27)

All review tasks are implemented; Task Master now reports **26 done, 3 cancelled,
0 pending**. Cancelled: 23/24 (superseded bootstrap tasks), 25 (backend — the user
chose local-first).

**Delivered:**
- **Bugs fixed:** empty-workspace brick, Enter-key form reload, recursive group
  deletion (caught a missing self-delete via a new test), dark-mode/title-driven
  layout restarts, invalid `stroke-solid`, hover stroke-color loss, search (was a
  readOnly placeholder), Group Type fake field, stale group-settings form race,
  per-keystroke connection-description writes, drop-target string parsing (real
  DnD wiring added with typed payloads), undirected network metrics, edge-key
  collisions, first-load group persistence, Date revival, corrupt-theme guard.
- **Product gaps closed:** Network Dynamics panel is now mounted and restyled in
  Tailwind; connection type/strength are editable; LOOSE/TENSE, the four unused
  visualization modes and SYSTEM LIVE were deliberately cut per user decision and
  the PRD updated to match the product as built.
- **Local-first portability:** versioned JSON export/import with schema validation
  and a confirmation dialog (new task 51).
- **Cleanup:** 557-line dead CardDrawer, entire orphaned GroupManager folder,
  migration.ts, five unused heavy deps (cytoscape stack + elkjs), unused dnd-kit
  packages, dead constants/store methods/CSS, template README replaced.
- **Performance:** initial JS chunk 718 KB → ~371 KB (110 KB gzip) by lazy-loading
  the graph; intersection math now computed once per link per tick; Map lookups
  replace O(n²) `find` calls; whole-store subscriptions narrowed to selectors;
  dragged node positions persist via the previously-unused networkStore.
- **Tests:** 1 file / 8 tests → 6 files / 25 tests, with a faithful localStorage
  mock. Coverage includes group hierarchy/cascade, metrics, portability, modal
  form submission and ErrorBoundary.
- **Toolchain:** Vite 8, ESLint 10, Vitest 5, Tailwind 4 (CSS-first config), jsdom
  31, globals 17, React 19.3, @types/node 26. TypeScript stays at 5.9: TS 7 is
  blocked because typescript-eslint 8's peer range is `<6.1` (documented in
  AGENTS.md). The broken `typecheck` script (`tsc --noEmit` on a references-only
  root config, which checked nothing) was fixed to `tsc -b --noEmit`.

**Final verification:** `npm run build`, `npm run lint`, `npx vitest run` (25/25)
all pass; browser smoke test of both views, search, dark mode and the metrics
panel reports zero console errors.
