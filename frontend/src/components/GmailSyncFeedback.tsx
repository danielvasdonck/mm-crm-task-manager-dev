import type { GmailSyncResult } from '../api/gmail';

type Props = {
  result: GmailSyncResult;
  className?: string;
};

export function GmailSyncFeedback({ result, className = '' }: Props) {
  const hasBreakdown =
    result.skippedDuplicate != null || result.skippedFiltered != null;

  return (
    <p className={`text-sm text-green-700 ${className}`}>
      Scanned {result.scanned} · imported {result.imported} · skipped {result.skipped}
      {hasBreakdown && (
        <>
          {' '}
          ({result.skippedDuplicate ?? 0} duplicates, {result.skippedFiltered ?? 0}{' '}
          filtered)
        </>
      )}
    </p>
  );
}
