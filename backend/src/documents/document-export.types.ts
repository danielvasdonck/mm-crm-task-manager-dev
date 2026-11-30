export type ExportableDocument = {
  filenameBase: string;
  title: string;
  markdown: string;
};

export const EXPORT_ORDER: {
  mergeKey?: string;
  slot?: string;
  prefix: string;
  label: string;
}[] = [
  { mergeKey: 'research-dossier', prefix: '00', label: 'Research dossier' },
  {
    mergeKey: 'discovery-analysis',
    prefix: '01',
    label: 'Situational analysis',
  },
  {
    mergeKey: 'follow-up-questions',
    prefix: '02',
    label: 'Follow-up questions',
  },
  { mergeKey: 'scoping-brief', prefix: '03', label: 'Scoping brief' },
  { mergeKey: 'proposal-draft', prefix: '04', label: 'Proposal' },
  { slot: 'MEETINGS', prefix: '05', label: 'Meeting notes' },
  { mergeKey: 'work-plan', prefix: '06', label: 'Work plan' },
  { slot: 'WORK_DRAFT', prefix: '07', label: 'Work draft' },
  { slot: 'WORK_FINAL', prefix: '08', label: 'Work final' },
  { mergeKey: 'reporting-summary', prefix: '09', label: 'Reporting summary' },
  { slot: 'REPORTING', prefix: '10', label: 'Reporting' },
  { mergeKey: 'admin-pack', prefix: '11', label: 'Admin pack' },
  { slot: 'ADMIN', prefix: '12', label: 'Admin' },
];
