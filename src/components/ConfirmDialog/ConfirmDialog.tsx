import { useConfirmStore } from '@/stores/confirmStore';

export function ConfirmDialog() {
  const request = useConfirmStore((state) => state.request);
  const close = useConfirmStore((state) => state.close);
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={request.title}
        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900"
      >
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{request.title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{request.description}</p>

        {request.criticalityNote && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
            {request.criticalityNote}
          </p>
        )}

        {request.findings && request.findings.length > 0 && (
          <div className="mt-3 max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
              Issues after this change
            </p>
            {request.findings.slice(0, 8).map((finding) => (
              <p key={finding.id} className="text-xs text-slate-600 dark:text-slate-300">
                • {finding.message}
              </p>
            ))}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={close}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              request.onConfirm();
              close();
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            {request.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
