import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { useLanguage } from "@/lib/i18n";
import { DONE, labelReminderActions, taskReminders } from "@/lib/reminders";
import { useTasks } from "@/lib/task-store";
import { plannedReminders, snoozableTasks, type Reminder, type Task } from "@/lib/tasks";

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text);

/** Keeps the phone's pending notifications equal to the open tasks that have a time. */
function Schedule({ tasks }: { tasks: readonly Task[] }) {
  const list = useMemo(() => {
    const now = new Date();
    const byId = new Map(tasks.map((task) => [task.id, task]));
    return [
      ...plannedReminders(tasks, now).map((reminder: Reminder) => ({
        id: reminder.id,
        kind: "task" as const,
        title: reminder.title,
        body: reminder.notes && !isLink(reminder.notes) ? reminder.notes : undefined,
        at: reminder.at,
      })),
      // Their moment has passed, so nothing new is planned; listing them keeps a snoozed reminder alive.
      ...snoozableTasks(tasks, now).map((id) => ({ id, kind: "task" as const, title: byId.get(id)?.title ?? "", at: now })),
    ];
  }, [tasks]);
  taskReminders.useSchedule(list);
  return null;
}

/** Mounted once under the task store: plans the reminders and opens the task whose reminder was tapped. */
export function TaskReminders() {
  const { tasks, ready, complete } = useTasks();
  const router = useRouter();
  const language = useLanguage();
  const [tapped, setTapped] = useState<string | null>(null);
  const [finished, setFinished] = useState<string[]>([]);

  useEffect(() => labelReminderActions(), [language]);

  taskReminders.useAction("task", (event) => {
    if (event.action === "open") setTapped(event.id);
    if (event.action === DONE) setFinished((ids) => [...ids, event.id]);
  });

  // "Complete" can be pressed before the list is loaded; the task is ticked off once it is there.
  useEffect(() => {
    if (!finished.length || !ready) return;
    setFinished([]);
    finished.forEach((id) => complete(id));
  }, [finished, ready, complete]);

  // A tap can start the app; the task opens once the list is there.
  useEffect(() => {
    if (!tapped || !ready) return;
    setTapped(null);
    if (tasks.some((task) => task.id === tapped && !task.completed)) router.push(`/task/${tapped}`);
  }, [tapped, ready, tasks, router]);

  // Until the list is loaded nothing is known, so reminders already planned stay as they are.
  return ready ? <Schedule tasks={tasks} /> : null;
}
