// Task rules shared by every screen. Pure functions: no React Native imports, so `bun test` can run them.

export type Recurrence = "daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly";

export const RECURRENCES: readonly Recurrence[] = ["daily", "weekdays", "weekends", "weekly", "monthly", "yearly"];

export const TITLE_MAX = 500;
export const NOTES_MAX = 200;

export type Task = {
  id: string;
  title: string;
  notes: string | null;
  /** Local day as yyyy-MM-dd, the same form the web app stores. */
  due: string | null;
  recurrence: Recurrence | null;
  order: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  example?: boolean;
};

export type TaskGroups = { overdue: Task[]; today: Task[]; tomorrow: Task[]; later: Task[] };

const two = (n: number) => String(n).padStart(2, "0");

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Noon of that local day, so adding days never crosses a daylight-saving edge. */
export function parseDay(key: string): Date {
  const [y = 1970, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: string, days: number): string {
  const date = parseDay(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

/** Monday of the week after the one `today` is in (weeks start on Monday). */
export function nextWeekStart(today: string): string {
  const weekday = parseDay(today).getDay();
  return addDays(today, weekday === 0 ? 1 : 8 - weekday);
}

/** The next day a repeating task falls on, after `current`. */
export function nextRecurrenceDate(current: string, recurrence: Recurrence): string {
  const date = parseDay(current);
  const isWeekend = () => date.getDay() === 0 || date.getDay() === 6;
  switch (recurrence) {
    case "daily":
      date.setDate(date.getDate() + 1);
      break;
    case "weekdays":
      do date.setDate(date.getDate() + 1);
      while (isWeekend());
      break;
    case "weekends":
      do date.setDate(date.getDate() + 1);
      while (!isWeekend());
      break;
    case "weekly":
      date.setDate(date.getDate() + 7);
      break;
    case "monthly":
      date.setMonth(date.getMonth() + 1);
      break;
    case "yearly":
      date.setFullYear(date.getFullYear() + 1);
      break;
  }
  return dayKey(date);
}

const byOrder = (a: Task, b: Task) => a.order - b.order;

/** Open tasks in the four sections: Overdue, Today, Tomorrow, Later (no date counts as Later). */
export function groupTasks(tasks: readonly Task[], today: string): TaskGroups {
  const tomorrow = addDays(today, 1);
  const open = tasks.filter((task) => !task.completed).sort(byOrder);
  return {
    overdue: open.filter((task) => task.due !== null && task.due < today),
    today: open.filter((task) => task.due === today),
    tomorrow: open.filter((task) => task.due === tomorrow),
    later: open.filter((task) => task.due === null || task.due > tomorrow),
  };
}

/** A new task goes to the top of its list. */
export function topOrder(tasks: readonly Task[]): number {
  return tasks.length ? Math.min(...tasks.map((task) => task.order)) - 1 : 0;
}

export function cleanTitle(text: string): string {
  return text.trim().slice(0, TITLE_MAX);
}

export function cleanNotes(text: string): string | null {
  const notes = text.trim().slice(0, NOTES_MAX);
  return notes ? notes : null;
}

/** Ticks a task off. A repeating task comes back as a new open task on its next date. */
export function completeTask(tasks: readonly Task[], id: string, now: Date, newId: string): Task[] {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.completed) return [...tasks];
  const stamp = now.toISOString();
  const done = tasks.map((item) => (item.id === id ? { ...item, completed: true, completedAt: stamp } : item));
  if (!task.recurrence) return done;
  const next: Task = {
    ...task,
    id: newId,
    due: nextRecurrenceDate(task.due ?? dayKey(now), task.recurrence),
    completed: false,
    completedAt: null,
    createdAt: stamp,
  };
  return [...done, next];
}

/** How many tasks were ticked off on that local day. */
export function doneOn(tasks: readonly Task[], day: string): number {
  return tasks.filter((task) => task.completed && task.completedAt !== null && dayKey(new Date(task.completedAt)) === day).length;
}

/** Tasks made on the phone before sign-in that go to the account: the person's own open ones, never the examples, in the order the list shows them. */
export function tasksToUpload(tasks: readonly Task[]): Task[] {
  return tasks.filter((task) => !task.example && !task.completed).sort(byOrder);
}

/** What stays in the phone's own list after sign-in: only what could not be copied yet, so nothing is copied twice. */
export function leftOnPhone(tasks: readonly Task[], uploadedIds: ReadonlySet<string>): Task[] {
  return tasksToUpload(tasks).filter((task) => !uploadedIds.has(task.id));
}

/** Puts a task back as open and removes the repeat its completion created. */
export function reopenTask(tasks: readonly Task[], id: string, nextId: string | null): Task[] {
  return tasks
    .filter((task) => task.id !== nextId)
    .map((task) => (task.id === id ? { ...task, completed: false, completedAt: null } : task));
}

/** The list with the item at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item as T);
  return next;
}

/** After a drag inside one section: each of its tasks takes its place in `ids` as its order, as on the web. */
export function reorderTasks(tasks: readonly Task[], ids: readonly string[]): Task[] {
  const place = new Map(ids.map((id, index) => [id, index]));
  return tasks.map((task) => {
    const order = place.get(task.id);
    return order === undefined ? task : { ...task, order };
  });
}

/** A task made from a favorite goes below that day's other open tasks, as on the web. */
export function orderBelow(tasks: readonly Task[], due: string): number {
  const sameDay = tasks.filter((task) => !task.completed && task.due === due);
  return sameDay.length ? Math.max(...sameDay.map((task) => task.order)) + 1 : 1;
}
