import { AssignedTasksPanel } from './AssignedTasksPanel';

type Props = {
  leadId: string;
  meetingId: string;
  meetingTitle: string;
};

export function MeetingTasksPanel({ leadId, meetingId, meetingTitle }: Props) {
  return (
    <div className="mt-4">
      <AssignedTasksPanel
        entityType="MEETING"
        leadId={leadId}
        meetingId={meetingId}
        title={`Tasks — ${meetingTitle}`}
      />
    </div>
  );
}
