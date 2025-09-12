export interface TaskItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  deadline?: string;
  completed: boolean;
  source: 'email' | 'calendar' | 'manual';
}