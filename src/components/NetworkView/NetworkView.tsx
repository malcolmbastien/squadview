import { useThemeStore } from "@/stores/themeStore";
import { WebColaView } from "./WebColaView";
import { OrganizationTree } from "@/components/OrganizationTree";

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
  onEditStructure?: () => void;
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
}

export function NetworkView({
  onNodeClick,
  editingCardId,
  onEditStructure,
  selectedGroupId,
  onSelectGroup,
}: NetworkViewProps) {
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Sidebar Navigation - Organization Tree */}
      <aside className="w-72 bg-white dark:bg-[#1a212e] border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 p-4">
        <OrganizationTree
          selectedGroupId={selectedGroupId}
          onSelectGroup={onSelectGroup}
          onEditStructure={onEditStructure}
        />
      </aside>

      {/* Network Graph Area */}
      <div
        className="flex-1 relative"
        style={{
          background: themeColors.background,
          overflow: "hidden",
        }}
      >
        <WebColaView
          onNodeClick={onNodeClick}
          editingCardId={editingCardId}
          selectedGroupId={selectedGroupId}
        />
      </div>
    </div>
  );
}

export default NetworkView;
