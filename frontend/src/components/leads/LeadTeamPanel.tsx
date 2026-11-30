import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { getAssignableUsers } from '../../api/assigned-tasks';
import { addLeadMember, getLeadMembers, removeLeadMember } from '../../api/lead-members';
import { useAuth } from '../../contexts/AuthContext';
import { Section } from './lead-detail.shared';

export function LeadTeamPanel({ leadId }: { leadId: string }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('');

  const { data: members = [] } = useQuery({
    queryKey: ['lead-members', leadId],
    queryFn: () => getLeadMembers(leadId),
  });

  const { data: assignees = [] } = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: getAssignableUsers,
    enabled: can('tasks:assign'),
  });

  const addMut = useMutation({
    mutationFn: () => addLeadMember(leadId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-members', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-workload'] });
      setUserId('');
    },
  });

  const removeMut = useMutation({
    mutationFn: (uid: string) => removeLeadMember(leadId, uid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-members', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-workload'] });
    },
  });

  return (
    <Section title="Team on this lead">
      {members.length === 0 ? (
        <p className="text-sm text-mm-muted">No one assigned to this lead yet.</p>
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {m.user.name}{' '}
                <span className="text-mm-muted">
                  ({m.role === 'OWNER' ? 'Owner' : 'Contributor'})
                </span>
              </span>
              {can('tasks:manage') && (
                <button
                  type="button"
                  onClick={() => removeMut.mutate(m.userId)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {can('tasks:assign') && (
        <div className="mt-4 flex flex-wrap gap-2">
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
          >
            <option value="">Add team member…</option>
            {assignees
              .filter((u) => !members.some((m) => m.userId === u.id))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role.replace('_', ' ')})
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!userId || addMut.isPending}
            onClick={() => addMut.mutate()}
            className="rounded-md bg-mm-text px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}
    </Section>
  );
}
