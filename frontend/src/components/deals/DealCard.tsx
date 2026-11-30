import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router-dom';
import type { Deal } from '../../types/deal';
import { formatDealCurrency } from '../../utils/deal-format';

type Props = {
  deal: Deal;
  onEdit: (deal: Deal) => void;
  onDelete: (id: string) => void;
  isDeleting?: boolean;
};

export function DealCard({ deal, onEdit, onDelete, isDeleting }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: deal.id });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border bg-white p-3 shadow-sm transition-shadow ${
        isDragging
          ? 'z-10 opacity-60 ring-2 ring-blue-400'
          : 'border-mm-border hover:shadow-md'
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...listeners}
          {...attributes}
          className="mt-0.5 shrink-0 cursor-grab touch-none text-mm-muted hover:text-mm-text active:cursor-grabbing"
          aria-label="Drag deal"
        >
          ⠿
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-mm-text">{deal.title}</p>
          <p className="mt-1 text-sm font-semibold text-green-700">
            {formatDealCurrency(deal.value)}
          </p>
          <Link
            to={`/clients/${deal.client.id}`}
            className="mt-1 block truncate text-xs text-blue-600 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {deal.client.name}
          </Link>
          {deal.owner && (
            <p className="mt-1 truncate text-xs text-mm-muted">
              Owner: {deal.owner.name}
            </p>
          )}
          {deal.expectedCloseDate && (
            <p className="mt-1 text-xs text-mm-muted">
              Close:{' '}
              {new Date(deal.expectedCloseDate).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex gap-2 border-t border-mm-border pt-2">
        <button
          type="button"
          onClick={() => onEdit(deal)}
          className="rounded px-2 py-1 text-xs font-medium text-mm-text hover:bg-mm-bg"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(deal.id)}
          disabled={isDeleting}
          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export function DealCardPreview({ deal }: { deal: Deal }) {
  return (
    <div className="w-64 rounded-lg border border-blue-300 bg-white p-3 shadow-lg ring-2 ring-blue-400">
      <p className="truncate font-medium text-mm-text">{deal.title}</p>
      <p className="mt-1 text-sm font-semibold text-green-700">
        {formatDealCurrency(deal.value)}
      </p>
      <p className="mt-1 truncate text-xs text-mm-muted">{deal.client.name}</p>
      {deal.owner && (
        <p className="mt-1 truncate text-xs text-mm-muted">{deal.owner.name}</p>
      )}
    </div>
  );
}