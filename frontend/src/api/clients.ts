import { api } from './client';
import type {
  Client,
  ClientWithContacts,
  CreateClientInput,
  UpdateClientInput,
} from '../types/client';

export function getClients() {
  return api<Client[]>('/clients');
}

export function getClient(id: string) {
  return api<ClientWithContacts>(`/clients/${id}`);
}

export function createClient(data: CreateClientInput) {
  return api<Client>('/clients', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateClient(id: string, data: UpdateClientInput) {
  return api<Client>(`/clients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteClient(id: string) {
  return api<Client>(`/clients/${id}`, {
    method: 'DELETE',
  });
}