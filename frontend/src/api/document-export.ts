import { downloadBlob } from './client';

export type ExportFormat = 'pdf' | 'docx';
export type ExportBundle = 'zip' | 'combined';

export async function downloadDocument(
  documentId: string,
  format: ExportFormat,
  title: string,
) {
  const safe = title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'report';
  await downloadBlob(
    `/documents/${documentId}/export?format=${format}`,
    `${safe}.${format}`,
  );
}

export async function downloadClientReports(
  clientId: string,
  format: ExportFormat,
  bundle: ExportBundle = 'zip',
) {
  const qs = new URLSearchParams({ format, bundle });
  const filename =
    bundle === 'zip' ? `client-reports.zip` : `client-reports.${format}`;
  await downloadBlob(`/clients/${clientId}/documents/export?${qs}`, filename);
}
