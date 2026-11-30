import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import type { LeadDetail as LeadDetailType, UpdateLeadInput } from '../../types/lead';
import { formatLeadSource } from '../../types/lead';
import { parseLeadIntake } from '../../utils/parse-lead-intake';
import { ActionButton } from './lead-detail.shared';

export function IntakeReadView({
  companyName,
  contactName,
  email,
  phone,
  website,
  source,
  summary,
}: {
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  website: string | null;
  source: string | null;
  summary: string | null;
}) {
  const intake = parseLeadIntake(summary);

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: 'Company', value: companyName },
    { label: 'Contact', value: contactName },
    { label: 'Email', value: email },
    { label: 'Phone', value: phone ?? '—' },
    {
      label: 'Website',
      value: website ? (
        <a href={website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
          {website}
        </a>
      ) : (
        '—'
      ),
    },
    { label: 'Source', value: formatLeadSource(source) },
  ];

  if (intake.scheduled) rows.push({ label: 'Scheduled', value: intake.scheduled });
  if (intake.meetingAbout) rows.push({ label: 'Meeting about', value: intake.meetingAbout });

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-mm-muted">{label}</dt>
            <dd className="mt-0.5 text-sm text-mm-text">{value}</dd>
          </div>
        ))}
      </dl>

      {intake.description && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-mm-muted">Description</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-700">{intake.description}</p>
        </div>
      )}

      {intake.additionalNotes && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-mm-muted">
            Additional notes
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-700">{intake.additionalNotes}</p>
        </div>
      )}

      {intake.rawSummary && (
        <details className="rounded-lg border border-mm-border p-3">
          <summary className="cursor-pointer text-sm font-medium text-neutral-700">
            Raw intake text
          </summary>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-sm text-mm-muted">
            {intake.rawSummary}
          </pre>
        </details>
      )}

      {!summary?.trim() && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          No intake notes yet. Add context before generating research — paste email content or call
          notes so the dossier is useful.
        </p>
      )}
    </div>
  );
}

export function IntakeEditForm({
  lead,
  onSave,
  onCancel,
  pending,
  error,
  requireWebsite,
}: {
  lead: LeadDetailType;
  onSave: (data: UpdateLeadInput) => void;
  onCancel: () => void;
  pending: boolean;
  error: boolean;
  requireWebsite?: boolean;
}) {
  const [companyName, setCompanyName] = useState(lead.companyName);
  const [contactName, setContactName] = useState(lead.contactName);
  const [email, setEmail] = useState(lead.email);
  const [phone, setPhone] = useState(lead.phone ?? '');
  const [website, setWebsite] = useState(lead.website ?? '');
  const [summary, setSummary] = useState(lead.summary ?? '');

  useEffect(() => {
    setCompanyName(lead.companyName);
    setContactName(lead.contactName);
    setEmail(lead.email);
    setPhone(lead.phone ?? '');
    setWebsite(lead.website ?? '');
    setSummary(lead.summary ?? '');
  }, [lead]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      companyName,
      contactName,
      email,
      phone: phone.trim() || undefined,
      website: website.trim() || undefined,
      summary: summary.trim() || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-mm-muted">
        Intake notes are sent to research AI. Paste email threads, form answers, or call context.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-neutral-700">Company *</span>
          <input
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-neutral-700">Contact *</span>
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-neutral-700">Email *</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-neutral-700">Phone</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2"
          />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-neutral-700">
            Website{requireWebsite ? ' *' : ''}
          </span>
          <input
            type="url"
            required={requireWebsite}
            placeholder="https://…"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border px-3 py-2"
          />
        </label>
      </div>
      <label className="block text-sm">
        <span className="font-medium text-neutral-700">Intake notes</span>
        <textarea
          rows={10}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Paste email, LinkedIn message, referral context…"
          className="mt-1 w-full rounded-lg border border-mm-border p-3"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <ActionButton type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save intake'}
        </ActionButton>
        <ActionButton type="button" variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </ActionButton>
      </div>
      {error && (
        <p className="text-sm text-red-600">
          Save failed. Check website URL (must include https://).
        </p>
      )}
    </form>
  );
}
