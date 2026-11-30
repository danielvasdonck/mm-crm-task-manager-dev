import { useMemo } from 'react';
import type { ClientDocument } from '../types/document';

export function useClientWorkspace(documents: ClientDocument[]) {
  return useMemo(() => {
    const dossier = documents.find((d) => d.mergeKey === 'research-dossier');
    const meetingDocs = documents.filter((d) => d.slot === 'MEETINGS');
    const followUpDoc = documents.find((d) => d.mergeKey === 'follow-up-questions');
    const analysisDoc = documents.find((d) => d.mergeKey === 'discovery-analysis');
    const scopingDoc = documents.find((d) => d.mergeKey === 'scoping-brief');
    const proposalDoc =
      documents.find((d) => d.mergeKey === 'proposal-draft') ??
      documents.find(
        (d) =>
          d.slot === 'PROPOSAL' &&
          d.kind === 'PROPOSAL' &&
          d.contentMarkdown?.trim(),
      );
    const workPlanDoc = documents.find((d) => d.mergeKey === 'work-plan');
    const workDraftDocs = documents.filter((d) => d.slot === 'WORK_DRAFT');
    const workFinalDocs = documents.filter((d) => d.slot === 'WORK_FINAL');
    const reportingSummaryDoc = documents.find(
      (d) => d.mergeKey === 'reporting-summary',
    );
    const otherReportingDocs = documents.filter(
      (d) => d.slot === 'REPORTING' && d.mergeKey !== 'reporting-summary',
    );
    const adminPackDoc = documents.find((d) => d.mergeKey === 'admin-pack');
    const otherAdminDocs = documents.filter(
      (d) => d.slot === 'ADMIN' && d.mergeKey !== 'admin-pack',
    );

    const latestMeeting = [...meetingDocs]
      .filter((d) => d.contentMarkdown?.trim())
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0];

    return {
      dossier,
      meetingDocs,
      followUpDoc,
      analysisDoc,
      scopingDoc,
      proposalDoc,
      workPlanDoc,
      workDraftDocs,
      workFinalDocs,
      hasWork: workDraftDocs.length > 0 || workFinalDocs.length > 0,
      reportingSummaryDoc,
      otherReportingDocs,
      adminPackDoc,
      otherAdminDocs,
      latestMeeting,
      hasReportingInputs:
        !!proposalDoc?.contentMarkdown?.trim() ||
        !!workPlanDoc?.contentMarkdown?.trim() ||
        workFinalDocs.length > 0,
      hasProposalForAdmin: !!proposalDoc?.contentMarkdown?.trim(),
    };
  }, [documents]);
}
