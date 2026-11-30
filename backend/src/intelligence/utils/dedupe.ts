export function makeDedupeKey(parts: {
  type: string;
  sourceUrl?: string;
  contentHash?: string;
  dayBucket?: string;
}): string {
  const day = parts.dayBucket ?? new Date().toISOString().slice(0, 10);
  const id = parts.sourceUrl ?? parts.contentHash ?? 'unknown';
  return `${parts.type}:${id}:${day}`;
}
