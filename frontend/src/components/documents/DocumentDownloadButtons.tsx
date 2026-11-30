import { useState } from 'react';
import { downloadDocument, type ExportFormat } from '../../api/document-export';

type Props = {
  documentId: string;
  title: string;
  label?: string;
  disabled?: boolean;
};

export function DocumentDownloadButtons({
  documentId,
  title,
  label,
  disabled,
}: Props) {
  const [loading, setLoading] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(format: ExportFormat) {
    setError(null);
    setLoading(format);
    try {
      await downloadDocument(documentId, format, title);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && (
        <span className="text-xs font-medium text-mm-muted">{label}</span>
      )}
      <button
        type="button"
        disabled={disabled || !!loading}
        onClick={() => run('pdf')}
        className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
      >
        {loading === 'pdf' ? '…' : 'PDF'}
      </button>
      <button
        type="button"
        disabled={disabled || !!loading}
        onClick={() => run('docx')}
        className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
      >
        {loading === 'docx' ? '…' : 'DOCX'}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
