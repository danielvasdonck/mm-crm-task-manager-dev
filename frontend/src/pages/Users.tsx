import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import type { UserRole } from '../api/auth';
import { useAuth } from '../contexts/AuthContext';
import { createUser, deleteUser, getUsers, updateUserRole } from '../api/users';

const ROLES: UserRole[] = ['USER', 'ADMIN', 'SUPER_ADMIN'];

export default function UsersPage() {
  const { user: currentUser, can } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('USER');

  const { data: users = [], isLoading, error } = useQuery({
    queryKey: ['users'],
    queryFn: getUsers,
    enabled: can('users:read'),
  });

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEmail('');
      setName('');
      setPassword('');
      setRole('USER');
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) =>
      updateUserRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate({ email, name, password, role });
  }

  const assignableRoles =
    currentUser?.role === 'SUPER_ADMIN'
      ? ROLES
      : currentUser?.role === 'ADMIN'
        ? (['USER'] as UserRole[])
        : [];

  if (!can('users:read')) {
    return <p className="text-sm text-red-600">You do not have access to user management.</p>;
  }

  if (isLoading) {
    return <p className="text-sm text-mm-muted">Loading users…</p>;
  }

  if (error) {
    return <p className="text-sm text-red-600">Failed to load users.</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Users</h1>
        <p className="mt-1 text-sm text-mm-muted">
          Manage team access. Super admins can assign any role; admins can create users only.
        </p>
      </div>

      {can('users:create') && assignableRoles.length > 0 && (
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-xl border border-mm-border bg-mm-surface p-6 md:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            placeholder="Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Email *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="password"
            placeholder="Password *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          >
            {assignableRoles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Creating…' : 'Add user'}
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-mm-border bg-neutral-50">
            <tr>
              <th className="px-4 py-3 font-medium text-mm-text">Name</th>
              <th className="px-4 py-3 font-medium text-mm-text">Email</th>
              <th className="px-4 py-3 font-medium text-mm-text">Role</th>
              <th className="px-4 py-3 font-medium text-mm-text">Status</th>
              <th className="px-4 py-3 font-medium text-mm-text">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-mm-border">
                <td className="px-4 py-3 font-medium text-mm-text">{user.name}</td>
                <td className="px-4 py-3 text-mm-muted">{user.email}</td>
                <td className="px-4 py-3">
                  {can('users:manage_roles') && user.id !== currentUser?.id ? (
                    <select
                      value={user.role}
                      onChange={(e) =>
                        roleMutation.mutate({
                          id: user.id,
                          role: e.target.value as UserRole,
                        })
                      }
                      className="rounded border border-mm-border px-2 py-1 text-xs"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-mm-muted">{user.role}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-mm-muted">
                  {user.isActive ? 'Active' : 'Inactive'}
                </td>
                <td className="px-4 py-3">
                  {can('users:delete') &&
                   user.id !== currentUser?.id &&
                    (currentUser?.role === 'SUPER_ADMIN' || user.role === 'USER') && (
                      <button onClick={() => deleteMutation.mutate(user.id)}> Delete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
