import { Link } from 'react-router-dom';
import type { PlaybookActionType, PlaybookResponse } from '../types/playbook';

type Props = {
  playbook: PlaybookResponse;
  onAction?: (actionType: PlaybookActionType, tab?: string) => void;
};

const STATUS_STYLES = {
  complete: 'bg-green-100 text-green-800 border-green-200',
  current: 'bg-blue-100 text-blue-800 border-blue-200',
  blocked: 'bg-amber-100 text-amber-800 border-amber-200',
  upcoming: 'bg-stone-100 text-mm-muted border-mm-border',
};

export function PlaybookPanel({ playbook, onAction }: Props) {
  const { nextStep, steps, progressLabel, blockers } = playbook;

  return (
    <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-mm-text">Playbook</h2>
        <span className="text-sm text-mm-muted">{progressLabel} steps</span>
      </div>

      <ol className="mt-4 flex flex-wrap gap-2">
        {steps.map((step, i) => (
          <li key={step.id} className="flex items-center gap-2">
            {i > 0 && <span className="text-neutral-300">→</span>}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[step.status]}`}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>

      {nextStep && (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-mm-text">Next: {nextStep.label}</p>
          <p className="mt-1 text-sm text-mm-muted">{nextStep.description}</p>

          {nextStep.blockers.length > 0 && (
            <ul className="mt-2 list-inside list-disc text-sm text-amber-800">
              {nextStep.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {nextStep.href && nextStep.canAct && (
              <Link
                to={nextStep.href}
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                {nextStep.label} →
              </Link>
            )}
            {!nextStep.href && nextStep.canAct && onAction && (
              <button
                type="button"
                onClick={() => onAction(nextStep.actionType, nextStep.tab)}
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                {nextStep.label} →
              </button>
            )}
            {!nextStep.href && nextStep.tab && onAction && !nextStep.canAct && (
              <button
                type="button"
                onClick={() => onAction('navigate', nextStep.tab)}
                className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
              >
                Go to {nextStep.tab} tab →
              </button>
            )}
          </div>
        </div>
      )}

      {blockers.length > 0 && !nextStep?.blockers.length && (
        <ul className="mt-3 list-inside list-disc text-sm text-amber-800">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
    </section>
  );
}