import { WebColaView, type WebColaViewProps } from "./WebColaView";
import { OrganizationTree } from "@/components/OrganizationTree";

interface NetworkViewProps extends WebColaViewProps {
  onEditStructure?: () => void;
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
}

export function NetworkView({
  onEditStructure,
  selectedGroupId,
  onSelectGroup,
  ...graphProps
}: NetworkViewProps) {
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
      <div className="relative flex-1 overflow-hidden bg-slate-50 dark:bg-[#141e33]">
        <WebColaView {...graphProps} selectedGroupId={selectedGroupId} />
      </div>
    </div>
  );
}

export default NetworkView;
