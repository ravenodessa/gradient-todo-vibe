// The phone app's task shape and the rules that turn stored rows into it. No server imports: tests run it.
import { z } from "zod/v4";

export const RECURRENCES = ["daily", "weekdays", "weekends", "weekly", "monthly", "yearly"] as const;
export const Recurrence = z.enum(RECURRENCES);

/** A local day as yyyy-MM-dd, the form the web app stores. */
export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The moment a task's reminder is due: its day and time of day on the phone that set it. */
export const RemindAt = z.iso.datetime({ offset: true });

export const TITLE_MAX = 500;
export const NOTES_MAX = 200;

export const Task = z.object({
  id: z.uuid(),
  title: z.string(),
  notes: z.string().nullable(),
  due: Day.nullable(),
  remindAt: RemindAt.nullable(),
  recurrence: Recurrence.nullable(),
  order: z.number(),
  completed: z.boolean(),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const TASK_COLUMNS =
  "id, title, notes, due_date, reminder_time, recurrence_type, order_index, completed, archived, created_at, updated_at" as const;

export type TaskRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  reminder_time: string | null;
  recurrence_type: string | null;
  order_index: number | null;
  completed: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

const iso = (stamp: string) => new Date(stamp).toISOString();

export function toTask(row: TaskRow): z.input<typeof Task> {
  const due = row.due_date?.slice(0, 10) ?? null;
  const recurrence = Recurrence.safeParse(row.recurrence_type);
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    due: due && Day.safeParse(due).success ? due : null,
    remindAt: row.reminder_time ? iso(row.reminder_time) : null,
    recurrence: recurrence.success ? recurrence.data : null,
    order: row.order_index ?? 0,
    completed: row.completed,
    // The web app archives a task the moment it is completed, so its last change is its completion.
    completedAt: row.completed ? iso(row.updated_at) : null,
    createdAt: iso(row.created_at),
  };
}

/**
 * What the phone's day list gets: every task that is not archived, plus tasks completed since `since`,
 * which only feed the "done today" count. Anything else in the archive stays off the phone.
 */
export function phoneTasks(rows: readonly TaskRow[], since: string): z.input<typeof Task>[] {
  const from = new Date(since).getTime();
  return rows
    .filter((row) => !row.archived || (row.completed && new Date(row.updated_at).getTime() >= from))
    .map(toTask);
}

// The phone's archive screen and search read at most this many archived tasks, newest first.
export const ARCHIVE_LIMIT = 500;

/** A row of the archive as the phone shows it: done, on the day it was archived, as the web archive dates it. */
export function toArchived(row: TaskRow): z.input<typeof Task> {
  return { ...toTask(row), completed: true, completedAt: iso(row.updated_at) };
}
