import type { LeadStatus, PipelineStage } from '../../types/lead';
import { isLeadReady } from '../../types/lead';

const STEPS = [
  { key: 'intake', label: 'Intake' },
  { key: 'contact', label: 'Contact' },
  { key: 'research', label: 'Research' },
  { key: 'ready', label: 'Ready' },
  { key: 'client', label: 'Client' },
] as const;

type StepKey = (typeof STEPS)[number]['key'];

type LeadStepInput = {
  status: LeadStatus;
  pipelineStage: PipelineStage;
  researchBrief: { id: string } | null;
};

function stepState(
  lead: LeadStepInput,
  stepKey: StepKey,
): 'complete' | 'current' | 'upcoming' {
  const isLead = lead.pipelineStage === 'LEAD';
  const isContact = lead.pipelineStage === 'CONTACT';
  const isClient = lead.pipelineStage === 'CLIENT';
  const hasResearch = !!lead.researchBrief;
  const ready = isLeadReady(lead.status);

  if (lead.pipelineStage === 'ARCHIVED') {
    return stepKey === 'intake' ? 'complete' : 'upcoming';
  }

  switch (stepKey) {
    case 'intake':
      return isLead ? 'current' : 'complete';
    case 'contact':
      if (isLead) return 'upcoming';
      if (isContact && !hasResearch) return 'current';
      return isContact || isClient ? 'complete' : 'upcoming';
    case 'research':
      if (!isContact && !isClient) return 'upcoming';
      if (isContact && !hasResearch) return 'current';
      return hasResearch ? 'complete' : 'upcoming';
    case 'ready':
      if (isClient) return 'complete';
      if (isContact && ready) return 'current';
      if (isContact && hasResearch) return 'upcoming';
      return 'upcoming';
    case 'client':
      return isClient ? 'current' : 'upcoming';
    default:
      return 'upcoming';
  }
}

export function LeadStepper({ lead }: { lead: LeadStepInput }) {
  return (
    <ol className="flex flex-wrap gap-2">
      {STEPS.map((step, i) => {
        const state = stepState(lead, step.key);
        return (
          <li key={step.key} className="flex items-center gap-2">
            {i > 0 && <span className="text-neutral-300">→</span>}
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                state === 'complete'
                  ? 'bg-green-100 text-green-800'
                  : state === 'current'
                    ? 'bg-blue-100 text-blue-800 ring-2 ring-blue-300'
                    : 'bg-stone-100 text-mm-muted'
              }`}
            >
              {i + 1}. {step.label}
              {state === 'complete' ? ' ✓' : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
