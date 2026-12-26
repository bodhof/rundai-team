import { supabase } from './supabase';
import { todayISO } from './format';

export type Recurrence = 'daily' | 'weekdays' | 'weekly' | 'monthly';
export type TaskList = {
  id: string;
  name: string;
  owner_id: string | null;
  department_id: string | null;
  color: string;
  created_by: string | null;
  task_list_members: { employee_id: string }[];
};
export type Step = { id: string; task_id: string; title: string; done: boolean; position: number };
export type Task = {
  id: string;
  list_id: string;
  title: string;
  notes: string;
  lang: string;
  due_date: string | null;
  important: boolean;
  assigned_to: string | null;
  recurrence: Recurrence | null;
  recurrence_interval: number;
  requires_photo: boolean;
  proof_path: string | null;
  created_by: string | null;
  created_at: string;
  completed_at: string | null;
  completed_by: string | null;
  task_steps: Step[];
  task_attachments?: { count: number }[];
};

export type TaskData = { lists: TaskList[]; tasks: Task[]; myDay: Set<string> };

const UUID = /^[0-9a-f-]{36}$/i;

// alsoTask: diese Aufgabe auch laden, wenn sie schon länger erledigt ist (z. B. aus der Suche geöffnet)
export async function loadTasks(employeeId: string, alsoTask?: string | null): Promise<TaskData> {
  await supabase.rpc('ensure_default_list');
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const also = alsoTask && UUID.test(alsoTask) ? `,id.eq.${alsoTask}` : '';
  const [lists, tasks, myDay] = await Promise.all([
    supabase.from('task_lists').select('*, task_list_members(employee_id)').order('created_at'),
    supabase.from('tasks').select('*, task_steps(*), task_attachments(count)').or(`completed_at.is.null,completed_at.gt.${since}${also}`).order('created_at'),
    supabase.from('task_my_day').select('task_id').eq('employee_id', employeeId).eq('day', todayISO()),
  ]);
  if (lists.error || tasks.error) throw lists.error ?? tasks.error;
  return {
    lists: lists.data as TaskList[],
    tasks: (tasks.data as Task[]).map((t) => ({ ...t, task_steps: [...t.task_steps].sort((a, b) => a.position - b.position) })),
    myDay: new Set((myDay.data ?? []).map((r) => r.task_id)),
  };
}

export function notifyTask(taskId: string) {
  supabase.functions.invoke('notify', { body: { type: 'task', task_id: taskId } }).catch(() => undefined);
}

export const SMART = ['heute', 'wichtig', 'geplant', 'zugewiesen'] as const;
export type SmartKey = (typeof SMART)[number];
