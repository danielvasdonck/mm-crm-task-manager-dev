import { api, uploadFile } from './client';
import type { ClientAttachment } from '../types/attachment';
import type { DocumentSlot } from '../types/document';
import type { LeadAttachment } from '../types/attachment';

function slotQuery(slot?: DocumentSlot): string {
  return slot ? `?slot=${slot}` : '';
}

export function getClientAttachments(clientId: string, slot?: DocumentSlot) {
  return api<ClientAttachment[]>(
    `/clients/${clientId}/attachments${slotQuery(slot)}`,
  );
}

export function getLeadAttachments(leadId: string, slot?: DocumentSlot) {
    return api<LeadAttachment[]>(
      `/leads/${leadId}/attachments${slotQuery(slot)}`,
    );
  }
  export function uploadLeadAttachment(leadId: string, file: File, slot?: DocumentSlot) {
    return uploadFile<LeadAttachment>(
      `/leads/${leadId}/attachments${slotQuery(slot)}`,
      file,
    );
  }
  

export function uploadClientAttachment(
  clientId: string,
  file: File,
  slot?: DocumentSlot,
) {
  return uploadFile<ClientAttachment>(
    `/clients/${clientId}/attachments${slotQuery(slot)}`,
    file,
  );
}

export function updateAttachmentInclude(id: string, includeInAi: boolean) {
  return api<ClientAttachment>(`/attachments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ includeInAi }),
  });
}

export function deleteAttachment(id: string) {
  return api<ClientAttachment>(`/attachments/${id}`, { method: 'DELETE' });
}