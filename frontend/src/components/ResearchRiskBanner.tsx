import { useState } from 'react';
import type { ResearchRiskBrief } from '../utils/research-risk';
import {
  isConcerningRisk,
  resolveResearchRisk,
  riskBannerStyles,
  RISK_LEVEL_LABELS,
} from '../utils/research-risk';

type Props = {
  brief: ResearchRiskBrief | null | undefined;
  onMarkSpam?: () => void;
  markSpamPending?: boolean;
  className?: string;
};

function WarningIcon({ className }: { className: string }) {
  return (
    <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 00-.75.75v3.75a.75.75 0 001.5 0V9a.75.75 0 00-.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function CheckIcon({ className }: { className: string }) {
  return (
    <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function ResearchRiskBanner({
  brief,
  onMarkSpam,
  markSpamPending,
  className = '',
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const resolved = resolveResearchRisk(brief);
  if (!resolved) return null;

  const { level, summary } = resolved;
  const styles = riskBannerStyles(level);
  const concerning = isConcerningRisk(level);
  const Icon = level === 'CLEAR' ? CheckIcon : WarningIcon;

  return (
    <div
      role="status"
      className={`rounded-xl border p-4 ${styles.container} ${className}`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <Icon className={styles.icon} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{styles.title}</p>
            <span className="rounded-full bg-white/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              {RISK_LEVEL_LABELS[level]}
            </span>
          </div>
          <p className="mt-1 text-sm">{summary}</p>
          {brief?.risks && brief.risks.trim() && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 text-sm font-medium underline underline-offset-2 hover:opacity-80"
            >
              {expanded ? 'Hide full risk notes' : 'Show full risk notes'}
            </button>
          )}
          {expanded && brief?.risks && (
            <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-current/10 bg-white/50 p-3 text-sm">
              {brief.risks}
            </pre>
          )}
        </div>
        {level === 'SCAM' && onMarkSpam && (
          <button
            type="button"
            onClick={onMarkSpam}
            disabled={markSpamPending}
            className="shrink-0 rounded-lg bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
          >
            {markSpamPending ? '…' : 'Mark spam'}
          </button>
        )}
      </div>
      {concerning && level !== 'SCAM' && (
        <p className="mt-3 border-t border-current/10 pt-3 text-xs opacity-90">
          Review the dossier before accepting or promoting. Archive if concerns are confirmed.
        </p>
      )}
    </div>
  );
}

export function ResearchRiskBadge({ brief }: { brief: ResearchRiskBrief | null | undefined }) {
  const resolved = resolveResearchRisk(brief);
  if (!resolved) return null;

  const { level } = resolved;
  if (level === 'CLEAR') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
        <span className="text-green-600" aria-hidden>✓</span>
        Clear
      </span>
    );
  }

  const badgeClass =
    level === 'SCAM' || level === 'HIGH'
      ? 'bg-red-100 text-red-800'
      : level === 'ELEVATED'
        ? 'bg-amber-100 text-amber-900'
        : 'bg-amber-50 text-amber-800';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
      <span aria-hidden>⚠</span>
      {RISK_LEVEL_LABELS[level]}
    </span>
  );
}
