# Graph layout research — enhancements for SquadView

Scope: ways to improve how the graph **organizes and displays** the model, without adding
ornamental features. Current implementation: D3 + WebCola, stress/force layout
(`symmetricDiffLinkLengths`), nested group boundaries with padding, degree-based node
sizes, straight edges, edge-description labels, zoom-based level-of-detail, group
collapse, and route-backed selection.

## What the research suggests

### 1. Stress majorization is a better base than plain force for stable, faithful layouts

Force-directed layouts are spring/charge simulations; stress majorization instead solves
for node positions whose pairwise distances approximate graph-theoretic distances. It
converges to more predictable, less “clumpy” drawings and is well suited to interactive
constraint refinement. ELK exposes both force and stress; Graphviz documents stress
majorization as the basis for high-quality force-like layouts.

Implication for SquadView: the existing `symmetricDiffLinkLengths` stress pass is in the
right family, but the layout objective is implicit. Making the objective explicit
(edge lengths, group containment, non-overlap) and evaluating layouts against it would
make changes measurable.

- Gansner et al., *Graph Drawing by Stress Majorization* — https://www.graphviz.org/documentation/GKN04.pdf
- *Revisiting Stress Majorization as a Unified Framework for Interactive Constrained Graph Visualization* — https://ieeexplore.ieee.org/document/8017634
- ELK layout algorithms (force, stress, layered, tree, radial) — https://eclipse.dev/elk/

### 2. Layered (Sugiyama) layouts fit operating-model diagrams

Sugiyama-style layered drawing assigns nodes to layers, orders them within layers to
minimize crossings (barycenter/median sweeps), then assigns coordinates and routes edges.
It is the standard approach for flow, dependency, and org-style diagrams where a
top-to-bottom reading order matters.

SquadView’s categories already imply a reading order:

```
Sources of demand  →  Teams / Rituals  →  Delivery boards / Work items
```

A layered mode built around category bands would make the graph answer “what feeds what”
without users having to infer it from a hairball. Group boundaries can be preserved as
compound-node clusters.

- Eiglsperger et al., *An Efficient Implementation of Sugiyama’s Algorithm for Layered Graph Drawing* — https://jgaa.info/index.php/jgaa/article/download/paper111/2849/2656
- ELK Layered — https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html

### 3. Group structure should drive the layout (compound graphs)

Compound-graph research argues that clustered graphs should be laid out with the group
hierarchy as a first-class constraint, not as a post-hoc boundary drawn around a flat
force layout. Overview+detail and top-down compound layouts compute group boxes first and
then lay out their contents, optionally collapsing clusters into summary nodes at low
zoom. This keeps groups from interleaving and scales better than packing every leaf card
at once.

SquadView already has the group tree and WebCola group constraints, but the force layout
can still let distant groups drift into each other. A group-first pass would give more
stable, readable containers, especially for nested divisions.

- Han & Lieffers, *An Overview+Detail Layout for Visualizing Compound Graphs* — https://arxiv.org/abs/2408.04045
- *Top-Down Drawings of Compound Graphs* — https://arxiv.org/html/2312.07319v2
- *Visualizing Group Structure in Compound Graphs* — https://yun-vis.net/assets/projects/graph/ivapp2024.pdf

### 4. Focus+context is cheaper and more useful than relaying out the whole graph

Egocentric (ego-network) layouts place the selected node at the centre and arrange its
neighbours around it, optionally by hop distance or relationship direction. This preserves
the global layout while making the local neighbourhood legible. Research on ego-network
representation consistently finds radial/concentric arrangements effective for “what is
connected to this?” tasks.

Implication: a focus mode that arranges only the selected node’s 1-hop neighbours (upstream,
downstream, or by relationship type) would be low-effort and high-value for tracing flows,
without disturbing the rest of the canvas.

- *Me! Me! Me! A study and comparison of ego network representations* — https://www.sciencedirect.com/science/article/pii/S0097849324002589
- Ego-centered radial layouts (SocNetV) — https://socnetv.org/manual/visualization

### 5. Layout stability matters as much as layout quality

Dynamic-graph research stresses preserving the user’s mental map: after an edit,
unchanged nodes should move as little as possible. Incremental layouts seed the solver
with previous positions, pin unchanged nodes, and place new nodes near their neighbours
before relaxing. Stability and optimality trade off, but for an editing tool stability
usually wins.

SquadView currently re-runs the full layout whenever topology changes, and the earlier
attempt to cache/settle positions showed how sensitive this is. A deliberate stable-layout
policy (persist positions, seed, pin, explicit “Relayout”) would remove most of the
jumpiness users notice after edits.

- Mennens et al., *A stable graph layout algorithm for processes* — https://onlinelibrary.wiley.com/doi/10.1111/cgf.13723
- *Preserving the mental map in interactive graph interfaces* — https://doi.org/10.1145/1133265.1133319

### 6. Edge routing and labels should be solved once, per layout

Orthogonal routing (horizontal/vertical segments) removes slanted crossings and gives
labels predictable places. Studies comparing orthogonal and force-directed layouts find
readability benefits for structured diagrams, at the cost of less organic placement. The
same principle applies to labels: compute placement after layout, not per tick, so labels
do not jump during relaxation.

- yFiles orthogonal layout — https://www.yfiles.com/the-yfiles-sdk/features/automatic-layouts/orthogonal-layout
- *Comparing the Readability of the Force-Directed and Orthogonal Graph Layout* — https://www.diva-portal.org/smash/get/diva2:1472455/FULLTEXT01.pdf
- ELK edge routing options — https://eclipse.dev/elk/reference/options.html

### 7. Org-chart conventions are a useful sanity check

Org charts favour a top-down reading order, consistent ranks, compact sibling placement,
and clear reporting lines. SquadView’s group hierarchy maps naturally onto these
conventions; a dedicated “org” mode can borrow the tidy-tree (Reingold–Tilford) approach
instead of force placement.

- draw.io org-chart layouts (spine, fishbone, compact siblings) — https://drawio.com/docs/manual/layouts/org-chart-layout
- Reingold & Tilford, *Tidier Drawings of Trees* — http://emr.cs.iit.edu/~reingold/tidier-drawings.pdf

## Recommended enhancements (ranked, low bells-and-whistles)

### A. Stable incremental layout — highest value, lowest conceptual cost
- Persist the last settled positions for all nodes (not only dragged ones).
- On topology change, seed the solver with those positions, pin nodes that still exist,
  and place new nodes near the centroid of their connected neighbours.
- Keep an explicit **Relayout** action for a full fresh arrangement.
- Compute the layout once per change; do not continuously relax in the background.

This directly addresses “everything jumps after an edit” and makes the graph feel like a
diagram rather than a simulation. It fits the existing `networkStore` position cache and
`WebColaView` layout effect.

### B. Layered “Operating model” mode — highest readability gain
- Add a second layout strategy alongside the current force layout.
- Assign category bands (demand / teams+rituals / boards+work items), order nodes within
  bands by neighbour barycentre to reduce crossings, then place and route.
- Keep group boundaries as compound clusters around their members.
- Use `elkjs` (ELK compiled to JS, runnable in a worker) for layered/compound layout and
  orthogonal routing; keep WebCola for the free-form mode.

This gives a view that reads like an operating model instead of a network: demand flows
into teams, teams depend on boards and work items. It is the single biggest organization
improvement and does not require new UI beyond a layout selector.

### C. Group-first compound layout / semantic zoom — best for nested structures
- Lay out top-level group boxes first (tidy tree or rectangle packing), then lay out each
  group’s contents locally; route inter-group edges between boxes.
- At low zoom, render each group as a summary card (name, counts, health) instead of all
  child nodes; expand on zoom or click.
- Reuse the existing group-collapse state as the semantic-zoom trigger.

This keeps nested divisions from interleaving and makes large models readable at overview
scale. Higher effort than A/B; best introduced after the group tree is the primary layout
input.

### D. Focus / ego mode — cheap way to answer “what is connected?”
- When a node is selected, optionally arrange its 1-hop neighbours in concentric rings:
  upstream vs downstream, or grouped by relationship type.
- Leave the rest of the graph dimmed in place; animate only the focused nodes.
- Restore the normal layout when selection clears.

Low effort, complements the existing selection-first interaction, and avoids a global
relayout for a local question.

### E. Deterministic edge routing and label placement
- Route edges after layout (orthogonal or gentle curves), with attachment offsets per
  card side; avoid routing through node rectangles.
- Place labels once per layout, then leave them fixed. Avoid per-tick label reflow; the
  earlier label-avoidance attempt demonstrated why.

Medium effort; best done together with the layered mode, where routing is part of the
layout algorithm.

## Evaluation criteria

Before/after comparisons should measure:
- edge crossings and total edge length,
- node–node, node–edge, and label–node overlaps,
- group containment violations / group-box overlap,
- position drift after edits (stability),
- time to settle / layout duration.

A small regression harness with the sample model plus 2–3 synthetic models would let
layout changes be judged objectively instead of by feel.

## Libraries and fit

- **elkjs / Eclipse Layout Kernel** — layered, stress, tree, radial, orthogonal routing,
  compound nodes and ports; worker-friendly. Best candidate for layered/org modes.
- **WebCola** (already used) — keep for free-form/constraint layout and drag; supports
  groups, alignment and separation constraints, but is not a layered/tree engine.
- **d3-hierarchy** — tidy tree for group boxes in a hierarchy/org mode.
- **dagre** — an older Sugiyama implementation; no strong reason to prefer it over ELK.
- **Cytoscape/Graphology/yFiles** — capable but a much larger replacement of the current
  rendering stack; not justified for these incremental goals.

## Task breakdown and compatibility

The work is split so competing layouts can be tested side by side in the app instead of
being merged into one system. Task **61** adds a layout registry and an in-app selector
(force / layered / hierarchy / focus), which is the prerequisite for trying every version.

| Task | Layer | Depends on | Compatibility notes |
|---|---|---|---|
| 61 — strategy registry + in-app layout switcher | Foundation | — | Enables all layout testing. Force remains the default. |
| 62 — stable incremental positions | General | 61 | Works with every base mode; prevents edits from reshuffling the graph. |
| 63 — layered operating-model mode (cancelled) | Base mode | 61 | Removed after visual testing; not retained as an option. |
| 64 — group-first hierarchy mode (cancelled) | Base mode | 61 | Removed after visual testing; not retained as an option. |
| 65 — deterministic label placement | General | 61 | Applies to all base modes; compute once per layout, never per tick. |
| 66 — strategy-aware edge routing (cancelled) | Per mode | 63, 65 | Removed with the layered/hierarchy modes; force/focus use straight connectors. |
| 67 — focus / ego neighbourhood mode (cancelled) | Interaction overlay | 61, 62 | Removed because it was visually indistinguishable from force in current models. |
| 68 — semantic zoom group summaries (cancelled) | Display option | 61, 62 | Removed at the user's request: swapping card design would affect other layouts. |
| 69 — quality metrics + comparison harness | Tooling | 61 | Mode-independent; used to choose between 63 and 64 and to guard regressions. |

**Only the force layout remains.** Layered, Hierarchy, Focus, semantic zoom, and the
associated routing were removed after visual testing. Deterministic labels (65), force
position seeding (62), and metrics (69) remain in place.

Suggested order for testing: 61 (switcher) → 62 (stability) → 69 (baseline metrics) →
63 (layered) → 64 (hierarchy) → 65 → 66 → 67 → 68. This lets the two competing base
layouts be evaluated early, with the supporting changes added incrementally.

## Bottom line

The graph does not need more visual features. It needs a clearer contract about what the
layout is optimizing for:

1. **Stable incremental layout** so edits do not reshuffle the mental map.
2. **A layered, category-aware mode** so demand → teams → boards/work items reads in order.
3. **Group-first compound layout / semantic zoom** so nested structures stay legible.
4. **Focused neighbourhood layouts** for local questions without global movement.

Items 1 and 2 deliver most of the benefit with the least surface area.
