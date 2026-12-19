import type { Recurrence } from "./tasks";

const en = {
  overdue: "Overdue",
  today: "Today",
  tomorrow: "Tomorrow",
  later: "Later",
  nextWeek: "Next week",
  addPlaceholder: "Add a task",
  addTask: "Add task",
  doneToday: (done: number, total: number) => `Done today: ${done} of ${total}`,
  doneTodayLabel: "Done today",
  left: (count: number) => `Left: ${count}`,
  completed: "Task completed",
  deleted: "Task deleted",
  moved: "Moved to tomorrow",
  undo: "Undo",
  allClear: "All clear",
  allClearBody: "New tasks appear here.",
  examples: "These are example tasks.",
  clearExamples: "Clear examples",
  complete: (title: string) => `Complete ${title}`,
  moveToTomorrow: "Move to tomorrow",
  task: "Task",
  title: "Title",
  notes: "Notes",
  notesPlaceholder: "Notes or a link",
  date: "Date",
  noDate: "No date",
  repeat: "Repeat",
  delete: "Delete task",
  openLink: "Open link",
  recurrence: {
    none: "No repeat",
    daily: "Daily",
    weekdays: "Weekdays",
    weekends: "Weekends",
    weekly: "Weekly",
    monthly: "Monthly",
    yearly: "Yearly",
  } satisfies Record<Recurrence | "none", string>,
};

const ru: typeof en = {
  overdue: "Просрочено",
  today: "Сегодня",
  tomorrow: "Завтра",
  later: "Позже",
  nextWeek: "Через неделю",
  addPlaceholder: "Новая задача",
  addTask: "Добавить задачу",
  doneToday: (done, total) => `Сделано сегодня: ${done} из ${total}`,
  doneTodayLabel: "Сделано сегодня",
  left: (count) => `Осталось: ${count}`,
  completed: "Задача выполнена",
  deleted: "Задача удалена",
  moved: "Перенесено на завтра",
  undo: "Отменить",
  allClear: "Всё сделано",
  allClearBody: "Новые задачи появятся здесь.",
  examples: "Это примеры задач.",
  clearExamples: "Убрать примеры",
  complete: (title) => `Выполнить: ${title}`,
  moveToTomorrow: "На завтра",
  task: "Задача",
  title: "Название",
  notes: "Заметки",
  notesPlaceholder: "Заметка или ссылка",
  date: "Дата",
  noDate: "Без даты",
  repeat: "Повтор",
  delete: "Удалить задачу",
  openLink: "Открыть ссылку",
  recurrence: {
    none: "Без повтора",
    daily: "Ежедневно",
    weekdays: "По будням",
    weekends: "По выходным",
    weekly: "Еженедельно",
    monthly: "Ежемесячно",
    yearly: "Ежегодно",
  },
};

function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return "en";
  }
}

export const locale = deviceLocale().toLowerCase().startsWith("ru") ? "ru" : "en";
export const t = locale === "ru" ? ru : en;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Saturday, 19 December": the day as the screen's title. */
export function longDay(date: Date): string {
  return capital(date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }));
}

/** "Sat, 19 Dec": a task's date beside its title. */
export function shortDay(date: Date): string {
  return capital(date.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }));
}
