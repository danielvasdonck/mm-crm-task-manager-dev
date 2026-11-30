import { useDroppable } from '@dnd-kit/core';
import type { Deal, DealStage } from '../../types/deal';
import { DEAL_STAGE_LABELS } from '../../types/deal';
import { formatDealCurrency, STAGE_HEADER_STYLES } from '../../utils/deal-format';
import { DealCard } from './DealCard';

type Props = {
  stage: DealStage;
  deals: Deal[];
  onEdit: (deal: Deal) => void;
  onDelete: (id: string) => void;
  isDeleting?: boolean;
};

export function DealColumn({ stage, deals, onEdit, onDelete, isDeleting }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  const total = deals.reduce((sum, d) => sum + Number(d.value), 0);

  return (
    <div className="flex w-72 shrink-0 flex-col">
      <div
        className={`mb-3 rounded-t-lg border-t-4 ${STAGE_HEADER_STYLES[stage] ?? 'border-t-stone-300'} px-1 pt-2`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-mm-text">
            {DEAL_STAGE_LABELS[stage]}
          </h2>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-mm-muted">
            {deals.length}
          </span>
        </div>
        {total > 0 && (
          <p className="mt-0.5 text-xs font-medium text-green-700">
            {formatDealCurrency(total)}
          </p>
        )}
      </div>

      <div
        ref={setNodeRef}
        className={`flex min-h-[420px] flex-1 flex-col gap-3 rounded-xl border p-3 transition-colors ${
          isOver
            ? 'border-blue-400 bg-blue-50/60'
            : 'border-mm-border bg-stone-50/80'
        }`}
      >
        {deals.length === 0 ? (
          <p className="py-8 text-center text-xs text-mm-muted">
            Drop deals here
          </p>
        ) : (
          deals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              onEdit={onEdit}
              onDelete={onDelete}
              isDeleting={isDeleting}
            />
          ))
        )}
      </div>
    </div>
  );
}
