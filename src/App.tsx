import { useState, useCallback, useEffect } from "react";
import { ArchitectView } from "./components/ArchitectView/ArchitectView";
import { NetworkView } from "./components/NetworkView/NetworkView.tsx";
import { CardDrawer } from "./components/CardDrawer/CardDrawer";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { useCardStore } from "./stores/cardStore";
import { useThemeStore } from "./stores/themeStore";
import { 
  Category 
} from "./types";

type ViewMode = "architect" | "network";

function App() {
  const [viewMode, setViewMode] = useState<ViewMode>("architect");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [creationContext, setCreationContext] = useState<{
    groupId: string;
    category: Category;
  } | null>(null);

  const { cards, getCard, resetToDefault } = useCardStore();
  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const [dimensions, setDimensions] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1200,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
  });

  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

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
      {/* Header with View Toggle */}
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
            <button
              onClick={() => setViewMode("architect")}
              className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-200 flex items-center gap-2 ${
                viewMode === "architect"
                  ? "bg-white dark:bg-slate-700 shadow-sm text-primary"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-sm">grid_view</span>
              Architectural Overview
            </button>
            <button
              onClick={() => setViewMode("network")}
              className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-200 flex items-center gap-2 ${
                viewMode === "network"
                  ? "bg-white dark:bg-slate-700 shadow-sm text-primary"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <span className="material-icons text-sm">hub</span>
              Dependency Network
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              if (window.confirm("Are you sure you want to reset all data to default? This will wipe your current changes.")) {
                resetToDefault();
              }
            }}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-all duration-200 flex items-center justify-center"
            title="Reset to default data"
          >
            <span className="material-icons text-xl">restart_alt</span>
          </button>

          <button
            onClick={toggleDarkMode}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-all duration-200 flex items-center justify-center"
            title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDarkMode ? (
              <span className="material-icons text-xl text-amber-400">
                light_mode
              </span>
            ) : (
              <span className="material-icons text-xl">dark_mode</span>
            )}
          </button>

          <div className="flex items-center ml-4 border-l border-slate-200 dark:border-slate-700 pl-4">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white font-bold text-xs">
              JD
            </div>
            <div className="ml-2 hidden sm:block text-left">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-none">
                John Doe
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                Portfolio Manager
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        {viewMode === "architect" ? (
          <ArchitectView onAddCard={handleAddCard} onEditCard={handleEditCard} />
        ) : (
          <NetworkView
            width={dimensions.width}
            height={dimensions.height - 64}
            onNodeClick={handleEditCard}
          />
        )}
      </main>

      {/* Property Drawer */}
      <ErrorBoundary>
        <CardDrawer
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          card={cardToEdit}
          creationContext={creationContext}
        />
      </ErrorBoundary>
    </div>
  );
}

export default App;
