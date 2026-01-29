import { useState, useCallback, useEffect, useRef } from "react";
import { ArchitectView } from "./components/ArchitectView/ArchitectView";
import { NetworkView } from "./components/NetworkView/NetworkView";
import { CardDrawer } from "./components/CardDrawer/CardDrawer";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { useCardStore } from "./stores/cardStore";
import { useThemeStore } from "./stores/themeStore";
import { DEFAULT_TIERS } from "./constants";
import { 
  Category, 
  CardType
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
    tierId: string;
    category: Category;
  } | null>(null);

  const { cards, addCard, addConnection, getCard, clear } = useCardStore();
  const { isDarkMode, toggleDarkMode } = useThemeStore();
  const initializedRef = useRef(false);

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

  // Initialize sample data only once
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // Clear existing data and create sample data
    clear();

    // --- STRATEGIC TIER ---
    const bizStrategy = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Business Strategy",
      description: "New market opportunities",
      metadata: { demandType: "MARKET" },
    });

    const execTeam = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Executive Team",
      description: "C-level leadership team",
      metadata: { members: ["CEO", "CPO", "CTO"], teamType: "STREAM_ALIGNED" },
    });

    const quarterlyPlanning = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Quarterly Planning",
      description: "Strategic planning session",
      metadata: { frequency: "QUARTERLY", attendees: ["CEO", "CPO", "CTO"] },
    });

    const strategyBoard = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Strategy Board",
      metadata: {},
    });

    const strategicObjectives = addCard({
      tierId: DEFAULT_TIERS[0].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Strategic Objectives",
      metadata: {},
    });

    // --- PORTFOLIO TIER ---
    const okrsPortfolio = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "OKRS",
      metadata: {},
    });

    const regulatory = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Regulatory",
      metadata: {},
    });

    const bizTeam = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Business Team",
      metadata: {},
    });

    const platformTeam = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Platform Team",
      description: "Infrastructure and platform team",
      metadata: { members: ["Platform Lead", "SRE", "Devops"], teamType: "PLATFORM" },
    });

    const bizUpdate = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Business Update",
      metadata: { frequency: "MONTHLY" },
    });

    const portfolioReview = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Portfolio Review",
      metadata: { frequency: "WEEKLY" },
    });

    const portfolioBoard = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Portfolio Board",
      metadata: {},
    });

    const programs = addCard({
      tierId: DEFAULT_TIERS[1].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Programs",
      metadata: {},
    });

    // --- TEAM TIER ---
    const customerFeedback = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Customer Feedback",
      metadata: {},
    });

    const okrsTeam = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "OKRS",
      metadata: {},
    });

    const productRoadmap = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.SOURCES_OF_DEMAND,
      type: CardType.DEMAND,
      title: "Product Roadmap",
      metadata: {},
    });

    const penetrationTeam = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Penetration Team",
      description: "API and services team",
      metadata: { members: ["BE Lead", "BE Dev 1", "BE Dev 2"], teamType: "COMPLICATED_SUBSYSTEM" },
    });

    const servicesTeam = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.TEAMS_UNITS,
      type: CardType.TEAM,
      title: "Services Team",
      description: "UI/UX implementation team",
      metadata: { members: ["FE Lead", "FE Dev 1", "FE Dev 2"], teamType: "STREAM_ALIGNED" },
    });

    const backlogReview = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Backlog Review",
      metadata: { frequency: "MONTHLY" },
    });

    const customerDemo = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Customer Demo",
      metadata: { frequency: "WEEKLY" },
    });

    const dailyStandup = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Daily Standup",
      metadata: { frequency: "DAILY" },
    });

    const gemba = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Gemba",
      metadata: { frequency: "WEEKLY" },
    });

    const sprintPlanning = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.RITUALS_MEETINGS,
      type: CardType.RITUAL,
      title: "Sprint Planning",
      metadata: { frequency: "BI_WEEKLY" },
    });

    const sprintBoard = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.DELIVERY_BOARDS,
      type: CardType.WORK,
      title: "Sprint Board",
      description: "Active sprint board",
      metadata: {},
    });

    const bugFixes = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Bug Fixes",
      metadata: {},
    });

    const features = addCard({
      tierId: DEFAULT_TIERS[2].id,
      category: Category.WORK_ITEMS,
      type: CardType.WORK_ITEM,
      title: "Features",
      metadata: {},
    });

    // --- CONNECTIONS ---

    // Strategic Connections
    addConnection(bizStrategy.id, execTeam.id, "TARGET_TO_SOURCE", undefined, undefined, "Sourced from");
    addConnection(bizStrategy.id, strategicObjectives.id, "SOURCE_TO_TARGET", undefined, undefined, "Defines");
    addConnection(execTeam.id, quarterlyPlanning.id, "BIDIRECTIONAL", undefined, undefined, "Participates in");
    addConnection(execTeam.id, platformTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Sponsors");
    addConnection(execTeam.id, okrsPortfolio.id, "SOURCE_TO_TARGET", undefined, undefined, "Owns");
    addConnection(quarterlyPlanning.id, strategyBoard.id, "SOURCE_TO_TARGET", undefined, undefined, "Updates");
    addConnection(strategyBoard.id, programs.id, "SOURCE_TO_TARGET", undefined, undefined, "Tracks");
    addConnection(strategyBoard.id, strategicObjectives.id, "SOURCE_TO_TARGET", undefined, undefined, "Visualizes");

    // Portfolio Connections
    addConnection(okrsPortfolio.id, platformTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Guides");
    addConnection(regulatory.id, platformTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Governs");
    addConnection(bizTeam.id, bizUpdate.id, "BIDIRECTIONAL", undefined, undefined, "Presents at");
    addConnection(platformTeam.id, portfolioReview.id, "BIDIRECTIONAL", undefined, undefined, "Reviews at");
    addConnection(platformTeam.id, okrsTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Enables");
    addConnection(bizUpdate.id, servicesTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Informs");
    addConnection(portfolioReview.id, portfolioBoard.id, "SOURCE_TO_TARGET", undefined, undefined, "Syncs with");
    addConnection(portfolioBoard.id, programs.id, "SOURCE_TO_TARGET", undefined, undefined, "Visualizes");
    addConnection(portfolioBoard.id, features.id, "SOURCE_TO_TARGET", undefined, undefined, "Tracks");
    addConnection(programs.id, strategyBoard.id, "TARGET_TO_SOURCE", undefined, undefined, "Rolls up to");

    // Team Connections
    addConnection(customerFeedback.id, bugFixes.id, "SOURCE_TO_TARGET", undefined, undefined, "Identifies");
    addConnection(customerFeedback.id, features.id, "SOURCE_TO_TARGET", undefined, undefined, "Requests");
    addConnection(okrsTeam.id, features.id, "SOURCE_TO_TARGET", undefined, undefined, "Drives");
    addConnection(productRoadmap.id, features.id, "SOURCE_TO_TARGET", undefined, undefined, "Contains");
    addConnection(penetrationTeam.id, servicesTeam.id, "NEUTRAL", undefined, undefined, "Collaborates with");
    addConnection(servicesTeam.id, sprintBoard.id, "SOURCE_TO_TARGET", undefined, undefined, "Updates");
    addConnection(servicesTeam.id, backlogReview.id, "BIDIRECTIONAL", undefined, undefined, "Attends");
    addConnection(servicesTeam.id, customerDemo.id, "BIDIRECTIONAL", undefined, undefined, "Presents");
    addConnection(servicesTeam.id, dailyStandup.id, "BIDIRECTIONAL", undefined, undefined, "Syncs");
    addConnection(servicesTeam.id, gemba.id, "BIDIRECTIONAL", undefined, undefined, "Participates");
    addConnection(servicesTeam.id, sprintPlanning.id, "BIDIRECTIONAL", undefined, undefined, "Plans at");
    addConnection(gemba.id, bizTeam.id, "SOURCE_TO_TARGET", undefined, undefined, "Connects to");
    addConnection(sprintBoard.id, bugFixes.id, "SOURCE_TO_TARGET", undefined, undefined, "Tracks");
    addConnection(sprintBoard.id, features.id, "SOURCE_TO_TARGET", undefined, undefined, "Tracks");
    addConnection(features.id, portfolioBoard.id, "TARGET_TO_SOURCE", undefined, undefined, "Rolls up to");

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
            onClick={toggleDarkMode}
            className="ml-4 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-all duration-200 flex items-center justify-center"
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
