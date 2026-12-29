import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { taskReminders } from "@/lib/reminders";
import { useTasks } from "@/lib/task-store";
import { plannedReminders, type Reminder, type Task } from "@/lib/tasks";

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text);

/** Keeps the phone's pending notifications equal to the open tasks that have a time. */
function Schedule({ tasks }: { tasks: readonly Task[] }) {
  const list = useMemo(
    () =>
      plannedReminders(tasks, new Date()).map((reminder: Reminder) => ({
        id: reminder.id,
        kind: "task" as const,
        title: reminder.title,
        body: reminder.notes && !isLink(reminder.notes) ? reminder.notes : undefined,
        at: reminder.at,
      })),
    [tasks],
  );
  taskReminders.useSchedule(list);
  return null;
}

/** Mounted once under the task store: plans the reminders and opens the task whose reminder was tapped. */
export function TaskReminders() {
  const { tasks, ready } = useTasks();
  const router = useRouter();
  const [tapped, setTapped] = useState<string | null>(null);

  taskReminders.useAction("task", (event) => {
    if (event.action === "open") setTapped(event.id);
  });

  // A tap can start the app; the task opens once the list is there.
  useEffect(() => {
    if (!tapped || !ready) return;
    setTapped(null);
    if (tasks.some((task) => task.id === tapped && !task.completed)) router.push(`/task/${tapped}`);
  }, [tapped, ready, tasks, router]);

  // Until the list is loaded nothing is known, so reminders already planned stay as they are.
  return ready ? <Schedule tasks={tasks} /> : null;
}
