import { useState, useCallback, useMemo, useEffect, useRef, lazy, Suspense } from "react";
import { ArchitectView } from "./components/ArchitectView/ArchitectView";

// The force-graph stack (d3 + webcola) is only needed in the Graph view.
const NetworkView = lazy(() =>
  import("./components/NetworkView/NetworkView").then((module) => ({
    default: module.NetworkView,
  }))
);
// Secondary lenses and import dialogs are loaded on demand.
const FlowLens = lazy(() =>
  import("./components/FlowLens/FlowLens").then((m) => ({ default: m.FlowLens }))
);
const MatrixLens = lazy(() =>
  import("./components/MatrixLens/MatrixLens").then((m) => ({ default: m.MatrixLens }))
);
const CadenceLens = lazy(() =>
  import("./components/CadenceLens/CadenceLens").then((m) => ({ default: m.CadenceLens }))
);
const OwnershipLens = lazy(() =>
  import("./components/OwnershipLens/OwnershipLens").then((m) => ({
    default: m.OwnershipLens,
  }))
);
import { HierarchyArchitect } from "./components/HierarchyArchitect";
import { ObjectModal } from "./components/ObjectModal";
import { GroupSettingsPage } from "./components/GroupSettingsPage";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { useCardStore } from "./stores/cardStore";
import { useGroupStore } from "./stores/groupStore";
import { useThemeStore } from "./stores/themeStore";
import { useHistoryStore } from "./stores/history";
import { useConfirmStore } from "./stores/confirmStore";
import { ConfirmDialog } from "./components/ConfirmDialog/ConfirmDialog";
import {
  applyImport,
  downloadData,
  parseImport,
  type ExportPayload,
} from "./utils/dataPortability";
import {
  Category,
  ConnectionDirection,
  ConnectionType,
  type Card,
} from "./types";
import { useAppRoute, type AppView } from "./hooks/useAppRoute";

function App() {
  // The URL is the source of truth: Back/Forward move between views, selections
  // and dialogs instead of leaving the application.
  const [route, navigate] = useAppRoute();
  const viewMode = route.view;
  const selectedGroupId = route.groupId ?? null;
  const settingsGroupId = route.settingsGroupId ?? null;
  const isGroupSettingsOpen = !!settingsGroupId;
  const creationContext = route.create ?? null;
  const isModalOpen = !!(route.editCardId || route.create);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeSearch, setActiveSearch] = useState({ query: "", index: 0 });
  const searchOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pendingImport, setPendingImport] = useState<ExportPayload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lensesOpen, setLensesOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lensesRef = useRef<HTMLDivElement>(null);

  const cards = useCardStore((state) => state.cards);
  const resetCards = useCardStore((state) => state.resetToDefault);
  const groups = useGroupStore((state) => state.groups);

  const addGroup = useGroupStore((state) => state.addGroup);
  const resetGroups = useGroupStore((state) => state.resetToDefault);

  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const setViewMode = useCallback(
    (view: AppView) => navigate({ view }),
    [navigate]
  );
  const selectGroup = useCallback(
    (groupId: string | null) =>
      navigate({
        ...route,
        groupId: groupId ?? undefined,
        editCardId: undefined,
        create: undefined,
        settingsGroupId: undefined,
      }),
    [navigate, route]
  );

  const openGroupInModeller = useCallback(
    (groupId: string) => navigate({ view: "modeller", groupId }),
    [navigate]
  );

  const handleReset = useCallback(() => {
    useConfirmStore.getState().open({
      title: "Reset to sample data?",
      description: "This replaces all groups, cards and connections with the sample organization.",
      criticalityNote: "You can undo this change with Ctrl/Cmd+Z.",
      confirmLabel: "Reset",
      onConfirm: () => {
        resetGroups();
        resetCards();
        navigate({ view: "modeller" });
      },
    });
  }, [resetGroups, resetCards, navigate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) useHistoryStore.getState().redo();
        else useHistoryStore.getState().undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Dismiss the Views menu on any outside click or Escape.
  useEffect(() => {
    if (!lensesOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (lensesRef.current?.contains(event.target as Node)) return;
      setLensesOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLensesOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [lensesOpen]);

  const handleAddCard = useCallback(
    (groupId: string, category: Category) =>
      navigate({ ...route, create: { groupId, category }, editCardId: undefined }),
    [navigate, route]
  );

  const handleEditCard = useCallback(
    (card: { id: string; title: string }) =>
      navigate({
        ...route,
        editCardId: card.id,
        create: undefined,
        // Close the graph details drawer so it cannot sit above the edit modal.
        cardId: route.view === "graph" ? undefined : route.cardId,
      }),
    [navigate, route]
  );

  // Flow-lens actions: inspect in place, highlight in the graph, or edit explicitly.
  const inspectCard = useCallback(
    (card: Card) => navigate({ view: "modeller", groupId: card.groupId }),
    [navigate]
  );

  const showInGraph = useCallback(
    (card: Card) =>
      navigate({
        view: "graph",
        cardId: card.id,
        focusCardId: card.id,
      }),
    [navigate]
  );

  const selectGraphCard = useCallback(
    (card: Card) =>
      navigate({ ...route, cardId: card.id, focusCardId: undefined }),
    [navigate, route]
  );
  const clearGraphSelection = useCallback(
    () =>
      navigate({
        ...route,
        cardId: undefined,
        focusCardId: undefined,
      }),
    [navigate, route]
  );
  const traceFlow = useCallback(
    (card: Card) => navigate({ view: "flow", cardId: card.id }),
    [navigate]
  );
  const openCanvas = useCallback(
    (card: Card) => navigate({ view: "cadence", cardId: card.id }),
    [navigate]
  );
  const createConnection = useCallback((sourceId: string, targetId: string) => {
    const result = useCardStore.getState().addConnection(
      sourceId,
      targetId,
      ConnectionDirection.BIDIRECTIONAL,
      ConnectionType.INFORMS
    );
    setNotice(
      result.success
        ? "Connection created (informs)"
        : `Could not connect: ${result.error}`
    );
  }, []);

  const toggleInList = <T,>(list: T[] | undefined, value: T): T[] | undefined => {
    const next = new Set(list ?? []);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return Array.from(next);
  };
  const toggleGroupCollapse = (groupId: string) =>
    navigate({ ...route, collapsedGroupIds: toggleInList(route.collapsedGroupIds, groupId) });

  const handleCloseModal = useCallback(
    () => navigate({ ...route, editCardId: undefined, create: undefined }),
    [navigate, route]
  );

  const handleOpenGroupSettings = useCallback(
    (groupId: string) => navigate({ ...route, settingsGroupId: groupId }),
    [navigate, route]
  );

  const handleCloseGroupSettings = useCallback(
    () => navigate({ ...route, settingsGroupId: undefined }),
    [navigate, route]
  );

  const handleAddGroup = useCallback(
    (parentId?: string) => {
      const newGroup = addGroup({
        name: "New Group",
        color: "#135bec",
        order: 0,
        parentId,
        icon: "folder",
      });
      navigate({ ...route, settingsGroupId: newGroup.id });
    },
    [addGroup, navigate, route]
  );

  const handleEditStructure = useCallback(
    () => navigate({ view: "structure" }),
    [navigate]
  );

  const handleCloseStructure = useCallback(
    () => navigate({ view: "modeller", groupId: route.groupId }),
    [navigate, route]
  );

  const handleViewHierarchy = useCallback(
    () => navigate({ view: "graph" }),
    [navigate]
  );

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length < 2) return [];
    const cardHits = Array.from(cards.values())
      .filter(
        (c) =>
          c.title.toLowerCase().includes(query) ||
          c.description?.toLowerCase().includes(query),
      )
      .slice(0, 6)
      .map((c) => ({
        kind: "card" as const,
        id: c.id,
        title: c.title,
        subtitle: groups.get(c.groupId)?.name ?? "",
        card: c,
      }));
    const groupHits = Array.from(groups.values())
      .filter((g) => g.name.toLowerCase().includes(query))
      .slice(0, 3)
      .map((g) => ({
        kind: "group" as const,
        id: g.id,
        title: g.name,
        subtitle: "Group",
      }));
    return [...cardHits, ...groupHits];
  }, [cards, groups, searchQuery]);

  // The highlighted suggestion. Tying it to the query that produced it means a
  // new query always starts at the top, without an effect to reset state.
  const activeSearchIndex =
    activeSearch.query === searchQuery
      ? Math.min(activeSearch.index, Math.max(0, searchResults.length - 1))
      : 0;

  // Keep the keyboard-selected suggestion visible in the scrollable list.
  useEffect(() => {
    if (!searchFocused) return;
    searchOptionRefs.current[activeSearchIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [activeSearchIndex, searchFocused]);

  const selectSearchResult = useCallback(
    (result: (typeof searchResults)[number]) => {
      setSearchQuery("");
      setSearchFocused(false);
      if (result.kind === "card") {
        navigate({
          view: "modeller",
          groupId: result.card.groupId,
          editCardId: result.card.id,
        });
      } else {
        navigate({ view: "modeller", groupId: result.id });
      }
    },
    [navigate]
  );

  const handleSearchKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSearchQuery("");
        setActiveSearch({ query: "", index: 0 });
        return;
      }
      if (searchResults.length === 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSearchFocused(true);
        setActiveSearch({
          query: searchQuery,
          index:
            activeSearchIndex >= searchResults.length - 1
              ? 0
              : activeSearchIndex + 1,
        });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setSearchFocused(true);
        setActiveSearch({
          query: searchQuery,
          index:
            activeSearchIndex <= 0
              ? searchResults.length - 1
              : activeSearchIndex - 1,
        });
      } else if (event.key === "Enter") {
        event.preventDefault();
        const result = searchResults[activeSearchIndex];
        if (result) selectSearchResult(result);
      }
    },
    [activeSearchIndex, searchQuery, searchResults, selectSearchResult]
  );

  const handleImportFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      const result = parseImport(await file.text());
      if (!result.success) {
        setNotice(`Import failed: ${result.error}`);
        return;
      }
      setPendingImport(result.data);
    },
    []
  );

  const confirmImport = useCallback(() => {
    if (!pendingImport) return;
    applyImport(pendingImport);
    setPendingImport(null);
    navigate({ view: "modeller" });
    setNotice("Data imported successfully");
  }, [pendingImport, navigate]);

  // Auto-dismiss the import notice.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // An empty workspace is a valid state: the views handle zero cards and the
  // user can still create the first card from a group's detail panel.
  const cardToEdit = route.editCardId ? cards.get(route.editCardId) ?? null : null;

  return (
    <div
      className={`w-screen h-screen flex flex-col overflow-x-hidden bg-white dark:bg-slate-900 dark-transition ${
        isDarkMode ? "dark" : ""
      }`}
    >
      {/* Header */}
      <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a212e] px-4 py-3 sticky top-0 z-50 lg:px-8">
        <div className="flex items-center gap-4 xl:gap-8">
          {/* Logo */}
          <div className="flex items-center gap-3 text-primary">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white">
              <span className="material-icons">account_tree</span>
            </div>
            <h2 className="text-[#111318] dark:text-white text-lg font-bold leading-tight tracking-[-0.015em]">
              SquadView
            </h2>
          </div>

          {/* Navigation - Segmented Control */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl h-10">
            <button
              onClick={() => setViewMode("modeller")}
              className={`flex items-center gap-2 px-3 rounded-lg text-sm font-bold transition-all xl:px-4 ${
                viewMode === "modeller"
                  ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-lg">grid_view</span>
              <span>Modeller</span>
            </button>
            <button
              onClick={() => setViewMode("graph")}
              className={`flex items-center gap-2 px-3 rounded-lg text-sm font-bold transition-all xl:px-4 ${
                viewMode === "graph"
                  ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-lg">hub</span>
              <span>Graph</span>
            </button>
          </div>

          {/* Additional views */}
          <div className="relative" ref={lensesRef}>
            <button
              onClick={() => setLensesOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={lensesOpen}
              title="Switch view"
              className={`flex items-center gap-2 rounded-lg px-2 h-10 text-sm font-bold transition-all xl:px-3 ${
                ["flow", "matrix", "cadence", "ownership"].includes(viewMode)
                  ? "bg-primary text-white"
                  : "bg-slate-100 text-slate-500 hover:text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <span className="material-icons text-lg">dashboard</span>
              <span>Views</span>
              <span
                className={`material-icons text-base transition-transform ${
                  lensesOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              >
                expand_more
              </span>
            </button>
            {lensesOpen && (
              <div
                role="menu"
                className="absolute top-full left-0 z-[60] mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800"
              >
                {([
                  [
                    "flow",
                    "account_tree",
                    "Flow",
                    "Trace demand through teams and boards",
                  ],
                  [
                    "matrix",
                    "grid_view",
                    "Matrix",
                    "Compare groups against card categories",
                  ],
                  [
                    "ownership",
                    "schema",
                    "Ownership",
                    "Map teams to the systems they own and use",
                  ],
                  [
                    "cadence",
                    "calendar_month",
                    "Cadence",
                    "See rituals by frequency and their briefs",
                  ],
                ] as const).map(([mode, icon, label, description]) => (
                  <button
                    key={mode}
                    role="menuitem"
                    onClick={() => {
                      setViewMode(mode);
                      setLensesOpen(false);
                    }}
                    className="flex w-full items-start gap-2 rounded px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <span className="material-icons mt-0.5 text-base text-slate-500">
                      {icon}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {label}
                      </span>
                      <span className="mt-0.5 whitespace-normal break-words text-xs leading-snug text-slate-600 dark:text-slate-300">
                        {description}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right side - Search and Actions */}
        <div className="flex min-w-0 flex-1 justify-end gap-3 items-center xl:gap-6">
          {/* Search */}
          <div className="relative w-44 min-w-0 xl:w-64">
            <div className="flex w-full items-stretch rounded-lg h-10 bg-slate-100 dark:bg-slate-800">
              <div className="text-slate-500 flex items-center justify-center pl-4">
                <span className="material-icons text-xl">search</span>
              </div>
              <input
                aria-label="Search groups or cards"
                className="flex w-full min-w-0 flex-1 border-none bg-transparent focus:ring-0 text-sm px-3 outline-none"
                placeholder="Search groups or cards..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onKeyDown={handleSearchKeyDown}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchFocused && searchResults.length > 0}
                aria-controls="nav-search-results"
                aria-activedescendant={
                  searchFocused && searchResults.length > 0
                    ? `nav-search-option-${activeSearchIndex}`
                    : undefined
                }
                autoComplete="off"
              />
            </div>
            {searchFocused && searchResults.length > 0 && (
              <div
                id="nav-search-results"
                role="listbox"
                aria-label="Search results"
                className="absolute top-full right-0 z-[60] mt-1 w-80 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800"
              >
                {searchResults.map((result, index) => (
                  <button
                    key={`${result.kind}-${result.id}`}
                    id={`nav-search-option-${index}`}
                    ref={(node) => {
                      searchOptionRefs.current[index] = node;
                    }}
                    role="option"
                    aria-selected={index === activeSearchIndex}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() =>
                      setActiveSearch({ query: searchQuery, index })
                    }
                    onClick={() => selectSearchResult(result)}
                    className={`flex w-full items-center gap-3 rounded px-3 py-2 text-left ${
                      index === activeSearchIndex
                        ? "bg-slate-100 dark:bg-slate-700"
                        : "hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                  >
                    <span className="material-icons text-sm text-slate-500">
                      {result.kind === "card" ? "description" : "folder"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {result.title}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {result.subtitle}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-1 items-center">
            <button
              onClick={() => useHistoryStore.getState().undo()}
              title="Undo (Ctrl/Cmd+Z)"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="material-icons text-[22px]">undo</span>
            </button>
            <button
              onClick={() => useHistoryStore.getState().redo()}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="material-icons text-[22px]">redo</span>
            </button>
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
              title={
                isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"
              }
            >
              <span className="material-icons text-[22px]">
                {isDarkMode ? "light_mode" : "dark_mode"}
              </span>
            </button>
            <button
              onClick={() => downloadData()}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
              title="Export data to JSON"
            >
              <span className="material-icons text-[22px]">download</span>
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
              title="Import data from JSON"
            >
              <span className="material-icons text-[22px]">upload</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportFile}
            />
            <button
              onClick={handleReset}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
              title="Reset to default"
            >
              <span className="material-icons text-[22px]">restart_alt</span>
            </button>
          </div>
        </div>
      </header>

      {/* Views and modals share a boundary: the imperative graph code is the
          most crash-prone part of the app and must not blank-screen it. */}
      <ErrorBoundary>
      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
       <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-slate-500">Loading view…</div>}>
        {viewMode === "modeller" && (
          <ArchitectView
            onAddCard={handleAddCard}
            onEditCard={handleEditCard}
            onEditGroup={handleOpenGroupSettings}
            onEditStructure={handleEditStructure}
            selectedGroupId={selectedGroupId}
            onSelectGroup={selectGroup}
          />
        )}
        {viewMode === "graph" && (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Loading graph…
              </div>
            }
          >
            <NetworkView
              editingCardId={route.editCardId}
              selectedCardId={route.cardId}
              onSelectCard={selectGraphCard}
              onClearSelection={clearGraphSelection}
              onInspectCard={inspectCard}
              onTraceFlow={traceFlow}
              onOpenCanvas={openCanvas}
              onEditCard={handleEditCard}
              onCreateConnection={createConnection}
              onToggleGroup={toggleGroupCollapse}
              filters={{
                hiddenCategories: route.hiddenCategories,
                hiddenTypes: route.hiddenTypes,
                hiddenRelations: route.hiddenRelations,
                collapsedGroupIds: route.collapsedGroupIds,
                focusCardId: route.focusCardId,
              }}
              onEditStructure={handleEditStructure}
              selectedGroupId={selectedGroupId}
              onSelectGroup={selectGroup}
            />
          </Suspense>
        )}
        {viewMode === "flow" && (
          <FlowLens
            selectedCardId={route.cardId}
            onSelectDemand={(card) => navigate({ ...route, cardId: card.id })}
            onInspectCard={inspectCard}
            onShowInGraph={showInGraph}
            onEditCard={handleEditCard}
          />
        )}
        {viewMode === "matrix" && (
          <MatrixLens onEditCard={handleEditCard} onAddCard={handleAddCard} />
        )}
        {viewMode === "ownership" && (
          <Suspense fallback={null}>
            <OwnershipLens
              onEditCard={handleEditCard}
              onShowInGraph={showInGraph}
              onOpenGroup={openGroupInModeller}
            />
          </Suspense>
        )}
        {viewMode === "cadence" && (
          <CadenceLens
            selectedCardId={route.cardId}
            onSelectRitual={(card) => navigate({ ...route, cardId: card.id })}
            onClearSelection={() => navigate({ view: "cadence" })}
          />
        )}
        {viewMode === "structure" && (
          <HierarchyArchitect
            onClose={handleCloseStructure}
            onEditGroup={handleOpenGroupSettings}
            onAddGroup={handleAddGroup}
          />
        )}
       </Suspense>
      </main>

      {/* Modals */}
        <ObjectModal
          key={route.editCardId ?? creationContext?.groupId ?? "new"}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          groupId={creationContext?.groupId}
          initialCategory={creationContext?.category}
          card={cardToEdit ?? undefined}
        />
        {settingsGroupId && (
          <GroupSettingsPage
            key={settingsGroupId}
            isOpen={isGroupSettingsOpen}
            groupId={settingsGroupId}
            onClose={handleCloseGroupSettings}
            onViewHierarchy={handleViewHierarchy}
          />
        )}
      </ErrorBoundary>

      {/* Import confirmation */}
      {pendingImport && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm import"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Replace current data?
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              This will replace {pendingImport.groups.length} groups,{" "}
              {pendingImport.cards.length} cards and{" "}
              {pendingImport.connections.length} connections with the imported
              data. Export first if you want a backup.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setPendingImport(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={confirmImport}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient notice */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[80] rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          {notice}
        </div>
      )}

      <ConfirmDialog />
    </div>
  );
}

export default App;
