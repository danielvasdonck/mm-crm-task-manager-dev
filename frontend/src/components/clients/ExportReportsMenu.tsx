import { useState } from 'react';
import {
  downloadClientReports,
  type ExportBundle,
  type ExportFormat,
} from '../../api/document-export';

type Props = {
  clientId: string;
  disabled?: boolean;
};

export function ExportReportsMenu({ clientId, disabled }: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(
    key: string,
    format: ExportFormat,
    bundle: ExportBundle,
  ) {
    setError(null);
    setLoading(key);
    try {
      await downloadClientReports(clientId, format, bundle);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-xl border border-mm-border bg-mm-surface p-4">
      <p className="text-sm font-semibold text-mm-text">Download all reports</p>
      <p className="mt-1 text-xs text-mm-muted">
        Export every generated document as PDF or Word.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled || !!loading}
          onClick={() => run('pdf-zip', 'pdf', 'zip')}
          className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
        >
          {loading === 'pdf-zip' ? 'Exporting…' : 'All PDF (ZIP)'}
        </button>
        <button
          type="button"
          disabled={disabled || !!loading}
          onClick={() => run('docx-zip', 'docx', 'zip')}
          className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
        >
          {loading === 'docx-zip' ? 'Exporting…' : 'All DOCX (ZIP)'}
        </button>
        <button
          type="button"
          disabled={disabled || !!loading}
          onClick={() => run('pdf-combined', 'pdf', 'combined')}
          className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
        >
          {loading === 'pdf-combined' ? 'Exporting…' : 'Combined PDF'}
        </button>
        <button
          type="button"
          disabled={disabled || !!loading}
          onClick={() => run('docx-combined', 'docx', 'combined')}
          className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
        >
          {loading === 'docx-combined' ? 'Exporting…' : 'Combined DOCX'}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
