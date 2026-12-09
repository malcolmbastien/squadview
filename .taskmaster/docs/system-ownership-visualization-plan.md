# System ownership visualization — planning notes

> **Revision after implementation review.** The first implementation followed the
> workbench direction below (KPI strip, portfolio table, coverage heatmap, dependency
> map). In use it introduced too many analytics concepts that existed only in this
> screen. The chosen direction is now a **system-centric master-detail view**:
>
> - a searchable system list;
> - a profile for one system at a time;
> - a clear **Owner** section;
> - a separate **Used by** section for consuming teams;
> - a **What it supports** section for linked boards, demands, rituals and other work;
> - **Depends on** / **Required by** for system-to-system dependencies.
>
> The workbench concepts below are retained as background and possible future
> analytics, but the shipped view is the system-centric one.

## 1. Why revisit the current ownership lens

The current Ownership lens is a full bipartite map: every team on the left, every
system on the right, OWNS edges solid and USES edges dashed. It proves the model works,
but it does not help a user make decisions:

- It is **large and static**. With a realistic model the canvas is wider and taller than
  the viewport, so the user scrolls to compare things that should be side by side.
- It shows **connections, not conclusions**. The user can trace a line, but cannot see
  coverage, concentration, risk, ownership gaps, or team load at a glance.
- It has **no prioritisation**. A deprecated tool, a critical platform used by six
  teams, and a planned system with no consumers all look equally important.
- It does **not scale**. Every extra team and system adds another row/column and more
  crossing edges.
- The only interactions are filters and selection; there is no drill-down, comparison,
  or "what should I fix?" workflow.

The goal of the next version should be: **answer ownership questions in seconds, then
let the user drill into the evidence.**

## 2. Questions the visualization should answer

Ranked by likely user value:

1. Which systems have no accountable owner, or more than one?
2. Which systems are critical and widely consumed (high fan-in)?
3. Which teams own too much, especially too much high-criticality work?
4. Which teams consume systems they do not own (boundary crossings)?
5. Which external/vendor systems lack an internal accountable team?
6. Which systems have no consumers (shelfware) or are deprecated but still used?
7. Which systems depend on other systems, and where are the fragile chains or cycles?
8. How is ownership distributed across org units?
9. What changes if a team or system is removed or reassigned?
10. Which items should I review or fix first?

## 3. Design principles

1. **Insight first, graph second.** Lead with counts, risk badges, and sorted lists.
   Use a graph only for focused exploration.
2. **Compact by default.** Prefer DOM tables, heatmaps, and cards over a fixed-size SVG
   canvas. The view should use the full available height and scroll naturally.
3. **One primary question per mode.** Do not make one screen answer coverage,
   dependencies, and topology at the same time.
4. **Progressive disclosure.** Overview → filtered list → detail panel → open in Graph
   or Modeller.
5. **Every number is clickable.** A KPI such as "2 unowned" should filter the list to
   those two systems.
6. **Risk is explicit.** Unowned, multi-owner, high fan-in, deprecated-in-use, and team
   overload should be visible as labels, not inferred from colour alone.
7. **Read-only analytics.** The ownership view should not need physics or drag
   interactions. Editing stays in the existing editors.
8. **Accessible.** Tables with real headers, sortable buttons, labelled filters, keyboard
   row selection, and non-colour cues.

## 4. Options considered

| Option | Best for | Strengths | Weaknesses | Effort |
| --- | --- | --- | --- | --- |
| **A. Improved bipartite map** (current, with focus/hover) | Showing the whole ownership topology | Familiar; directly encodes OWNS/USES | Hairball at scale; poor insight density; large canvas | Low–medium |
| **B. System portfolio table** | Inventory, risk triage, sorting/filtering | Compact; scalable; easy to scan and sort; supports badges and actions | Less immediate "shape" of the organisation | Low |
| **C. Team × system heatmap** | Coverage and boundary crossings | Compact matrix; rows/columns can be grouped; good for "who uses what" | Wide with many systems; cells get small; needs sticky headers | Medium |
| **D. Portfolio scatter / risk quadrants** | Prioritising risk and criticality | Very high insight density; natural quadrants (critical & unowned, critical & widely used, shelfware, deprecated but used) | Needs good axis choices; labels can collide | Medium |
| **E. Treemap / sunburst** | Ownership concentration by org unit/team | Compact; shows proportion and hierarchy; good for "who owns the most" | System-level labels are hard; less actionable | Medium |
| **F. Dependency map** | System-to-system fragility | Surfaces chains, cycles, fan-in hotspots, single points of failure | Another graph; needs focused scope to stay readable | Medium–high |
| **G. Focused ego graph** | Exploring one system or team | Avoids the hairball; shows owner, consumers, dependencies in context | Not an overview; requires a selected node | Medium |
| **H. Sankey / flow diagram** | Usage flow from systems to consumers | Shows concentration of consumption | OWNS is one-to-one, so the ownership side is weak; overkill for the question | Medium |
| **I. Insight cards / narrative findings** | "What should I fix?" | Immediate, plain-language, actionable | Not a visualization on its own; needs supporting evidence | Low |

### Recommendation

Do **not** make the full bipartite map the default. Replace it with an **Ownership
workbench**:

- **Insight strip** at the top (clickable KPIs and risk findings).
- **Primary mode: System portfolio table** (default), sortable and filterable.
- **Secondary mode: Coverage heatmap** (teams × systems) for ownership/usage coverage.
- **Tertiary mode: Dependency map** and **focused ownership map** for exploration.
- **Detail panel** for the selected system or team, with owner, consumers, dependencies,
  health findings, and links to Graph/Modeller.

This keeps the useful parts of the existing model while removing the hairball.

## 5. Recommended experience

### 5.1 Wireframe

```text
+--------------------------------------------------------------------------------------+
| Ownership     [Search systems or teams...]                                           |
|               [Org group v] [Type v] [Scope v] [Criticality v] [Risk v] [Reset]      |
+--------------------------------------------------------------------------------------+
| [Coverage 83%] [Unowned 2] [Multi-owner 1] [High fan-in 3] [Team overload 1]         |
|  click a card to filter the list                                                     |
+---------------------------------------------------------+----------------------------+
| [Portfolio] [Coverage] [Dependencies] [Map]             |  Delivery Platform         |
|                                                         |  Platform · Internal       |
| System               Owner            Crit  Consumers   |  Criticality: High         |
| -------------------  ---------------  ----  ----------  |  Lifecycle: Active         |
| Delivery Platform    API Platform     High  3           |  Owner: API Platform Team  |
| Customer Data Plat.  API Platform     High  2           |  Consumers: Web, Sales Ops |
| Identity Service     API Platform     High  1           |  Depends on: CDP           |
| CRM Platform         Sales Ops        High  1           |  Used by: Sales Ops        |
| Analytics Warehouse  Data & Insights  Med   2           |  Risks: high fan-in        |
| ...                                                     |  [Open in Graph] [Edit]    |
+---------------------------------------------------------+----------------------------+
```

### 5.2 Insight strip

Five to seven compact cards, each a filter shortcut:

- **Coverage**: % of internal systems with exactly one owner.
- **Unowned**: internal systems with zero owners.
- **Multi-owner**: systems with more than one OWNS edge.
- **High fan-in**: systems used by 3+ teams.
- **Team overload**: teams owning more than 3 systems.
- **Deprecated in use**: deprecated systems with at least one consumer.
- **External unowned**: external systems without an accountable team.

Each card shows a count and a short label; clicking filters the portfolio and
coverage modes. Use warning/error colours plus text and icons.

### 5.3 Mode 1 — System portfolio (default)

A dense table, one row per system, grouped by owner team or org unit.

Columns (configurable, sensible defaults):

- System name + type icon + lifecycle badge
- Owner team (avatar/initials)
- Org group
- Scope (internal/external)
- Criticality
- Consumer team count
- Dependency fan-in / fan-out
- Risk badges (unowned, multi-owner, high fan-in, deprecated in use, external unowned)
- Last action / "Open" affordance

Sorting defaults to **risk first**, then criticality, then consumer count. Filters are
the same as the insight strip. Row selection opens the detail panel; double-click or an
action opens the system editor.

Why this should be primary: it is compact, scales to many systems, and directly answers
"what needs attention?".

### 5.4 Mode 2 — Coverage heatmap

A team × system matrix, but optimised for density and reading:

- Rows: teams grouped by org unit (collapsible).
- Columns: systems grouped by type or owner (collapsible).
- Cells: `OWNER` (solid, strongest), `USES` (lighter), blank.
- Sticky row and column headers.
- Row summary: owned count, consumed count, overload badge.
- Column summary: owner initials, consumer count, criticality, risk badge.
- Hover highlights the row and column; click selects the team or system.
- Filter chips reduce rows/columns rather than leaving empty space.
- Optional "transpose" switch for system × team.

This mode answers coverage and boundary crossings better than the graph.

### 5.5 Mode 3 — Dependency map

A focused, layered graph of systems only:

- Nodes sized by dependency fan-in, coloured by owner team (or risk mode).
- Edges are `DEPENDS_ON`, directed upstream/downstream.
- Unowned systems get a dashed outline; critical systems get a badge.
- Highlight cycles and long chains.
- Filter to a selected system's upstream/downstream neighbourhood.
- Summary cards: most depended-on system, deepest chain, cycle count.

This is the right place for graph visualisation; it avoids mixing teams and systems in
one hairball.

### 5.6 Mode 4 — Focused ownership map

An ego network for the selected system or team:

- Centre: selected system or team.
- First ring: owner and consumers (or owned systems and used systems).
- Second ring: dependencies only when requested.
- No full-model graph; the user starts from a list or KPI.
- Clicking a node moves the focus; breadcrumb to go back.

This preserves the useful "map" feel without rendering every team and system at once.

### 5.7 Detail panel

For a selected system:

- Owner, scope, type, lifecycle, criticality, vendor, boundary.
- Consumer teams (with count), grouped by org unit.
- Dependencies in/out with fan-in/out.
- Health findings and suggested actions.
- "Open in Graph" and "Edit system".

For a selected team:

- Owned systems, weighted load, criticality mix.
- Systems used but not owned (boundary crossings).
- Overload and ownership-gap badges.
- "Filter portfolio to this team".

### 5.8 Optional visual summary

If a hero chart is wanted above the table, prefer a **risk scatter** over a treemap:

- X: consumer team count (or dependency fan-in).
- Y: criticality (low/medium/high) or a composite risk score.
- Size: dependency fan-in.
- Colour: lifecycle or scope, with shape/badge for risk.
- Quadrants: "critical & widely used", "critical & unowned", "deprecated but used",
  "shelfware".

A treemap is a good second choice for "ownership concentration by org unit", but it is
less actionable than the scatter.

## 6. Insight catalogue

These can be computed from the existing cards and connections; no schema change is
required for the first three phases.

| Insight | Definition | Default severity |
| --- | --- | --- |
| Internal ownership coverage | Internal systems with exactly one OWNS / all internal systems | KPI |
| Unowned internal system | Internal system with zero owner teams | Error |
| Multi-owner system | System with more than one owner team | Error |
| External unowned | External system with zero accountable teams | Warning |
| Orphan system | System with zero consumer teams | Warning |
| High fan-in | System with 3+ consumer teams | Warning |
| Critical high fan-in | High-criticality system with 3+ consumers | Warning/error |
| Deprecated in use | Deprecated system with at least one consumer | Warning |
| Team overload | Team owning more than 3 systems | Warning |
| Weighted team load | Sum of owned system weights (low=1, medium=2, high=3) | KPI/optional |
| Boundary crossing | Team USES a system it does not own | Info |
| Dependency fan-in/out | Count of DEPENDS_ON edges in/out | Info |
| Dependency cycle | Cycle in the system dependency graph | Error |
| Unused critical system | High-criticality system with zero consumers | Info/warning |
| Vendor concentration | Number of external systems per vendor | Info |

### Composite risk score (optional)

For default sorting, a transparent points score is enough:

- unowned internal: +5
- multi-owner: +5
- external unowned: +3
- deprecated in use: +3
- high fan-in: +2
- critical high fan-in: +2
- dependency cycle: +4
- team overload: +2 (applied to the team, not the system)

Show the contributing badges so the score is explainable, not a black box.

## 7. Visual encoding rules

- **Criticality**: text label + icon/colour; never colour alone.
- **Lifecycle**: badge; deprecated rows get a muted style and a warning badge when used.
- **Scope**: internal/external badge; external systems use a dashed outline or vendor
  label.
- **Ownership**: owner avatar/initials, not just a line.
- **Risk**: badges with text; red for errors, amber for warnings, blue/grey for info.
- **Fan-in**: numeric count plus a small bar or dot scale.
- **Team load**: count plus stacked criticality bar (low/medium/high).
- **Dependencies**: arrows in the dependency mode; counts in tables.

Avoid:

- Encoding more than two variables with colour.
- Reusing the group colour for ownership (group membership is location, not
  accountability).
- Giant legends; put explanations in the detail panel or an info tooltip.

## 8. Interaction model

- **Filter**: org group, team, system type, scope, criticality, lifecycle, risk flag;
  free-text search.
- **Sort**: risk, criticality, consumers, fan-in, name, owner, lifecycle.
- **Group**: owner team, org group, type, lifecycle, risk.
- **Select**: row/cell/node → detail panel.
- **Cross-highlight**: hover a team row highlights its systems; hover a system highlights
  its consumers.
- **Drill-down**: KPI card → filtered list → detail → open in Graph/Modeller.
- **Reset**: one clear "Clear filters" action.
- **State**: keep filters in component state for v1; consider route query params later
  for shareable/back-button state.

The view is read-only. Editing remains in the existing ObjectModal and Graph. This is
intentional: it keeps the analytics screen fast and predictable.

## 9. Data and utility needs

### Reuse

- `src/utils/systemOwnership.ts` for owner/consumer/system lookups.
- `src/utils/modelHealth.ts` for existing ownership findings.
- `src/utils/relationshipSemantics.ts` for labels.

### Add

A pure `ownershipInsights` utility that returns a single view model:

```ts
interface OwnershipInsights {
  systems: SystemSummary[];
  teams: TeamSummary[];
  dependencies: DependencySummary[];
  kpis: OwnershipKpi[];
  findings: OwnershipFinding[];
  coverageByGroup: CoverageSummary[];
}
```

This keeps calculations testable and stops the component from re-deriving counts in
several places.

### Data questions to settle

- Does "consumer" mean only team cards, or any card with a USES edge? Recommendation:
  count team consumers for ownership insights, and optionally show other consumers in
  the detail panel.
- Are external systems included in coverage? Recommendation: separate internal coverage
  from external accountability.
- Is a team's load based on count or weighted criticality? Recommendation: show both;
  use count for the overload rule and weighted load as a secondary signal.
- Should `USES` from a team to its own system count as consumption? Yes, but do not count
  it as a boundary crossing.

## 10. Phased delivery

### Phase 1 — Insight foundation (recommended first)

- Build `ownershipInsights` utility and tests.
- Replace the current lens shell with the insight strip + portfolio table + detail panel.
- Add filters, sorting, grouping, search, and empty states.
- Remove the full bipartite canvas from the default path (keep a Map mode for later).

Outcome: a compact, useful screen even with many systems.

### Phase 2 — Coverage heatmap

- Team × system matrix with sticky headers, grouping, row/column summaries, hover
  highlighting, and transpose.
- Sync selection with the detail panel and insight filters.
- Add org-unit coverage bars.

Outcome: coverage and boundary crossings become obvious.

### Phase 3 — Visual exploration

- Portfolio scatter/risk quadrants.
- Dependency map with cycles and fan-in.
- Focused ownership map for a selected system/team.
- Cross-links to Graph and Modeller.

Outcome: visual insight without the hairball.

### Phase 4 — Polish

- URL state for filters and selection.
- Export/print of the portfolio and coverage views.
- Performance work (pagination/virtualisation) for large models.
- Accessibility review and keyboard navigation.
- Responsive layouts for narrow screens.

## 11. Testing strategy

- Unit tests for every insight definition (coverage, unowned, multi-owner, fan-in,
  boundary crossings, deprecated in use, team load, dependency cycles).
- Utility tests for grouping/sorting and for counting team vs non-team consumers.
- Component tests for:
  - KPI cards filtering the portfolio,
  - sorting and grouping,
  - empty states and zero-data cases,
  - selection syncing between table/heatmap/detail,
  - keyboard selection and labelled controls.
- Performance smoke test with 100+ systems and 50+ teams; paginate or virtualise if
  needed.

## 12. Open questions

1. Should the portfolio default to grouping by owner team, org unit, or risk?
2. Which KPI set is most useful for the first release: coverage, unowned, multi-owner,
   high fan-in, team overload, deprecated-in-use, external unowned?
3. Should external systems appear in the same portfolio as internal systems, or a
   separate tab?
4. Is the risk score useful, or is a simple "risk badges + sort by severity" enough?
5. Do we need ownership review dates / last-reviewed metadata? Not currently modelled;
   likely out of scope for v1.
6. Should the coverage heatmap include non-team consumers (boards, demands) or only
   teams?
7. Do we keep the existing bipartite map as an optional "Map" mode, or remove it
   entirely? Recommendation: keep a focused map, not the full model.

## 13. Recommendation

Replace the current full-model bipartite lens with a compact **Ownership workbench**:

1. Insight strip with clickable risk/coverage KPIs.
2. System portfolio table as the default, sorted by risk and criticality.
3. Coverage heatmap as the second mode.
4. Dependency map and focused ownership map as exploration modes.
5. Detail panel for evidence and actions.

This gives the user conclusions first, supports many teams/systems without a giant
canvas, and keeps the ownership model's strongest ideas: one accountable team, many
consumers, and explicit system dependencies.
