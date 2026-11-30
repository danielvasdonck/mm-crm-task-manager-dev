import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { getClients } from '../../api/clients';
import { createDeal, deleteDeal, getDeals, updateDeal } from '../../api/deals';
import { useToast } from '../../contexts/ToastContext';
import { DealCardPreview } from '../../components/deals/DealCard';
import { DealColumn } from '../../components/deals/DealColumn';
import { DealEditModal } from '../../components/deals/DealEditModal';
import {
  DEAL_STAGES,
  DEAL_STAGE_LABELS,
  STAGE_DEFAULT_PROBABILITY,
  type Deal,
  type DealStage,
} from '../../types/deal';
import { formatDealCurrency } from '../../utils/deal-format';
import { useAuth } from '../../contexts/AuthContext';
import { getUsers } from '../../api/users';
import { invalidateSalesQueries } from '../../utils/sales-queries';



export default function DealsPipeline() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [stage, setStage] = useState<DealStage>('LEAD');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [search, setSearch] = useState('');
  const { user } = useAuth();
const [ownerId, setOwnerId] = useState('');
const [probability, setProbability] = useState(String(STAGE_DEFAULT_PROBABILITY.LEAD));

const { data: users = [] } = useQuery({
  queryKey: ['users'],
  queryFn: getUsers,
});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const { data: deals = [], isLoading, error } = useQuery({
    queryKey: ['deals'],
    queryFn: getDeals,
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deals;
    return deals.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.client.name.toLowerCase().includes(q) ||
        DEAL_STAGE_LABELS[d.stage].toLowerCase().includes(q),
    );
  }, [deals, search]);

  const dealsByStage = useMemo(() => {
    return DEAL_STAGES.reduce(
      (acc, s) => {
        acc[s] = filteredDeals.filter((deal) => deal.stage === s);
        return acc;
      },
      {} as Record<DealStage, Deal[]>,
    );
  }, [filteredDeals]);

  const pipelineTotal = useMemo(
    () => filteredDeals.reduce((sum, d) => sum + Number(d.value), 0),
    [filteredDeals],
  );

  const openDeals = useMemo(
    () =>
      filteredDeals.filter((d) => d.stage !== 'WON' && d.stage !== 'LOST').length,
    [filteredDeals],
  );

  const createMutation = useMutation({
    mutationFn: createDeal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
  invalidateSalesQueries(queryClient);
      setClientId('');
      setTitle('');
      setValue('');
      setOwnerId(user?.id ?? '');
      setProbability(String(STAGE_DEFAULT_PROBABILITY.LEAD));
      setStage('LEAD');
      setExpectedCloseDate('');
      setShowAddForm(false);
    },
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, stage: newStage }: { id: string; stage: DealStage }) =>
      updateDeal(id, { stage: newStage }),
    onMutate: async ({ id, stage: newStage }) => {
      await queryClient.cancelQueries({ queryKey: ['deals'] });
      const previous = queryClient.getQueryData<Deal[]>(['deals']);
      queryClient.setQueryData<Deal[]>(['deals'], (old = []) =>
        old.map((d) => (d.id === id ? { ...d, stage: newStage } : d)),
      );
      return { previous };
    },
    onSuccess: (_data, { stage: newStage }) => {
      if (newStage === 'WON' || newStage === 'LOST') {
        showToast(
          `Deal marked ${newStage.toLowerCase()} — client engagement stage synced`,
          'success',
        );
      }
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['deals'], context.previous);
      }
      showToast(err instanceof Error ? err.message : 'Failed to update deal', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      invalidateSalesQueries(queryClient);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDeal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      invalidateSalesQueries(queryClient);
    },
  });

  function handleDragStart(event: DragStartEvent) {
    const deal = deals.find((d) => d.id === event.active.id);
    setActiveDeal(deal ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;

    const dealId = active.id as string;
    const newStage = over.id as DealStage;
    if (!DEAL_STAGES.includes(newStage)) return;

    const deal = deals.find((d) => d.id === dealId);
    if (!deal || deal.stage === newStage) return;

    stageMutation.mutate({ id: dealId, stage: newStage });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      clientId,
  title,
  value: Number(value),
  stage,
  expectedCloseDate: expectedCloseDate || undefined,
  ownerId: ownerId || user?.id,
  probability: Number(probability),
  currency: 'JPY',
    });
  }

  if (isLoading) {
    return <p className="text-mm-muted">Loading deals…</p>;
  }

  if (error) {
    return <p className="text-red-600">Failed to load deals.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-mm-text">Deals pipeline</h1>
          <p className="mt-1 text-mm-muted">
            Drag cards between stages · click Edit to update details.
            Moving a deal to <strong>Won</strong> or <strong>Lost</strong> updates the linked
            client&apos;s engagement stage to match.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2">
            <p className="text-xs text-mm-muted">Pipeline value</p>
            <p className="font-semibold text-green-700">
              {formatDealCurrency(pipelineTotal)}
            </p>
          </div>
          <div className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2">
            <p className="text-xs text-mm-muted">Open deals</p>
            <p className="font-semibold text-mm-text">{openDeals}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            {showAddForm ? 'Cancel' : '+ Add deal'}
          </button>
        </div>
      </div>

      <input
        type="search"
        placeholder="Filter deals by title, client, or stage…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-lg rounded-lg border border-mm-border bg-mm-surface px-4 py-2.5 text-sm shadow-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
      />
      {search.trim() && (
        <p className="text-sm text-mm-muted">
          Showing {filteredDeals.length} of {deals.length} deals
        </p>
      )}

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-xl border border-mm-border bg-mm-surface p-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        >
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          >
            <option value="">Select client *</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Deal title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Value *"
            min="0"
            step="0.01"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as DealStage)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          >
            {DEAL_STAGES.map((s) => (
              <option key={s} value={s}>
                {DEAL_STAGE_LABELS[s]}
              </option>
            ))}
          </select>
          <select
  value={ownerId}
  onChange={(e) => setOwnerId(e.target.value)}
  className="rounded-lg border border-mm-border px-3 py-2 text-sm"
>
  <option value="">Owner (defaults to you)</option>
  {users.map((u) => (
    <option key={u.id} value={u.id}>{u.name}</option>
  ))}
</select>
<input
  type="number"
  min="0"
  max="100"
  placeholder="Win %"
  value={probability}
  onChange={(e) => setProbability(e.target.value)}
  className="rounded-lg border border-mm-border px-3 py-2 text-sm"
/>
          <input
            type="date"
            value={expectedCloseDate}
            onChange={(e) => setExpectedCloseDate(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Adding…' : 'Create deal'}
          </button>
          {createMutation.isError && (
            <p className="text-sm text-red-600 md:col-span-2 lg:col-span-6">
              Failed to create deal.
            </p>
          )}
        </form>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {DEAL_STAGES.map((s) => (
            <DealColumn
              key={s}
              stage={s}
              deals={dealsByStage[s]}
              onEdit={setEditingDeal}
              onDelete={(id) => deleteMutation.mutate(id)}
              isDeleting={deleteMutation.isPending}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={{ duration: 200 }}>
          {activeDeal ? <DealCardPreview deal={activeDeal} /> : null}
        </DragOverlay>
      </DndContext>

      {editingDeal && (
        <DealEditModal
          deal={editingDeal}
          clients={clients}
          onClose={() => setEditingDeal(null)}
        />
      )}
    </div>
  );
}
