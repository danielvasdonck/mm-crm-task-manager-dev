import { api } from './client';
import type { Contact, CreateContactInput, UpdateContactInput } from '../types/contact';

export function getContacts(clientId: string) {
  return api<Contact[]>(`/clients/${clientId}/contacts`);
}

export function createContact(clientId: string, data: CreateContactInput) {
  return api<Contact>(`/clients/${clientId}/contacts`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function deleteContact(id: string) {
  return api<Contact>(`/contacts/${id}`, {
    method: 'DELETE',
  });
}

export function updateContact(id: string, data: UpdateContactInput) {
  return api<Contact>(`/contacts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}