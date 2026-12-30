import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { useToast } from "@/components/ui/Toast";
import { useLanguage, useT } from "@/lib/i18n";
import { DONE, SNOOZE, labelReminderActions, taskReminders } from "@/lib/reminders";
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
  const { tasks, ready, complete } = useTasks();
  const router = useRouter();
  const language = useLanguage();
  const t = useT();
  const toast = useToast();
  const [tapped, setTapped] = useState<{ id: string; snooze: boolean } | null>(null);
  const [finished, setFinished] = useState<string[]>([]);

  useEffect(() => labelReminderActions(), [language]);

  taskReminders.useAction("task", (event) => {
    if (event.action === "open") setTapped({ id: event.id, snooze: false });
    if (event.action === SNOOZE) setTapped({ id: event.id, snooze: true });
    if (event.action === DONE) setFinished((ids) => [...ids, event.id]);
  });

  // "Complete" can be pressed before the list is loaded; the task is ticked off once it is there.
  useEffect(() => {
    if (!finished.length || !ready) return;
    setFinished([]);
    for (const id of finished) {
      if (!tasks.some((task) => task.id === id && !task.completed)) continue;
      const undo = complete(id);
      // On Android the button brings the app forward: say what it did, with a way back.
      toast.show({ message: t.completed, action: { label: t.undo, onPress: undo } });
    }
  }, [finished, ready, tasks, complete, toast, t]);

  // A tap can start the app; the task opens once the list is there.
  useEffect(() => {
    if (!tapped || !ready) return;
    setTapped(null);
    if (tasks.some((task) => task.id === tapped.id && !task.completed)) router.push(tapped.snooze ? `/snooze/${tapped.id}` : `/task/${tapped.id}`);
  }, [tapped, ready, tasks, router]);

  // Until the list is loaded nothing is known, so reminders already planned stay as they are.
  return ready ? <Schedule tasks={tasks} /> : null;
}
