import { api } from './client';
import type { CreateDealInput, Deal, DealStage } from '../types/deal';

export function getDeals() {
  return api<Deal[]>('/deals');
}

export function getDeal(id: string) {
  return api<Deal>(`/deals/${id}`);
}

export function createDeal(data: CreateDealInput) {
  return api<Deal>('/deals', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateDeal(
  id: string,
  data: Partial<CreateDealInput> & { stage?: DealStage },
) {
  return api<Deal>(`/deals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteDeal(id: string) {
  return api<Deal>(`/deals/${id}`, {
    method: 'DELETE',
  });
}