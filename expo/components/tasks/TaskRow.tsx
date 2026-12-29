import * as Linking from "expo-linking";
import { SymbolView } from "expo-symbols";
import { memo } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { clock, shortDay, useT } from "@/lib/i18n";
import { symbolProps } from "@/lib/symbols";
import { parseDay, type Task } from "@/lib/tasks";
import { useThemeColors } from "@/lib/theme";

type Props = {
  task: Task;
  today: string;
  onComplete: (id: string) => void;
  onOpen: (id: string) => void;
  /** Shown only on rows that are not already tomorrow's or later. */
  onTomorrow?: (id: string) => void;
};

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text);

export const TaskRow = memo(function TaskRow({ task, today, onComplete, onOpen, onTomorrow }: Props) {
  const t = useT();
  const c = useThemeColors();
  const overdue = task.due !== null && task.due < today;
  const dueToday = task.due === today;
  const dateClass = overdue ? "text-destructive" : dueToday ? "text-success" : "text-muted-foreground";
  const notes = task.notes;

  return (
    <View className="flex-row items-center">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false }}
        accessibilityLabel={t.complete(task.title)}
        onPress={() => onComplete(task.id)}
        className="min-h-[52px] min-w-[44px] items-start justify-center active:opacity-60"
      >
        <View className="h-[26px] w-[26px] rounded-full border-2 border-primary" />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={task.title}
        onPress={() => onOpen(task.id)}
        className="min-h-[52px] flex-1 justify-center py-stack active:opacity-60"
      >
        <Text className="text-[17px] leading-[22px] text-foreground">{task.title}</Text>
        {task.due || task.recurrence ? (
          <View className="mt-[2px] flex-row items-center gap-stack">
            {task.due ? <Text className={`text-[13px] leading-[18px] ${dateClass}`}>{shortDay(parseDay(task.due))}</Text> : null}
            {task.due && task.time ? (
              <View className="flex-row items-center gap-inline">
                <SymbolView {...symbolProps("bell")} size={13} tintColor={c.mutedForeground} />
                <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {clock(task.time)}
                </Text>
              </View>
            ) : null}
            {task.recurrence ? (
              <View className="flex-row items-center gap-inline">
                <SymbolView {...symbolProps("repeat")} size={13} tintColor={c.mutedForeground} />
                <Text className="text-[13px] leading-[18px] text-muted-foreground">{t.recurrence[task.recurrence]}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {notes ? (
          isLink(notes) ? (
            <Text
              accessibilityRole="link"
              numberOfLines={1}
              onPress={() => Linking.openURL(notes).catch(() => {})}
              className="mt-[2px] text-[13px] leading-[18px] text-primary"
            >
              {notes}
            </Text>
          ) : (
            <Text numberOfLines={1} className="mt-[2px] text-[13px] leading-[18px] text-muted-foreground">
              {notes}
            </Text>
          )
        ) : null}
      </Pressable>

      {onTomorrow ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.moveToTomorrow}
          onPress={() => onTomorrow(task.id)}
          className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60"
        >
          <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-secondary">
            <SymbolView {...symbolProps("arrow.right")} size={16} tintColor={c.mutedForeground} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
});
