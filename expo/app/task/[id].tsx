import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";

import { DateField, MenuButton } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useLanguage, useT } from "@/lib/i18n";
import { useTasks } from "@/lib/task-store";
import { addDays, cleanNotes, cleanTitle, dayKey, nextWeekStart, NOTES_MAX, parseDay, RECURRENCES, TITLE_MAX } from "@/lib/tasks";
import { space } from "@/lib/theme";

export default function TaskScreen() {
  const t = useT();
  const language = useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { tasks, update, remove } = useTasks();
  const task = tasks.find((item) => item.id === id);
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");

  useEffect(() => {
    if (!task) router.back();
  }, [task, router]);
  if (!task) return null;

  const today = dayKey(new Date());

  // Every field saves as it changes; an emptied title keeps the last one.
  const saveTitle = (text: string) => {
    setTitle(text);
    const clean = cleanTitle(text);
    if (clean) update(task.id, { title: clean });
  };
  const saveNotes = (text: string) => {
    setNotes(text);
    update(task.id, { notes: cleanNotes(text) });
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.item }}
    >
      <Input value={title} onChangeText={saveTitle} accessibilityLabel={t.title} placeholder={t.title} maxLength={TITLE_MAX} className="text-[17px]" />
      <View>
        <Input
          value={notes}
          onChangeText={saveNotes}
          accessibilityLabel={t.notes}
          placeholder={t.notesPlaceholder}
          maxLength={NOTES_MAX}
          multiline
          autoCapitalize="none"
          className="min-h-[88px] text-[17px]"
          style={{ textAlignVertical: "top" }}
        />
        <Text className="pt-inline text-right text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {notes.length} / {NOTES_MAX}
        </Text>
      </View>

      <View className="rounded-card bg-card px-inset py-stack">
        <DateField label={t.date} locale={language} value={parseDay(task.due ?? today)} onChange={(date) => update(task.id, { due: dayKey(date) })} />
        <View className="my-stack h-hairline bg-border" />
        <View className="min-h-[44px] flex-row items-center justify-between">
          <Text>{t.repeat}</Text>
          <MenuButton
            label={t.recurrence[task.recurrence ?? "none"]}
            actions={[
              { label: t.recurrence.none, onPress: () => update(task.id, { recurrence: null }) },
              ...RECURRENCES.map((value) => ({ label: t.recurrence[value], onPress: () => update(task.id, { recurrence: value }) })),
            ]}
          />
        </View>
      </View>

      <Button
        variant="tinted"
        onPress={() => {
          update(task.id, { due: addDays(today, 1) });
          router.back();
          toast.show({ message: t.moved });
        }}
      >
        {t.moveToTomorrow}
      </Button>
      <Button
        variant="tinted"
        onPress={() => {
          update(task.id, { due: nextWeekStart(today) });
          router.back();
          toast.show({ message: t.movedToNextWeek });
        }}
      >
        {t.moveToNextWeek}
      </Button>
      <Button
        variant="ghost"
        className="mt-item"
        onPress={() => {
          const undo = remove(task.id);
          toast.show({ message: t.deleted, action: { label: t.undo, onPress: undo } });
        }}
      >
        {t.delete}
      </Button>
    </ScrollView>
  );
}
