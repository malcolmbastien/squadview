import { useEffect } from 'react';

import { STARTER_TEMPLATES } from '@/constants/templates';
import type { ExportPayload } from '@/utils/dataPortability';

interface TemplatePickerProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (payload: ExportPayload) => void;
}

/** Modal catalog of built-in starter models for a new organization. */
export function TemplatePicker({ isOpen, onClose, onApply }: TemplatePickerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-picker-title"
        className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-background-dark"
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-gray-800">
          <div>
            <h2
              id="template-picker-title"
              className="text-[#111318] text-xl font-bold leading-tight tracking-[-0.015em] dark:text-white"
            >
              New from template
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Start with a realistic model, then make it your own.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close template picker"
            onClick={onClose}
            className="material-icons rounded p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            close
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto p-6">
          {STARTER_TEMPLATES.map((template) => {
            const { groups, cards, connections } = template.payload;
            return (
              <article
                key={template.id}
                className="flex flex-col gap-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[#111318] dark:text-white">
                      {template.name}
                    </h3>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                      {template.description}
                    </p>
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {groups.length} groups · {cards.length} cards ·{' '}
                      {connections.length} connections
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Apply ${template.name} template`}
                    onClick={() => onApply(template.payload)}
                    className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Apply
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default TemplatePicker;
