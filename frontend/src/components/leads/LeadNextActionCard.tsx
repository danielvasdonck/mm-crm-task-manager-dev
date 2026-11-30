import { Link } from 'react-router-dom';
import type { LeadStatus, PipelineStage } from '../../types/lead';
import { isLeadReady } from '../../types/lead';
import { IntakeChecklist } from '../IntakeChecklist';
import { isIntakeComplete } from '../../utils/lead-intake-status';
import { ActionButton } from './lead-detail.shared';

type Props = {
  lead: {
    id: string;
    status: LeadStatus;
    pipelineStage: PipelineStage;
    clientId: string | null;
    researchBrief: { id: string } | null;
    companyName: string;
    contactName: string;
    email: string;
    website: string | null;
  };
  onAccept: () => void;
  onDisqualify: () => void;
  onMarkSpam: () => void;
  onGenerate: () => void;
  onApproveResearch: () => void;
  onPromote: () => void;
  pending: {
    accept: boolean;
    disqualify: boolean;
    spam: boolean;
    generate: boolean;
    approveResearch: boolean;
    promote: boolean;
  };
};

export function LeadNextActionCard({
  lead,
  onAccept,
  onDisqualify,
  onMarkSpam,
  onGenerate,
  onApproveResearch,
  onPromote,
  pending,
}: Props) {
  if (lead.pipelineStage === 'ARCHIVED') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm font-medium text-red-900">This lead is archived.</p>
      </div>
    );
  }

  if (lead.pipelineStage === 'LEAD') {
    const intakeComplete = isIntakeComplete(lead);
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="text-sm font-medium text-mm-text">Next: review intake and accept</p>
        {!intakeComplete ? (
          <>
            <p className="mt-1 text-sm text-amber-800">
              This lead came in with limited details. Complete intake below before accepting.
            </p>
            <IntakeChecklist lead={lead} />
          </>
        ) : (
          <p className="mt-1 text-sm text-mm-muted">
            Accepting moves this lead to <strong>Contact</strong> and starts research. No client
            record yet — use <strong>Promote</strong> after the dossier is approved.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton onClick={onAccept} disabled={pending.accept || !intakeComplete}>
            {pending.accept ? 'Accepting…' : 'Accept lead'}
          </ActionButton>
          <ActionButton variant="danger" onClick={onDisqualify} disabled={pending.disqualify}>
            Archive (lost)
          </ActionButton>
          <ActionButton variant="danger" onClick={onMarkSpam} disabled={pending.spam}>
            Mark spam
          </ActionButton>
        </div>
      </div>
    );
  }

  if (lead.pipelineStage === 'CONTACT' && lead.status === 'RESEARCH_PENDING' && !lead.researchBrief) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="text-sm font-medium text-mm-text">Next: generate research dossier</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton onClick={onGenerate} disabled={pending.generate}>
            {pending.generate ? 'Generating…' : 'Generate dossier'}
          </ActionButton>
          <ActionButton variant="danger" onClick={onDisqualify} disabled={pending.disqualify}>
            Archive (lost)
          </ActionButton>
        </div>
      </div>
    );
  }

  if (lead.researchBrief && !isLeadReady(lead.status) && lead.pipelineStage === 'CONTACT') {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="text-sm font-medium text-mm-text">Next: review and approve the dossier</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton onClick={onApproveResearch} disabled={pending.approveResearch}>
            {pending.approveResearch ? 'Approving…' : 'Approve dossier'}
          </ActionButton>
          <ActionButton variant="secondary" onClick={onGenerate} disabled={pending.generate}>
            Regenerate
          </ActionButton>
        </div>
      </div>
    );
  }

  if (lead.pipelineStage === 'CONTACT' && isLeadReady(lead.status)) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
        <p className="text-sm font-medium text-green-900">Ready for discovery call</p>
        <p className="mt-1 text-sm text-green-800">
          Scheduling is in cal.com. When you start proposal work, promote to client.
        </p>
        <div className="mt-4">
          <ActionButton onClick={onPromote} disabled={pending.promote}>
            {pending.promote ? 'Promoting…' : 'Start proposal work (Promote)'}
          </ActionButton>
        </div>
      </div>
    );
  }

  if (lead.pipelineStage === 'CLIENT' && lead.clientId) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
        <p className="text-sm font-medium text-green-900">Client — proposal in progress</p>
        <Link
          to={`/clients/${lead.clientId}`}
          className="mt-3 inline-block text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline"
        >
          Open client record →
        </Link>
      </div>
    );
  }

  return null;
}
