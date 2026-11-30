import type { QueryClient } from '@tanstack/react-query';

/** Refetch client detail, directory, playbook, and dashboard queue. */
export function invalidateClientWorkspace(
  queryClient: QueryClient,
  clientId: string,
) {
  queryClient.invalidateQueries({ queryKey: ['client', clientId] });
  queryClient.invalidateQueries({ queryKey: ['clients'] });
  queryClient.invalidateQueries({ queryKey: ['client-playbook', clientId] });
  queryClient.invalidateQueries({ queryKey: ['client-activities', clientId] });
  queryClient.invalidateQueries({ queryKey: ['playbook-queue'] });
  queryClient.invalidateQueries({ queryKey: ['deals'] });
}

/** Query keys to pass to EditableDocument after saving a client document. */
export function clientDocumentInvalidateKeys(clientId: string) {
  return [
    ['client', clientId],
    ['client-playbook', clientId],
    ['playbook-queue'],
    ['clients'],
  ];
}

/** Query keys to pass to EditableDocument after saving a lead document. */
export function leadDocumentInvalidateKeys(leadId: string) {
  return [
    ['lead', leadId],
    ['lead-playbook', leadId],
    ['playbook-queue'],
    ['clients'],
  ];
}

/** Refetch lead detail and playbook after workspace changes. */
export function invalidateLeadWorkspace(
  queryClient: QueryClient,
  leadId: string,
) {
  queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
  queryClient.invalidateQueries({ queryKey: ['leads'] });
  queryClient.invalidateQueries({ queryKey: ['clients'] });
  queryClient.invalidateQueries({ queryKey: ['lead-playbook', leadId] });
  queryClient.invalidateQueries({ queryKey: ['playbook-queue'] });
}
