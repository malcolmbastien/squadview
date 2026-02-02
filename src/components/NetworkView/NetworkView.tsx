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
  groupId?: string;
}

export function NetworkView({
  onNodeClick,
  editingCardId,
  groupId,
}: NetworkViewProps) {
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        background: themeColors.background,
        borderRadius: "12px",
        overflow: "hidden",
      }}
    >
      <WebColaView
        onNodeClick={onNodeClick}
        editingCardId={editingCardId}
        groupId={groupId}
      />
    </div>
  );
}

export default NetworkView;
