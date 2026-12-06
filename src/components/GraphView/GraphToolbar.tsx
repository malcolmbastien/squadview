export interface GraphToolbarProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onRelayout: () => void;
  onExport: (format: 'png' | 'svg') => void;
  connecting: boolean;
  labelsVisible: boolean;
  onToggleLabels: () => void;
}

interface ToolbarButtonProps {
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
}

/** Single icon button shared by every toolbar action. */
function ToolbarButton({ icon, label, onClick, active }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
        active
          ? 'bg-primary/10 text-primary dark:bg-primary/20'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white'
      }`}
    >
      <span className="material-icons text-lg" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}

export function GraphToolbar({
  onZoomIn,
  onZoomOut,
  onFit,
  onRelayout,
  onExport,
  connecting,
  labelsVisible,
  onToggleLabels,
}: GraphToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Graph controls"
      aria-orientation="horizontal"
      className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white/90 p-1 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/90"
    >
      <ToolbarButton icon="zoom_in" label="Zoom in" onClick={onZoomIn} />
      <ToolbarButton icon="zoom_out" label="Zoom out" onClick={onZoomOut} />
      <ToolbarButton icon="fit_screen" label="Fit graph to screen" onClick={onFit} />
      <ToolbarButton icon="restart_alt" label="Relayout graph" onClick={onRelayout} />

      <span
        className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700"
        aria-hidden="true"
      />

      <ToolbarButton
        icon="download"
        label="Export as PNG"
        onClick={() => onExport('png')}
      />
      <ToolbarButton
        icon="code"
        label="Export as SVG"
        onClick={() => onExport('svg')}
      />

      <ToolbarButton
        icon={labelsVisible ? "label" : "label_off"}
        label={labelsVisible ? "Hide connector labels" : "Show connector labels"}
        onClick={onToggleLabels}
        active={labelsVisible}
      />

      {connecting && (
        <span
          role="status"
          className="ml-1 whitespace-nowrap rounded bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary dark:bg-primary/20"
        >
          Shift-drag node → node to connect
        </span>
      )}
    </div>
  );
}

export default GraphToolbar;
