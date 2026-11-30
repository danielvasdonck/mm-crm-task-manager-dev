import { useState } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import type { LeadDetail as LeadDetailType } from '../../types/lead';
import { EditableResearchBrief } from '../documents/EditableResearchBrief';
import { RegeneratePanel } from '../documents/RegeneratePanel';
import { AiContextInspector } from '../AiContextInspector';
import { getLeadResearchContext } from '../../api/ai-context';
import { Section } from './lead-detail.shared';

type Props = {
  lead: LeadDetailType;
  leadId: string;
  genResearchMut: UseMutationResult<unknown, Error, string | undefined, unknown>;
};

export function LeadResearchSection({ lead, leadId, genResearchMut }: Props) {
  const [researchAdditionalContext, setResearchAdditionalContext] = useState('');
  const [fetchWebsiteForContext, setFetchWebsiteForContext] = useState(false);

  return (
    <Section title="Research dossier">
      <AiContextInspector
        queryKey={[
          'research-context',
          leadId,
          researchAdditionalContext,
          fetchWebsiteForContext,
        ]}
        queryFn={() =>
          getLeadResearchContext(leadId, {
            additionalContext: researchAdditionalContext || undefined,
            fetchWebsite: fetchWebsiteForContext,
          })
        }
        showWebsiteFetch
        onFetchWebsite={() => setFetchWebsiteForContext(true)}
      />
      {lead.researchBrief ? (
        <div className="space-y-4">
          <EditableResearchBrief leadId={lead.id} brief={lead.researchBrief} />
          <RegeneratePanel
            hasExisting
            isPending={genResearchMut.isPending}
            onRegenerate={(additionalContext) =>
              genResearchMut.mutate(additionalContext)
            }
            onContextChange={setResearchAdditionalContext}
          />
          <details className="rounded-lg border border-mm-border p-3">
            <summary className="cursor-pointer text-sm font-medium text-mm-text">
              Structured fields
            </summary>
            <div className="mt-3 space-y-2 text-sm text-neutral-700">
              <p>
                <strong>Summary:</strong> {lead.researchBrief.companySummary}
              </p>
              <p>
                <strong>Services:</strong> {lead.researchBrief.services}
              </p>
              <p>
                <strong>Competitors:</strong> {lead.researchBrief.competitors}
              </p>
              <p>
                <strong>Opportunities:</strong> {lead.researchBrief.opportunities}
              </p>
              <p>
                <strong>Risks:</strong> {lead.researchBrief.risks}
              </p>
              <p>
                <strong>Questions:</strong> {lead.researchBrief.recommendedQuestions}
              </p>
            </div>
          </details>
        </div>
      ) : (
        <p className="text-sm text-mm-muted">
          No dossier yet. Accept the lead, add intake notes, then generate research.
        </p>
      )}
    </Section>
  );
}
