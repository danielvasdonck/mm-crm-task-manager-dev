import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { getUsers } from '../../api/users';
import { updateDeal } from '../../api/deals';
import type { Client } from '../../types/client';
import {
  DEAL_STAGES,
  DEAL_STAGE_LABELS,
  STAGE_DEFAULT_PROBABILITY,
  type Deal,
  type DealStage,
} from '../../types/deal';

type Props = {
  deal: Deal;
  clients: Client[];
  onClose: () => void;
};

export function DealEditModal({ deal, clients, onClose }: Props) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(deal.title);
  const [value, setValue] = useState(deal.value);
  const [stage, setStage] = useState<DealStage>(deal.stage);
  const [clientId, setClientId] = useState(deal.clientId);
  const [ownerId, setOwnerId] = useState(deal.ownerId ?? '');
  const [probability, setProbability] = useState(
    String(deal.probability ?? STAGE_DEFAULT_PROBABILITY[deal.stage]),
  );
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    deal.expectedCloseDate?.slice(0, 10) ?? '',
  );

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: getUsers,
  });

  useEffect(() => {
    setTitle(deal.title);
    setValue(deal.value);
    setStage(deal.stage);
    setClientId(deal.clientId);
    setOwnerId(deal.ownerId ?? '');
    setProbability(String(deal.probability ?? STAGE_DEFAULT_PROBABILITY[deal.stage]));
    setExpectedCloseDate(deal.expectedCloseDate?.slice(0, 10) ?? '');
  }, [deal]);

  const saveMut = useMutation({
    mutationFn: () =>
      updateDeal(deal.id, {
        title: title.trim(),
        value: Number(value),
        stage,
        clientId,
        ownerId: ownerId || undefined,
        probability: Number(probability),
        expectedCloseDate: expectedCloseDate || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['sales-summary'] });
      queryClient.invalidateQueries({ queryKey: ['sales-forecast'] });
      queryClient.invalidateQueries({ queryKey: ['sales-performance'] });
      queryClient.invalidateQueries({ queryKey: ['sales-pipeline-stage'] });
      queryClient.invalidateQueries({ queryKey: ['sales-won-trend'] });
      onClose();
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    saveMut.mutate();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h2 className="text-lg font-semibold text-mm-text">Edit deal</h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-mm-text">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">Value (JPY)</label>
            <input
              required
              type="number"
              min="0"
              step="1"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">Owner</label>
            <select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">
              Win probability (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={probability}
              onChange={(e) => setProbability(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">Client</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">Stage</label>
            <select
              value={stage}
              onChange={(e) => {
                const next = e.target.value as DealStage;
                setStage(next);
                if (!deal.probability) {
                  setProbability(String(STAGE_DEFAULT_PROBABILITY[next]));
                }
              }}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            >
              {DEAL_STAGES.map((s) => (
                <option key={s} value={s}>
                  {DEAL_STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-mm-text">
              Expected close date
            </label>
            <input
              type="date"
              value={expectedCloseDate}
              onChange={(e) => setExpectedCloseDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
          </div>

          {saveMut.isError && (
            <p className="text-sm text-red-600">Failed to save deal.</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-mm-border px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMut.isPending || !title.trim()}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {saveMut.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}