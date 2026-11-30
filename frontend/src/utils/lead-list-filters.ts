import { LEAD_TAB_STATUSES, type Lead, type LeadTab } from '../types/lead';

export function filterLeadsByTab(leads: Lead[], tab: LeadTab): Lead[] {
  if (tab === 'all') return leads;
  if (tab === 'disqualified') {
    return leads.filter(
      (l) => l.pipelineStage === 'ARCHIVED' || l.status === 'DISQUALIFIED',
    );
  }
  if (tab === 'needs_review') {
    return leads.filter((l) => l.pipelineStage === 'LEAD');
  }
  if (tab === 'research') {
    return leads.filter(
      (l) =>
        l.pipelineStage === 'CLIENT' ||
        (l.pipelineStage === 'CONTACT' &&
          !LEAD_TAB_STATUSES.ready.includes(l.status)),
    );
  }
  if (tab === 'ready') {
    return leads.filter(
      (l) =>
        l.pipelineStage === 'CONTACT' &&
        LEAD_TAB_STATUSES.ready.includes(l.status),
    );
  }
  return leads;
}

export function countLeadsByTab(leads: Lead[]): Record<LeadTab, number> {
  return {
    needs_review: filterLeadsByTab(leads, 'needs_review').length,
    research: filterLeadsByTab(leads, 'research').length,
    ready: filterLeadsByTab(leads, 'ready').length,
    disqualified: filterLeadsByTab(leads, 'disqualified').length,
    all: leads.length,
  };
}
