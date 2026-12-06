import { useEffect, useState } from 'react';

import type { ExportPayload } from '@/utils/dataPortability';
import { csvToPayload, fromAzureDevOps, fromJira } from '@/utils/bulkImport';

export type BulkImportSource = 'CSV' | 'Jira' | 'Azure DevOps';

interface BulkImportProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (payload: ExportPayload) => void;
}

const SOURCES: BulkImportSource[] = ['CSV', 'Jira', 'Azure DevOps'];

const PLACEHOLDERS: Record<BulkImportSource, string> = {
  CSV: 'groupPath,title,category,type,metadata,connections\nTechnology/Engineering,API Team,TEAMS_UNITS,TEAM,,',
  Jira: 'Paste a JSON array of Jira issues, or CSV in the documented format',
  'Azure DevOps': 'Paste a JSON array of work items, or CSV in the documented format',
};

const parseSource = (source: BulkImportSource, text: string) => {
  if (source === 'Jira') return fromJira(text);
  if (source === 'Azure DevOps') return fromAzureDevOps(text);
  return csvToPayload(text);
};

/** Modal for validating a pasted/uploaded bulk intake before applying it. */
export function BulkImport({ isOpen, onClose, onApply }: BulkImportProps) {
  const [source, setSource] = useState<BulkImportSource>('CSV');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<ReturnType<typeof parseSource> | null>(null);
  const [fileError, setFileError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleClose = () => {
    setResult(null);
    setText('');
    setFileName('');
    setFileError('');
    onClose();
  };

  const handleValidate = () => {
    if (!text.trim()) {
      setResult({ success: false, error: ['Paste data or choose a CSV file first.'] });
      return;
    }
    setResult(parseSource(source, text));
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setFileError('');
    setResult(null);
    try {
      setText(await file.text());
    } catch {
      setFileError('Could not read the selected file.');
    }
  };

  const handleConfirm = () => {
    if (!result?.success) return;
    onApply(result.data);
    handleClose();
  };

  if (!isOpen) return null;

  const errors = result && !result.success ? result.error : [];
  const counts = result?.success
    ? {
        groups: result.data.groups.length,
        cards: result.data.cards.length,
        connections: result.data.connections.length,
      }
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-import-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-background-dark"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 id="bulk-import-title" className="text-lg font-bold text-gray-900 dark:text-white">
              Bulk Import
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              CSV columns: groupPath, title, category, type, metadata, connections
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bulk import"
            className="rounded p-1 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div>
            <label
              htmlFor="bulk-import-source"
              className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Source
            </label>
            <select
              id="bulk-import-source"
              value={source}
              onChange={(event) => {
                setSource(event.target.value as BulkImportSource);
                setResult(null);
              }}
              className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-background-dark dark:text-white"
            >
              {SOURCES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bulk-import-text"
              className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Paste data
            </label>
            <textarea
              id="bulk-import-text"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setResult(null);
              }}
              rows={10}
              spellCheck={false}
              placeholder={PLACEHOLDERS[source]}
              className="w-full resize-y rounded border border-gray-200 bg-white p-3 font-mono text-xs text-gray-900 dark:border-gray-700 dark:bg-background-dark dark:text-white"
            />
          </div>

          {source === 'CSV' && (
            <div>
              <label
                htmlFor="bulk-import-file"
                className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Or upload a CSV file
              </label>
              <input
                id="bulk-import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  void handleFile(event.target.files?.[0]);
                }}
                className="block w-full text-xs text-gray-600 file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-1 dark:text-gray-400 dark:file:bg-gray-800"
              />
              {fileName && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Loaded: {fileName}</p>
              )}
              {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleValidate}
              className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Validate
            </button>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Validation never changes your data until you confirm.
            </span>
          </div>

          {errors.length > 0 && (
            <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 dark:border-red-800 dark:bg-red-950/40">
              <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                {errors.length} problem{errors.length === 1 ? '' : 's'} found:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-700 dark:text-red-300">
                {errors.map((error, index) => (
                  <li key={`${error}-${index}`}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          {counts && (
            <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200">
              Ready to import: {counts.groups} group{counts.groups === 1 ? '' : 's'},{' '}
              {counts.cards} card{counts.cards === 1 ? '' : 's'}, {counts.connections} connection
              {counts.connections === 1 ? '' : 's'}.
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 px-6 py-4 dark:border-gray-800">
          <button
            type="button"
            onClick={handleClose}
            className="rounded border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!counts}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Confirm Import
          </button>
        </div>
      </div>
    </div>
  );
}

export default BulkImport;
