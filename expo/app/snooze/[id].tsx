import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, Text } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { clock, useT } from "@/lib/i18n";
import { useTasks } from "@/lib/task-store";
import { SNOOZE_OPTIONS, snoozed, type Snooze } from "@/lib/tasks";
import { space } from "@/lib/theme";

/** Opened by "Snooze" on a reminder: how long to put the task off. */
export default function SnoozeScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { tasks, ready, update } = useTasks();
  const task = tasks.find((item) => item.id === id && !item.completed);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  useEffect(() => {
    // The list may still be loading when a reminder opens this screen.
    if (ready && !task) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, task]);
  if (!task) return null;

  const snooze = (option: Snooze) => {
    const next = snoozed(task, new Date(), option);
    const undo = update(task.id, next);
    close();
    const time = clock(next.time);
    toast.show({ message: option === "tomorrow" ? t.snoozedTomorrow(time) : t.snoozedUntil(time), action: { label: t.undo, onPress: undo } });
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.item }}>
      <Text className="text-[17px] font-semibold text-foreground" numberOfLines={2}>
        {task.title}
      </Text>
      {SNOOZE_OPTIONS.map((option) => (
        <Button key={option} variant="tinted" onPress={() => snooze(option)}>
          {option === "tomorrow" ? t.snoozeTomorrow : t.snoozeFor(option)}
        </Button>
      ))}
    </ScrollView>
  );
}
