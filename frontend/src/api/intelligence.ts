import { api } from './client';

export type WatchStatus = {
  id: string;
  enabled: boolean;
  cadence: string;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleWeekday: number | null;
  timezone: string;
  scheduleLabel: string;
  nextRunAt: string | null;
  lastScannedAt: string | null;
  hasBaseline: boolean;
  createdAt: string;
};

export type WatchScheduleInput = {
  cadence: 'DAILY' | 'WEEKLY';
  scheduleHour: number;
  scheduleMinute: number;
  scheduleWeekday?: number;
  timezone?: string;
};

export type ActiveWatch = WatchStatus & {
  companyName: string;
  website: string | null;
  entity: { kind: 'lead' | 'client'; id: string } | null;
};

export type MorningBriefItem = {
  insightId: string;
  companyName: string;
  entity: { kind: 'lead' | 'client'; id: string } | null;
  eventType: string;
  category: string;
  title: string;
  whyItMatters: string;
  aiSummary: string;
  suggestedAction: string;
  actionType: string;
  importance: number;
  urgency: string;
  severity: string;
  businessImpact: string;
  judgmentConfidence: number;
  sourceUrl: string | null;
  createdAt: string;
};

export type MorningBrief = {
  greeting: string;
  totalEventsYesterday: number;
  requiringAttention: number;
  activeWatches: ActiveWatch[];
  items: MorningBriefItem[];
};

export type IntelligenceTimeline = {
  narrative: string | null;
  watch: WatchStatus | null;
  events: Array<{
    id: string;
    type: string;
    category: string;
    title: string;
    summary: string;
    sourceUrl: string | null;
    detectionConfidence: number;
    detectedAt: string;
    insight: {
      id: string;
      whyItMatters: string;
      suggestedAction: string;
      actionType: string;
      importance: number;
      severity: string;
      urgency: string;
      status: string;
    } | null;
  }>;
};

export type ScanResult = {
  watchId: string;
  companyName: string;
  eventsFound: number;
  surfaced: number;
  baselined: boolean;
  websiteMissing: boolean;
};

export type IntelligenceClient = {
  id: string;
  name: string;
  website: string | null;
  engagementStage: string;
  watch: WatchStatus | null;
};

export function getMorningBrief() {
  return api<MorningBrief>('/intelligence/morning', { cache: 'no-store' });
}

export function getIntelligenceClients() {
  return api<IntelligenceClient[]>('/intelligence/clients', {
    cache: 'no-store',
  });
}

export function getClientIntelligenceTimeline(clientId: string) {
  return api<IntelligenceTimeline>(
    `/intelligence/clients/${clientId}/timeline`,
    { cache: 'no-store' },
  );
}

export function getLeadIntelligenceTimeline(leadId: string) {
  return api<IntelligenceTimeline>(`/intelligence/leads/${leadId}/timeline`, {
    cache: 'no-store',
  });
}

export function acknowledgeInsight(id: string) {
  return api(`/intelligence/insights/${id}/acknowledge`, { method: 'POST' });
}

export function dismissInsight(id: string) {
  return api(`/intelligence/insights/${id}/dismiss`, { method: 'POST' });
}

export function actOnInsight(id: string) {
  return api<{ insight: unknown; nextHref: string | null }>(
    `/intelligence/insights/${id}/act`,
    { method: 'POST' },
  );
}

export function enableClientWatch(clientId: string) {
  return api<WatchStatus>(`/intelligence/clients/${clientId}/watch`, {
    method: 'POST',
  });
}

export function setWatchEnabled(watchId: string, enabled: boolean) {
  return api<WatchStatus>(`/intelligence/watches/${watchId}/enabled`, {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
}

export function updateWatchSchedule(
  watchId: string,
  schedule: WatchScheduleInput,
) {
  return api<WatchStatus>(`/intelligence/watches/${watchId}/schedule`, {
    method: 'PATCH',
    body: JSON.stringify(schedule),
  });
}

export function scanClient(clientId: string) {
  return api<ScanResult>(`/intelligence/clients/${clientId}/scan`, {
    method: 'POST',
  });
}

export function scanLead(leadId: string) {
  return api<ScanResult>(`/intelligence/leads/${leadId}/scan`, {
    method: 'POST',
  });
}
