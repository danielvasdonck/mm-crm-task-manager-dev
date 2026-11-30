export type WorkspaceFolderKey =
  | 'source'
  | 'analysis'
  | 'strategy'
  | 'proposal'
  | 'meetings'
  | 'work'
  | 'reporting'
  | 'admin';

export interface WorkspaceFolderStatus {
  key: WorkspaceFolderKey;
  label: string;
  tab: string;
  complete: boolean;
}

export interface ClientWorkspaceStatus {
  folders: WorkspaceFolderStatus[];
  completedCount: number;
  totalCount: number;
  nextIncomplete: WorkspaceFolderStatus | null;
}