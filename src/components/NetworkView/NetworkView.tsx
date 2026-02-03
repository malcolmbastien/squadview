import { useThemeStore } from "@/stores/themeStore";
import { WebColaView } from "./WebColaView";

// Colors for light/dark mode
const COLORS = {
  light: {
    background: "#f8fafc",
  },
  dark: {
    background: "#0f172a",
  },
};

interface NetworkViewProps {
  onNodeClick?: (card: import("@/types").Card) => void;
  editingCardId?: string;
}

export function NetworkView({ onNodeClick, editingCardId }: NetworkViewProps) {
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0">
        <div className="p-5">
          <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
            View Mode
          </h3>
          <nav className="space-y-1">
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-primary/10 text-primary group">
              <span className="material-icons text-[20px]">hub</span>
              <span className="text-sm font-semibold">Full Hierarchy</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <span className="material-icons text-[20px]">corporate_fare</span>
              <span className="text-sm font-medium">Departmental</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <span className="material-icons text-[20px]">public</span>
              <span className="text-sm font-medium">Geographic</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <span className="material-icons text-[20px]">rocket_launch</span>
              <span className="text-sm font-medium">Project-Based</span>
            </button>
          </nav>
        </div>
      </aside>

      {/* Network Graph Area */}
      <div
        className="flex-1 relative"
        style={{
          background: themeColors.background,
          overflow: "hidden",
        }}
      >
        <WebColaView onNodeClick={onNodeClick} editingCardId={editingCardId} />
      </div>
    </div>
  );
}

export default NetworkView;
