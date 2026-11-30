export type Tab =
  | 'overview'
  | 'activity'
  | 'source'
  | 'analysis'
  | 'strategy'
  | 'meetings'
  | 'proposal'
  | 'work'
  | 'reporting'
  | 'admin'
  | 'contacts'
  | 'intelligence'
  | 'knowledge';

export const CLIENT_TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'activity', label: 'Activity' },
  { id: 'intelligence', label: 'Intelligence' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'source', label: 'Source' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'meetings', label: 'Meetings' },
  { id: 'proposal', label: 'Proposal' },
  { id: 'work', label: 'Work' },
  { id: 'reporting', label: 'Reporting' },
  { id: 'admin', label: 'Admin' },
  { id: 'contacts', label: 'Contacts' },
];

export const VALID_CLIENT_TABS = new Set<Tab>(CLIENT_TABS.map((t) => t.id));