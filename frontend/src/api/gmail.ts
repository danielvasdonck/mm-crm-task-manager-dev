import { api } from './client';

export interface GmailStatus {
  connected: boolean;
  email: string | null;
  lastSyncedAt: string | null;
}

export interface GmailSyncResult {
  scanned: number;
  imported: number;
  skipped: number;
  skippedFiltered?: number;
  skippedDuplicate?: number;
  syncedAt: string;
}

export function getGmailStatus() {
  return api<GmailStatus>('/gmail/status');
}

export function syncGmail() {
  return api<GmailSyncResult>('/gmail/sync', { method: 'POST' });
}

export function getGmailAuthUrl() {
  const base = import.meta.env.VITE_API_URL ?? '/api/v1';
  return `${base}/gmail/auth`;
}