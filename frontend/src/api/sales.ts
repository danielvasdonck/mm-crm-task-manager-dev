import { api } from './client';
import type {
  ForecastMonth,
  LeadFunnel,
  RepPerformance,
  SalesSummary,
  StagePipeline,
  WonTrendPoint,
} from '../types/sales';

export function getSalesSummary(params?: { from?: string; to?: string }) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  const q = qs.toString();
  return api<SalesSummary>(`/sales/summary${q ? `?${q}` : ''}`);
}

export function getSalesForecast(months = 6) {
  return api<ForecastMonth[]>(`/sales/forecast?months=${months}`);
}

export function upsertSalesTarget(data: {
    userId?: string;
    year: number;
    quarter: number;
    amount: number;
  }) {
    return api('/sales/targets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

export function getRepPerformance(params?: { from?: string; to?: string }) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  const q = qs.toString();
  return api<RepPerformance[]>(`/sales/performance${q ? `?${q}` : ''}`);
}

export function getPipelineByStage() {
  return api<StagePipeline[]>('/sales/pipeline-by-stage');
}

export function getWonTrend(months = 12) {
  return api<WonTrendPoint[]>(`/sales/won-trend?months=${months}`);
}

export function getLeadFunnel() {
  return api<LeadFunnel>('/sales/lead-funnel');
}