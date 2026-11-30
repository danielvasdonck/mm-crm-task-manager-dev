import type { UseMutationResult } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { EditableDocument } from '../../documents/EditableDocument';
import type { ClientDocument } from '../../../types/document';
import { clientDocumentInvalidateKeys } from '../../../utils/invalidate-workspace';
import type { Tab } from '../client-detail.types';

type FollowUpMutVars = { meetingDocumentId?: string; additionalContext?: string };

type Props = {
  clientId: string;
  meetingDocs: ClientDocument[];
  followUpDoc?: ClientDocument;
  dossier?: ClientDocument;
  createMeetingMut: UseMutationResult<
    unknown,
    Error,
    { title: string; notes: string },
    unknown
  >;
  followUpMut: UseMutationResult<unknown, Error, FollowUpMutVars, unknown>;
  meetingTitle: string;
  setMeetingTitle: (value: string) => void;
  meetingNotes: string;
  setMeetingNotes: (value: string) => void;
  generatingDocId: string | null;
  setGeneratingDocId: (value: string | null) => void;
  selectTab: (tab: Tab) => void;
};

export function ClientMeetingsTab({
  clientId,
  meetingDocs,
  followUpDoc,
  dossier,
  createMeetingMut,
  followUpMut,
  meetingTitle,
  setMeetingTitle,
  meetingNotes,
  setMeetingNotes,
  generatingDocId,
  setGeneratingDocId,
  selectTab,
}: Props) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Add meeting notes</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Paste Gemini / Otter / cal.com notes here. Scheduling stays in cal.com.
        </p>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMeetingMut.mutate(
              { title: meetingTitle, notes: meetingNotes },
              {
                onSuccess: () => {
                  setMeetingTitle('');
                  setMeetingNotes('');
                },
              },
            );
          }}
          className="space-y-3"
        >
          <input
            required
            placeholder="Meeting title *"
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={8}
            placeholder="Paste transcript or notes…"
            value={meetingNotes}
            onChange={(e) => setMeetingNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="submit"
            disabled={createMeetingMut.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createMeetingMut.isPending ? 'Saving…' : 'Save meeting notes'}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Meeting history</h2>
        {meetingDocs.length === 0 ? (
          <p className="text-sm text-mm-muted">No meeting notes yet.</p>
        ) : (
          <ul className="space-y-6">
            {meetingDocs.map((doc) => (
              <li key={doc.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-mm-text">{doc.title}</p>
                  <button
                    type="button"
                    disabled={followUpMut.isPending || !dossier}
                    onClick={() => {
                      setGeneratingDocId(doc.id);
                      followUpMut.mutate({ meetingDocumentId: doc.id });
                    }}
                    className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
                  >
                    {generatingDocId === doc.id && followUpMut.isPending
                      ? 'Generating…'
                      : 'Generate follow-up questions'}
                  </button>
                </div>
                <p className="text-xs text-neutral-400">
                  {new Date(doc.createdAt).toLocaleString()}
                </p>
                <div className="mt-2">
                  <EditableDocument
                    doc={doc}
                    downloadLabel="Download meeting notes"
                    invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        {followUpDoc && (
          <p className="mt-4 text-sm text-mm-muted">
            Latest follow-up questions are in{' '}
            <button
              type="button"
              onClick={() => selectTab('strategy')}
              className="font-medium text-blue-700 hover:underline"
            >
              Strategy →
            </button>
          </p>
        )}
      </section>
    </div>
  );
}
