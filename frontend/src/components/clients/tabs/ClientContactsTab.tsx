import type { UseMutationResult } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { createContact, updateContact } from '../../../api/contacts';
import type { Contact } from '../../../types/contact';

type CreateContactData = Parameters<typeof createContact>[1];
type UpdateContactData = Parameters<typeof updateContact>[1];

type Props = {
  contacts: Contact[];
  createContactMut: UseMutationResult<unknown, Error, CreateContactData, unknown>;
  updateContactMut: UseMutationResult<
    unknown,
    Error,
    { id: string; data: UpdateContactData },
    unknown
  >;
  deleteContactMut: UseMutationResult<unknown, Error, string, unknown>;
  firstName: string;
  setFirstName: (value: string) => void;
  lastName: string;
  setLastName: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  title: string;
  setTitle: (value: string) => void;
  isPrimary: boolean;
  setIsPrimary: (value: boolean) => void;
};

function ContactEditRow({
  contact,
  onCancel,
  onSave,
  pending,
}: {
  contact: Contact;
  onCancel: () => void;
  onSave: (data: UpdateContactData) => void;
  pending: boolean;
}) {
  const [firstName, setFirstName] = useState(contact.firstName);
  const [lastName, setLastName] = useState(contact.lastName);
  const [email, setEmail] = useState(contact.email ?? '');
  const [phone, setPhone] = useState(contact.phone ?? '');
  const [title, setTitle] = useState(contact.title ?? '');
  const [isPrimary, setIsPrimary] = useState(contact.isPrimary);

  useEffect(() => {
    setFirstName(contact.firstName);
    setLastName(contact.lastName);
    setEmail(contact.email ?? '');
    setPhone(contact.phone ?? '');
    setTitle(contact.title ?? '');
    setIsPrimary(contact.isPrimary);
  }, [contact]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      firstName,
      lastName,
      email: email || undefined,
      phone: phone || undefined,
      title: title || undefined,
      isPrimary,
    });
  }

  return (
    <tr className="border-b border-mm-border bg-mm-bg">
      <td colSpan={5} className="px-4 py-4">
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-3">
          <input
            required
            placeholder="First name *"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Last name *"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="tel"
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
            />
            Primary contact
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {pending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={pending}
              className="rounded-lg border border-mm-border px-4 py-2 text-sm hover:bg-mm-surface"
            >
              Cancel
            </button>
          </div>
        </form>
      </td>
    </tr>
  );
}

export function ClientContactsTab({
  contacts,
  createContactMut,
  updateContactMut,
  deleteContactMut,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  phone,
  setPhone,
  title,
  setTitle,
  isPrimary,
  setIsPrimary,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          createContactMut.mutate({
            firstName,
            lastName,
            email: email || undefined,
            phone: phone || undefined,
            title: title || undefined,
            isPrimary,
          });
        }}
        className="mb-6 grid gap-4 rounded-xl border border-mm-border bg-mm-surface p-6 md:grid-cols-3"
      >
        {/* ... same add-contact fields as before ... */}
        <input
          required
          placeholder="First name *"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          className="rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <input
          required
          placeholder="Last name *"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          className="rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <input
          type="tel"
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input
            type="checkbox"
            checked={isPrimary}
            onChange={(e) => setIsPrimary(e.target.checked)}
          />
          Primary contact
        </label>
        <button
          type="submit"
          disabled={createContactMut.isPending}
          className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50 md:col-span-3 md:w-fit"
        >
          {createContactMut.isPending ? 'Adding…' : 'Add contact'}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-mm-border bg-mm-bg">
            <tr>
              <th className="px-4 py-3 font-medium text-neutral-700">Name</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Email</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Phone</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Title</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {contacts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-mm-muted">
                  No contacts yet.
                </td>
              </tr>
            ) : (
              contacts.map((contact) => (
                <>
                  <tr key={contact.id} className="border-b border-mm-border">
                    <td className="px-4 py-3 font-medium text-mm-text">
                      {contact.firstName} {contact.lastName}
                      {contact.isPrimary && (
                        <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                          Primary
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-mm-muted">{contact.email ?? '—'}</td>
                    <td className="px-4 py-3 text-mm-muted">{contact.phone ?? '—'}</td>
                    <td className="px-4 py-3 text-mm-muted">{contact.title ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingId(editingId === contact.id ? null : contact.id)
                          }
                          className="text-sm font-medium text-blue-700 hover:underline"
                        >
                          {editingId === contact.id ? 'Cancel' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteContactMut.mutate(contact.id)}
                          disabled={deleteContactMut.isPending}
                          className="text-sm text-red-600 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                  {editingId === contact.id && (
                    <ContactEditRow
                      key={`${contact.id}-edit`}
                      contact={contact}
                      pending={updateContactMut.isPending}
                      onCancel={() => setEditingId(null)}
                      onSave={(data) => {
                        updateContactMut.mutate(
                          { id: contact.id, data },
                          { onSuccess: () => setEditingId(null) },
                        );
                      }}
                    />
                  )}
                </>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}