import { api } from './client';

export type SearchResultItem = {
  kind: 'lead' | 'client' | 'deal' | 'contact';
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

export function globalSearch(q: string) {
  const params = new URLSearchParams({ q });
  return api<SearchResultItem[]>(`/search?${params}`);
}
