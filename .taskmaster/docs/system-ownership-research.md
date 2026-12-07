# Systems, ownership, and team/system interaction — research and implementation options

## The gap in SquadView today

SquadView models the organization as:

- groups (organizational units, nested),
- cards in five categories: sources of demand, teams/units, rituals/meetings, work
  item types, delivery boards,
- typed connections between cards: MANAGES, HOSTS, INFORMS, DEPENDS_ON,
- lenses over that model: Modeller (structure), Graph (network), Flow (demand
  trace), Matrix (group × category), Cadence (rituals).

What is missing is a first-class concept of a **system** — a platform, application,
data store, external service, or tool — and the two relationships that matter for
organization design:

1. **Ownership** — which team is accountable for a system.
2. **Interaction** — which teams use, provide, or depend on that system.

Delivery boards and work item types describe work systems, not technology or product
systems, so reusing them would conflate two different things. The current model can
say “this team depends on that board”, but it cannot answer “who owns this platform?”,
“which teams consume it?”, or “which systems have no owner?”.

## What the research says

### 1. Single accountable ownership is a core organizational-design principle

Team Topologies argues that every running service, application, or subsystem should
have one owning team with enough cognitive capacity to build and operate it. Platform
teams provide internal products/services that stream-aligned teams consume
self-service; platform ownership is a long-lived responsibility, not a project. The
important split is **ownership** versus **consumption**: one team owns, many teams may
use. Clear ownership reduces cognitive load and avoids the “everyone owns it” failure
mode.

- Team Topologies key concepts — https://teamtopologies.com/key-concepts
- Team Interaction Modeling — https://teamtopologies.com/key-concepts-content/team-interaction-modeling-with-team-topologies
- Platform-as-a-Product — https://teamtopologies.com/videos-slides/what-is-platform-as-a-product-clues-from-team-topologies
- Single-team service ownership — https://atlassian.com/devops/frameworks/team-topologies

### 2. Ownership maps connect teams to the systems and components they own

Architecture ownership maps make the team-to-component relationship explicit and
often overlay interaction modes (collaboration, X-as-a-Service, facilitation). Tools
such as Archyl and Roadie visualize owners as nodes and ownership/dependency edges as
connections; the useful questions are “who owns this?”, “what depends on it?”, “which
ownership is missing?”, and “which team is overloaded?”. Ownership maps are most
valuable when they include both ownership and consumption, not just one.

- Architecture Ownership Map in Team Topologies — https://nilus.be/blog/architecture_ownership_map_in_team_topologies
- Archyl Ownership Map — https://archyl.com/blog/ownership-map-visualize-who-owns-what
- Roadie ownership graphs — https://roadie.io/product/context-graph/relationships
- Engineering org chart: teams to systems — https://getarchboard.app/blog/engineering-org-chart

### 3. C4-style boundaries and interfaces help define what a system is

C4 separates system context, containers, components, and code. For organization
design, the useful level is usually **system/container ownership**: a system has a
boundary, interfaces, and an owning team. C4 explicitly notes that ownership mapping
is valuable at container level in multi-team organizations. The lesson for SquadView
is to keep systems at a manageable granularity (platform/application/service) rather
than modeling every component.

- C4 model overview — https://www.visual-paradigm.com/guide/the-complete-guide-to-the-c4-model-for-software-architecture/
- Ownership mapping at container level — https://dev.to/glue_admin_3465093919ac6/c4-architecture-diagram-how-to-model-software-systems-that-teams-actually-understand-49ak

### 4. Value-chain thinking explains why systems belong in a flow view

Wardley mapping starts from a user need and traces the chain of components required to
meet it; ownership and build/buy decisions sit on that chain. For SquadView, a demand
does not flow only through teams and boards — it often flows through systems. Systems
therefore belong in a flow model as components that teams provide, operate, or consume,
not as a separate inventory disconnected from the work.

- Wardley value chain — https://wardleymaps.com/glossary/value-chain
- Combining Wardley maps and Team Topologies — https://streamaligned.com/articles/combining-wardley-maps-and-team-topologies/
- Wardley mapping introduction — https://learnwardleymapping.com/introduction/

### 5. Sociotechnical design treats team boundaries and system boundaries as one problem

Socio-technical design focuses on the interaction between people, teams, processes, and
technology. Boundaries should encapsulate things that change together; dependencies
across boundaries create coordination cost. Nick Tune’s writing on socio-technical
architecture emphasizes giving a team ownership of the code and infrastructure that
must change together. This argues for ownership as a first-class relationship rather
than a free-text label.

- Socio-technical systems guide — https://byteforth.com/blog/socio-technical-systems-the-principal-engineers-guide-to-org-scale-architecture
- Architecting sociotechnical systems — https://nick-tune.me/blog/2018-06-23-the-challenges-and-traps-of-architecting-sociotechnical-syst
- Practical cross-functional collaboration — https://sociotechnical.dev/posts/sociotechnical-systems-in-software-and-ai-practical-cross-functional-collaboration

### 6. Dependency and ownership graphs are a proven way to surface risk

Dependency-mapping practice models applications, services, databases, APIs, and teams
as a graph with ownership and dependency edges. Recurring checks include unowned
services, services with high fan-in, teams with too many owned components, and systems
with no clear consumers. This maps directly onto SquadView’s model-health and graph
capabilities.

- Datadog dependency management — https://docs.datadoghq.com/internal_developer_portal/use_cases/dependency_management
- IBM dependency mapping — https://www.ibm.com/think/topics/dependency-mapping
- Dynatrace dependency mapping — https://www.dynatrace.com/knowledge-base/dependency-mapping/
- API dependency map ownership — https://graphwake.com/guides/api-dependency-map

## Design principles for SquadView

1. **Systems are first-class nodes**, not free text on teams or groups.
2. **Ownership is singular and explicit** for internal systems: one accountable team.
3. **Consumption is plural**: many teams may use a system.
4. **Ownership and interaction are separate relationships**: OWNS is not USES.
5. **Systems can depend on other systems**, and external systems may be unowned
   internally but still consumed.
6. **Ownership must surface in existing lenses**: graph, matrix, flow, and health.
7. **Do not conflate systems with boards or work item types**; those describe work
   tracking, not the technology/product system.
8. **Keep granularity manageable**: system/platform/application level, not every
   component.

## Implementation options

### Option A — New card category: “Systems / Platforms” (recommended)

Add a sixth category and card type, reusing the existing card, group, connection,
graph, import/export, and history infrastructure.

Proposed data:

- `Category.SYSTEMS_PLATFORMS`, `CardType.SYSTEM`.
- Metadata:
  - `systemType`: PLATFORM | APPLICATION | DATA_STORE | EXTERNAL_SERVICE | TOOL
  - `lifecycle`: PLANNED | ACTIVE | DEPRECATED
  - `criticality`: LOW | MEDIUM | HIGH
  - `ownership`: INTERNAL | EXTERNAL (external may have an accountable team, but no
    internal build ownership)
  - `vendor` or `boundary`/`interface` text
- Connections:
  - `OWNS` team → system (exactly one owner for internal systems)
  - `USES` team → system (many consumers)
  - `DEPENDS_ON` system → system (system dependency)
  - optionally `HOSTS` ritual → system? Probably not initially.
- A system card still has a `groupId` for visual grouping, but its owning team is the
  OWNS edge; group membership is not ownership.

Why this fits:

- Systems appear automatically in the Graph and can be filtered/selected.
- Import/export, undo/redo, templates, and group hierarchy work unchanged.
- New relationship types can be added without changing connection mechanics.
- The Matrix can add a Systems column or a dedicated ownership matrix.
- Flow can show systems as an optional stage or as badges on team steps.
- Model health can enforce ownership invariants.

Risks / costs:

- Sixth category touches constants, colors/icons, filters, matrix columns, flow
  checklist, model health, sample data, and tests.
- Need to decide whether system cards live in the owning team’s group or a dedicated
  “Systems” group.
- Ownership semantics require validation (one owner; external exception).

Effort: medium. This is the best balance of model fidelity and reuse.

### Option B — Separate system store and ownership model

Create a separate `System` entity/store with its own editor, persistence, import/export,
and links to teams.

Pros:

- Clean system-specific schema, no category explosion.
- Ownership invariants and system metadata can be richer.
- No confusion between system cards and work cards.

Cons:

- Duplicates graph/layout/filter/selection infrastructure.
- Undo/redo, data portability, templates, and history need parallel support.
- Systems only appear in the graph if joined into the card graph; more integration
  work than it first appears.
- Users must learn a second modeling surface.

Effort: high. Justified only if systems need much richer data than cards can carry.

### Option C — Ownership as group/team metadata only

Add `ownedSystems: string[]` to group settings or team metadata; display badges on team
cards.

Pros:

- Very low effort.
- Captures “who owns what” immediately.

Cons:

- No system identity or deduplication.
- No interactions (consumers, dependencies, interfaces).
- No graph, matrix, or flow integration.
- Cannot answer “which systems have no owner?” reliably.

Use only as a stopgap.

### Option D — Reuse Work Item Types or Delivery Boards

Use existing categories with a `systemType` metadata flag.

Pros:

- No new category; matrix and flow columns already exist.

Cons:

- Semantically wrong: boards/work item types describe work tracking, not systems.
- Systems would be hidden inside unrelated categories.
- Existing filters, colors, and legends would mislead.

Not recommended.

## Recommended model and UX

### Model

Start with Option A:

- New category/type: Systems / Platforms.
- `OWNS` and `USES` connection types; `DEPENDS_ON` for system-to-system.
- System metadata for type, lifecycle, criticality, internal/external, boundary.
- Ownership validation in model health: internal system with zero owners, more than
  one owner, external system with no accountable team (warning), orphan system with no
  consumers (info), team owning many systems (cognitive-load warning), system with high
  fan-in (criticality/coupling info).

### Graph

- Add system nodes with a distinct icon/color and OWNS/USES edge colors.
- Add Systems to node-type legend and category/type filters.
- Keep ownership visible on selection: owner team and consuming teams.

### Matrix

- Prefer a **dedicated ownership matrix**: teams as rows, systems as columns, with
  OWNS and USES markers. The existing group × category matrix can also gain a Systems
  column for inventory, but it cannot express team ownership.
- Alternative first step: add a Systems column to the existing matrix and show
  ownership badges in the cell.

### Flow

- Systems become an optional stage in the flow checklist (recommended, not required).
- On team steps, show owned systems and the systems the team consumes.
- Add a boundary/interaction warning when a demand path depends on a system with no
  owner, or when a team consumes a system outside its ownership (not an error —
  normal in X-as-a-Service — but useful context).
- Do not force every demand to touch a system; flows may be non-technical.

### Ownership lens (new)

A bipartite team ↔ system map would be the clearest addition: teams on one side,
systems on the other, OWNS as solid edges, USES as lighter edges. Group by org unit and
filter by system type. This is where “one owner, many consumers” becomes obvious.

### Health and coverage

Add findings for:

- internal system without an owner,
- system with multiple owners,
- external system with no accountable team,
- system with no consumers (possible shelfware),
- system used by many teams (high fan-in / criticality),
- team owning an unusually high number of systems (cognitive load),
- team using systems it does not own (informational, useful for boundary design).

## Suggested phased plan

1. **Model foundation** — category/type, metadata, OWNS/USES/DEPENDS_ON, editor,
   colors/icons, filters, legend, import/export, sample data.
2. **Ownership matrix and graph integration** — team × system matrix, ownership badges,
   system filters.
3. **Flow and health** — systems in the flow checklist/steps, boundary warnings,
   ownership health findings.
4. **Ownership lens and system dependencies** — bipartite ownership map, system-to-
   system dependency graph, optional interaction modes.

Optional later: team interaction modes (collaboration / X-as-a-Service / facilitation)
could be added to team–team links; the immediate need is explicit system ownership and
usage.

## Open questions

- Should the owner be a team card or a group? Recommendation: team card, with group as
  visual location only.
- Can an internal system have multiple owners? Recommendation: no; use one owner and
  model co-maintainers as USES or a future `MAINTAINS` edge.
- Are external systems allowed to be unowned? Recommendation: yes, but warn; they may
  still have an accountable internal team.
- Does every demand need a system? No; systems are optional in the flow checklist.
- Should systems be placed in the owning team’s group? Recommendation: default to the
  owner’s group for visual clustering, but ownership remains the OWNS edge.

## Bottom line

SquadView already has the right primitives: cards, groups, typed relationships, graph,
and lenses. The smallest coherent change is to make **systems** a first-class card
category and add **OWNS** and **USES** relationships. That gives one accountable team
per system, many consumers, and graph/matrix/flow visibility without inventing a second
modeling system. A dedicated ownership lens and system dependency map can follow once
the ownership data exists.
