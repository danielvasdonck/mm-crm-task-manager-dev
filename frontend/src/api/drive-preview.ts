import { api } from './client';

export type DriveFilePreview = {
  name: string | null;
  mimeType: string | null;
  description: string | null;
  modifiedTime: string | null;
  thumbnailDataUrl: string | null;
};

export function getDriveFilePreview(fileId: string, resourceKey?: string) {
  const query = resourceKey ? `?resourceKey=${encodeURIComponent(resourceKey)}` : '';
  return api<DriveFilePreview>(
    `/gmail/drive-preview/${encodeURIComponent(fileId)}${query}`,
  );
}
