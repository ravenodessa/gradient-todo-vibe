import { SymbolView } from "expo-symbols";
import { memo, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { shortDay, useT } from "@/lib/i18n";
import { symbolProps } from "@/lib/symbols";
import type { Task } from "@/lib/tasks";
import { useThemeColors } from "@/lib/theme";

type Props = {
  task: Task;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
};

/** A completed task in the archive: bring it back, or delete it for good after a second tap. */
export const DoneRow = memo(function DoneRow({ task, onRestore, onDelete }: Props) {
  const t = useT();
  const c = useThemeColors();
  const [confirming, setConfirming] = useState(false);

  return (
    <View className="flex-row items-center">
      <View className="min-h-[52px] min-w-[44px] items-start justify-center">
        <View className="h-[26px] w-[26px] items-center justify-center rounded-full bg-primary/15">
          <SymbolView {...symbolProps("checkmark")} size={16} tintColor={c.primary} />
        </View>
      </View>

      <View className="min-h-[52px] flex-1 justify-center py-stack">
        <Text className="text-[17px] leading-[22px] text-muted-foreground" style={{ textDecorationLine: "line-through" }}>
          {task.title}
        </Text>
        {task.completedAt ? (
          <Text className="mt-[2px] text-[13px] leading-[18px] text-muted-foreground">{t.doneOnDay(shortDay(new Date(task.completedAt)))}</Text>
        ) : null}
      </View>

      {confirming ? (
        <View className="flex-row items-center gap-stack pl-stack">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.deleteTitleForever(task.title)}
            onPress={() => onDelete(task.id)}
            className="min-h-[44px] items-center justify-center rounded-control bg-destructive px-item active:opacity-80"
          >
            <Text className="text-[15px] font-semibold text-destructive-foreground">{t.deleteForever}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.cancel}
            onPress={() => setConfirming(false)}
            className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
          >
            <SymbolView {...symbolProps("xmark")} size={18} tintColor={c.mutedForeground} />
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.restoreTitle(task.title)}
            onPress={() => onRestore(task.id)}
            className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
          >
            <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-primary/15">
              <SymbolView {...symbolProps("arrow.uturn.backward")} size={16} tintColor={c.primary} />
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.deleteTitleForever(task.title)}
            onPress={() => setConfirming(true)}
            className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60"
          >
            <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-secondary">
              <SymbolView {...symbolProps("trash")} size={16} tintColor={c.mutedForeground} />
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
});
