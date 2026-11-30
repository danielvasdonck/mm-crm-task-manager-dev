export function formatDealCurrency(value: string | number, currency = 'JPY') {
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export const STAGE_HEADER_STYLES: Record<string, string> = {
  LEAD: 'border-t-stone-400',
  QUALIFIED: 'border-t-blue-400',
  PROPOSAL: 'border-t-indigo-400',
  NEGOTIATION: 'border-t-amber-400',
  WON: 'border-t-green-500',
  LOST: 'border-t-red-400',
};
