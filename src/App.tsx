import { useState, useCallback } from "react";
import { ArchitectView } from "./components/ArchitectView/ArchitectView";
import { NetworkView } from "./components/NetworkView/NetworkView.tsx";
import { HierarchyArchitect } from "./components/HierarchyArchitect";
import { ObjectModal } from "./components/ObjectModal";
import { GroupSettingsPage } from "./components/GroupSettingsPage";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { useCardStore } from "./stores/cardStore";
import { useGroupStore } from "./stores/groupStore";
import { useThemeStore } from "./stores/themeStore";
import { Category } from "./types";

type ViewMode = "architect" | "network" | "structure";

function App() {
  const [viewMode, setViewMode] = useState<ViewMode>("architect");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [settingsGroupId, setSettingsGroupId] = useState<string | null>(null);
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [creationContext, setCreationContext] = useState<{
    groupId: string;
    category: Category;
  } | null>(null);

  const cards = useCardStore((state) => state.cards);
  const getCard = useCardStore((state) => state.getCard);
  const resetCards = useCardStore((state) => state.resetToDefault);
  
  const addGroup = useGroupStore((state) => state.addGroup);
  const resetGroups = useGroupStore((state) => state.resetToDefault);

  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const handleReset = useCallback(() => {
    if (
      window.confirm(
        "Are you sure you want to reset all data to default? This will wipe your current changes.",
      )
    ) {
      resetGroups();
      resetCards();
      setSelectedGroupId(null);
    }
  }, [resetGroups, resetCards]);

  const handleAddCard = useCallback((groupId: string, category: Category) => {
    setCreationContext({ groupId, category });
    setEditingCard(null);
    setIsModalOpen(true);
  }, []);

  const handleEditCard = useCallback((card: { id: string; title: string }) => {
    setCreationContext(null);
    setEditingCard(card);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingCard(null);
    setCreationContext(null);
  }, []);

  const handleOpenGroupSettings = useCallback((groupId: string) => {
    setSettingsGroupId(groupId);
    setIsGroupSettingsOpen(true);
  }, []);

  const handleCloseGroupSettings = useCallback(() => {
    setIsGroupSettingsOpen(false);
    setTimeout(() => setSettingsGroupId(null), 300);
  }, []);

  const handleAddGroup = useCallback(
    (parentId?: string) => {
      const newGroup = addGroup({
        name: "New Group",
        color: "#135bec",
        order: 0,
        parentId,
        icon: "folder",
      });
      setSettingsGroupId(newGroup.id);
      setIsGroupSettingsOpen(true);
    },
    [addGroup],
  );

  const handleEditStructure = useCallback(() => {
    setViewMode("structure");
  }, []);

  const handleCloseStructure = useCallback(() => {
    setViewMode("architect");
  }, []);

  const handleViewHierarchy = useCallback(() => {
    setIsGroupSettingsOpen(false);
    setViewMode("network");
  }, []);

  const hasCards = cards.size > 0;

  if (!hasCards) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-2">SquadView</h1>
          <p className="text-slate-500">Loading network data...</p>
        </div>
      </div>
    );
  }

  const cardToEdit = editingCard ? (getCard(editingCard.id) ?? null) : null;

  return (
    <div
      className={`w-screen h-screen flex flex-col bg-white dark:bg-slate-900 dark-transition ${
        isDarkMode ? "dark" : ""
      }`}
    >
      {/* Header */}
      <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a212e] px-8 py-3 sticky top-0 z-50">
        <div className="flex items-center gap-8">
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
              onClick={() => setViewMode("architect")}
              className={`flex items-center gap-2 px-4 rounded-lg text-sm font-bold transition-all ${
                viewMode === "architect"
                  ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-lg">grid_view</span>
              <span>Modeller</span>
            </button>
            <button
              onClick={() => setViewMode("network")}
              className={`flex items-center gap-2 px-4 rounded-lg text-sm font-bold transition-all ${
                viewMode === "network"
                  ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-lg">hub</span>
              <span>Graph</span>
            </button>
          </div>
        </div>

        {/* Right side - Search and Actions */}
        <div className="flex flex-1 justify-end gap-6 items-center">
          {/* Search */}
          <label className="flex flex-col min-w-40 h-10 max-w-64">
            <div className="flex w-full flex-1 items-stretch rounded-lg h-full bg-slate-100 dark:bg-slate-800">
              <div className="text-slate-500 flex items-center justify-center pl-4">
                <span className="material-icons text-xl">search</span>
              </div>
              <input
                className="flex w-full min-w-0 flex-1 border-none bg-transparent focus:ring-0 text-sm px-3"
                placeholder="Search groups or cards..."
                value=""
                readOnly
              />
            </div>
          </label>

          {/* Actions */}
          <div className="flex gap-1 items-center">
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
              onClick={handleReset}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
              title="Reset to default"
            >
              <span className="material-icons text-[22px]">restart_alt</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        {viewMode === "architect" ? (
          <ArchitectView
            onAddCard={handleAddCard}
            onEditCard={handleEditCard}
            onEditGroup={handleOpenGroupSettings}
            onEditStructure={handleEditStructure}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
          />
        ) : viewMode === "network" ? (
          <NetworkView
            onNodeClick={handleEditCard}
            editingCardId={editingCard?.id}
            onEditStructure={handleEditStructure}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
          />
        ) : (
          <HierarchyArchitect
            onClose={handleCloseStructure}
            onEditGroup={handleOpenGroupSettings}
            onAddGroup={handleAddGroup}
          />
        )}
      </main>

      {/* Modals */}
      <ErrorBoundary>
        <ObjectModal
          key={editingCard?.id ?? creationContext?.groupId ?? "new"}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          groupId={creationContext?.groupId}
          initialCategory={creationContext?.category}
          card={cardToEdit ?? undefined}
        />
        {settingsGroupId && (
          <GroupSettingsPage
            isOpen={isGroupSettingsOpen}
            groupId={settingsGroupId}
            onClose={handleCloseGroupSettings}
            onViewHierarchy={handleViewHierarchy}
          />
        )}
      </ErrorBoundary>
    </div>
  );
}

export default App;
