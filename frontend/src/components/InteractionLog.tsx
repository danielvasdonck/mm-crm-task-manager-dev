import type { LeadActivity } from '../types/lead';
import { ActivityTimeline } from './ActivityTimeline';

export function InteractionLog({ activities }: { activities: LeadActivity[] }) {
  return <ActivityTimeline activities={activities} compact />;
}
