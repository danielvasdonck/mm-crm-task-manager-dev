import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { AiContextPreview, AiContextSectionStatus } from '../types/ai-context';

const STATUS_STYLES: Record<AiContextSectionStatus, string> = {
  ok: 'bg-green-100 text-green-800',
  partial: 'bg-amber-100 text-amber-800',
  missing: 'bg-red-100 text-red-800',
  skipped: 'bg-stone-100 text-stone-600',
};

const STATUS_LABELS: Record<AiContextSectionStatus, string> = {
  ok: 'OK',
  partial: 'Partial',
  missing: 'Missing',
  skipped: 'Skipped',
};

type Props = {
  queryKey: unknown[];
  queryFn: () => Promise<AiContextPreview>;
  showWebsiteFetch?: boolean;
  onFetchWebsite?: () => void;
  fetchWebsitePending?: boolean;
};

export function AiContextInspector({
  queryKey,
  queryFn,
  showWebsiteFetch,
  onFetchWebsite,
  fetchWebsitePending,
}: Props) {
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [showFullPrompt, setShowFullPrompt] = useState(false);

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey,
    queryFn,
    staleTime: 30_000,
  });

  useEffect(() => {
    setExpandedSection(null);
    setShowFullPrompt(false);
  }, [queryKey]);

  return (
    <details className="mb-4 rounded-lg border border-mm-border bg-mm-bg open:bg-mm-surface">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-mm-text">
        Context for Claude
        {data && (
          <span className="ml-2 font-normal text-mm-muted">
            ~{data.totalUserChars.toLocaleString()} chars · ~{data.estimatedTokens.toLocaleString()} tokens
          </span>
        )}
      </summary>

      <div className="border-t border-mm-border px-4 py-4">
        {isLoading || isFetching ? (
          <p className="text-sm text-mm-muted">Loading context preview…</p>
        ) : isError ? (
          <p className="text-sm text-red-600">Failed to load context preview.</p>
        ) : data ? (
          <div className="space-y-4">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-mm-muted">Model</dt>
                <dd className="font-medium text-mm-text">{data.model}</dd>
              </div>
              <div>
                <dt className="text-mm-muted">System skill</dt>
                <dd className="font-medium text-mm-text">{data.systemPromptLabel}</dd>
              </div>
            </dl>

            {data.blockers.length > 0 && (
              <ul className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {data.blockers.map((b) => (
                  <li key={b}>• {b}</li>
                ))}
              </ul>
            )}

            {data.warnings.length > 0 && (
              <ul className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {data.warnings.map((w) => (
                  <li key={w}>• {w}</li>
                ))}
              </ul>
            )}

            {showWebsiteFetch && onFetchWebsite && (
              <button
                type="button"
                disabled={fetchWebsitePending || isFetching}
                onClick={onFetchWebsite}
                className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
              >
                {fetchWebsitePending || isFetching
                  ? 'Fetching website…'
                  : 'Include live website fetch'}
              </button>
            )}

            <ul className="divide-y divide-mm-border rounded-lg border border-mm-border">
              {data.sections.map((section) => (
                <li key={section.id} className="px-3 py-2">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 text-left text-sm"
                    onClick={() =>
                      setExpandedSection(
                        expandedSection === section.id ? null : section.id,
                      )
                    }
                  >
                    <span className="font-medium text-mm-text">{section.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-mm-muted">
                        {section.charCount.toLocaleString()} ch
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[section.status]}`}
                      >
                        {STATUS_LABELS[section.status]}
                      </span>
                    </span>
                  </button>
                  {expandedSection === section.id && (
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded border border-mm-border bg-white p-2 text-xs text-neutral-700">
                      {section.preview}
                      {section.fullAvailable && section.preview.endsWith('…') && (
                        <span className="block mt-1 text-mm-muted">
                          (truncated in preview — full text included in prompt)
                        </span>
                      )}
                    </pre>
                  )}
                </li>
              ))}
            </ul>

            <div>
              <button
                type="button"
                onClick={() => setShowFullPrompt((v) => !v)}
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                {showFullPrompt ? 'Hide' : 'View'} assembled user prompt
              </button>
              {showFullPrompt && (
                <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-white p-3 text-xs text-neutral-700">
                  {data.assembledUserPrompt}
                </pre>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </details>
  );
}
