import { Link } from 'react-router-dom';
import type { ClientWorkspaceStatus } from '../../types/workspace';

type Props = {
  clientId: string;
  workspace: ClientWorkspaceStatus;
  /** If set, only show these folder keys (e.g. pre-sale vs full) */
  folderKeys?: string[];
  compact?: boolean;
};

export function WorkspaceChecklist({
  clientId,
  workspace,
  folderKeys,
  compact = false,
}: Props) {
  const folders = folderKeys
    ? workspace.folders.filter((f) => folderKeys.includes(f.key))
    : workspace.folders;

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1">
        {folders.map((f) => (
          <Link
            key={f.key}
            to={`/clients/${clientId}?tab=${f.tab}`}
            title={f.label}
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${
              f.complete
                ? 'bg-green-100 text-green-800'
                : 'bg-stone-100 text-mm-muted hover:bg-stone-200'
            }`}
          >
            {f.complete ? '✓' : '·'} {f.label.replace(/^\d+\s/, '')}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {folders.map((f) => (
        <li key={f.key}>
          <Link
            to={`/clients/${clientId}?tab=${f.tab}`}
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors ${
              f.complete
                ? 'border-green-200 bg-green-50 text-green-900 hover:bg-green-100'
                : 'border-mm-border bg-mm-surface text-mm-text hover:bg-mm-bg'
            }`}
          >
            <span>{f.label}</span>
            <span className="text-xs font-medium">{f.complete ? 'Done' : 'Open →'}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}