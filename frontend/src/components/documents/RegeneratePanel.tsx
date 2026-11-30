import { useState } from 'react';

type Props = {
  label?: string;
  onRegenerate: (additionalContext: string) => void;
  isPending: boolean;
  hasExisting?: boolean;
  onContextChange?: (value: string) => void;
};

export function RegeneratePanel({
  label = 'Additional context for AI (optional)',
  onRegenerate,
  isPending,
  hasExisting = false,
  onContextChange,
}: Props) {
  const [context, setContext] = useState('');

  return (
    <div className="mt-4 rounded-lg border border-dashed border-mm-border bg-mm-bg p-4">
      {hasExisting && (
        <p className="mb-2 text-xs text-amber-700">
          Regenerate merges AI output with your current saved version.
        </p>
      )}
      <label className="block text-sm font-medium text-neutral-700">{label}</label>
      <textarea
        rows={3}
        value={context}
        onChange={(e) => {
          setContext(e.target.value);
          onContextChange?.(e.target.value);
        }}
        placeholder="e.g. Client confirmed €50k budget, Q3 launch, competitor is X…"
        className="mt-2 w-full rounded-lg border border-mm-border p-2 text-sm"
      />
      <button
        type="button"
        disabled={isPending}
        onClick={() => onRegenerate(context.trim())}
        className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
      >
        {isPending ? 'Regenerating…' : 'Regenerate'}
      </button>
    </div>
  );
}
