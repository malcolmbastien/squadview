import { useEffect, useState, useRef, useCallback } from "react";
import { NetworkView } from "@/components/NetworkView";
import { ArchitectView } from "@/components/ArchitectView";
import { CardDrawer } from "@/components/CardDrawer";
import { ErrorBoundary } from "@/components/ErrorBoundary/ErrorBoundary";
import { useCardStore } from "@/stores/cardStore";
import { useThemeStore } from "@/stores/themeStore";
import {
  Category,
  CardType,
  ConnectionType,
  ConnectionStrength,
} from "@/types";
import { DEFAULT_TIERS } from "@/constants";

type ViewMode = "architect" | "network";

function App() {
  const [viewMode, setViewMode] = useState<ViewMode>("architect");
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [creationContext, setCreationContext] = useState<{
    tierId: string;
    category: Category;
  } | null>(null);
  const initializedRef = useRef(false);

  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const addCard = useCardStore((state) => state.addCard);
  const addConnection = useCardStore((state) => state.addConnection);
  const clear = useCardStore((state) => state.clear);
  const cards = useCardStore((state) => state.cards);
  const getCard = useCardStore((state) => state.getCard);

  // Handle window resize
  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: window.innerWidth - 48,
        height: window.innerHeight - 120,
      });
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  // Initialize sample data only once
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // Clear existing data and create sample data
    clear();

    // Create sample cards for each tier
    const strategicTeam = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Executive Team",
      description: "C-level leadership team",
      metadata: { members: ["CEO", "CPO", "CTO"], teamType: "STREAM_ALIGNED" },
    });

    const strategicRitual = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Quarterly Planning",
      description: "Strategic planning session",
      metadata: { frequency: "QUARTERLY", attendees: ["CEO", "CPO", "CTO"] },
    });

    const portfolioTeam1 = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Product Team Alpha",
      description: "Primary product development team",
      metadata: {
        members: ["PM", "Lead Dev", "Designer"],
        teamType: "STREAM_ALIGNED",
      },
    });

    const portfolioTeam2 = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Platform Team",
      description: "Infrastructure and platform team",
      metadata: {
        members: ["Platform Lead", "SRE", "DevOps"],
        teamType: "PLATFORM",
      },
    });

    const team1 = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Frontend Squad",
      description: "UI/UX implementation team",
      metadata: {
        members: ["FE Lead", "FE Dev 1", "FE Dev 2"],
        teamType: "STREAM_ALIGNED",
      },
    });

    const team2 = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Backend Squad",
      description: "API and services team",
      metadata: {
        members: ["BE Lead", "BE Dev 1", "BE Dev 2"],
        teamType: "STREAM_ALIGNED",
      },
    });

    const demand1 = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Market Expansion",
      description: "New market opportunities",
      metadata: { demandType: "MARKET", originTier: DEFAULT_TIERS[0].id },
    });

    const work1 = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Sprint Board",
      description: "Active sprint board",
      metadata: {},
    });

    const work2 = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Mobile App Redesign",
      description: "Complete redesign of mobile application for Q2",
      metadata: {},
    });

    // Create connections
    addConnection(
      strategicTeam.id,
      strategicRitual.id,
      ConnectionType.HOSTS,
      ConnectionStrength.STRONG,
    );
    addConnection(
      strategicTeam.id,
      portfolioTeam1.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      strategicTeam.id,
      portfolioTeam2.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      portfolioTeam1.id,
      team1.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      portfolioTeam1.id,
      team2.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      portfolioTeam2.id,
      team2.id,
      ConnectionType.INFORMS,
      ConnectionStrength.WEAK,
    );
    addConnection(
      team1.id,
      team2.id,
      ConnectionType.DEPENDS_ON,
      ConnectionStrength.STRONG,
    );
    addConnection(
      demand1.id,
      strategicTeam.id,
      ConnectionType.INFORMS,
      ConnectionStrength.STRONG,
    );
    addConnection(
      team1.id,
      work1.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      portfolioTeam1.id,
      work2.id,
      ConnectionType.MANAGES,
      ConnectionStrength.STRONG,
    );
    addConnection(
      work2.id,
      work1.id,
      ConnectionType.INFORMS,
      ConnectionStrength.WEAK,
    );
  }, [addCard, addConnection, clear]);

  const handleAddCard = useCallback((tierId: string, category: Category) => {
    setCreationContext({ tierId, category });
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
      className={`w-screen h-screen flex flex-col bg-white dark:bg-slate-900 dark-transition ${isDarkMode ? "dark" : ""}`}
    >
      {/* Header with View Toggle */}
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
            <button
              onClick={() => setViewMode("architect")}
              className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-200 ${
                viewMode === "architect"
                  ? "bg-white dark:bg-slate-700 shadow-sm text-primary"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              Architectural Overview
            </button>
            <button
              onClick={() => setViewMode("network")}
              className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-200 ${
                viewMode === "network"
                  ? "bg-white dark:bg-slate-700 shadow-sm text-primary"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              Dependency Network
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={toggleDarkMode}
            className="ml-4 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-all duration-200 flex items-center justify-center"
            title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDarkMode ? (
              <span className="material-icons text-lg">light_mode</span>
            ) : (
              <span className="material-icons text-lg">dark_mode</span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden bg-white dark:bg-slate-900 dark-transition">
        {viewMode === "architect" ? (
          <ArchitectView
            onAddCard={handleAddCard}
            onEditCard={handleEditCard}
          />
        ) : (
          <div className="p-4 h-full">
            <NetworkView
              width={dimensions.width}
              height={dimensions.height}
              onNodeClick={handleEditCard}
            />
          </div>
        )}
      </main>

      {/* Card Drawer */}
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
