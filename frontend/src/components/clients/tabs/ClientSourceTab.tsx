import { ClientAttachmentsPanel } from '../ClientAttachmentsPanel';
import { ResearchRiskBanner } from '../../ResearchRiskBanner';
import { EditableDocument } from '../../documents/EditableDocument';
import type { ClientDocument } from '../../../types/document';
import type { ResearchRiskSummary } from '../../../types/lead';
import { clientDocumentInvalidateKeys } from '../../../utils/invalidate-workspace';

type Props = {
  clientId: string;
  dossier?: ClientDocument;
  researchBrief?: ResearchRiskSummary | null;
};

export function ClientSourceTab({ clientId, dossier, researchBrief }: Props) {
  return (
    <div className="space-y-6">
      {researchBrief && <ResearchRiskBanner brief={researchBrief} />}
      <ClientAttachmentsPanel clientId={clientId} slot="SOURCE" />
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Research dossier</h2>
        {dossier ? (
          <EditableDocument
            doc={dossier}
            downloadLabel="Download research dossier"
            invalidateKeys={clientDocumentInvalidateKeys(clientId)}
          />
        ) : (
          <p className="text-sm text-mm-muted">
            No dossier copied yet. Promote from the lead after research is approved, or open the
            linked lead.
          </p>
        )}
      </section>
    </div>
  );
}
