import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, useNow } from "@/components/native";
import { DoneRow } from "@/components/tasks/DoneRow";
import { TaskRow } from "@/components/tasks/TaskRow";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useTasks } from "@/lib/task-store";
import { dayKey, searchTasks, TITLE_MAX, type Task } from "@/lib/tasks";
import { space, useThemeColors } from "@/lib/theme";
import { useArchiveActions } from "@/lib/use-archive-actions";

type Section = { key: "tasks" | "archive"; title: string; data: Task[] };

/** One field that looks through open tasks and the archive, by title and notes. */
export default function SearchScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { tasks, archive, loadArchive, complete } = useTasks();
  const { onRestore, onDelete } = useArchiveActions();
  const today = dayKey(useNow("minute"));
  const [query, setQuery] = useState("");
  const [barHeight, setBarHeight] = useState(0);
  useToastClearance(Math.max(0, barHeight - insets.bottom));

  // Older completed tasks are read once the search opens.
  useEffect(() => loadArchive(), [loadArchive]);

  const sections = useMemo<Section[]>(() => {
    const open = searchTasks(tasks, query).filter((task) => !task.completed).sort((a, b) => a.order - b.order);
    const done = searchTasks(archive, query);
    return (
      [
        { key: "tasks", title: t.tasks, data: open },
        { key: "archive", title: t.archive, data: done },
      ] as Section[]
    ).filter((section) => section.data.length > 0);
  }, [tasks, archive, query, t]);

  const onComplete = useCallback(
    (id: string) => {
      const undo = complete(id);
      success();
      toast.show({ message: t.completed, action: { label: t.undo, onPress: undo } });
    },
    [complete, toast, t],
  );
  const onOpen = useCallback((id: string) => router.push({ pathname: "/task/[id]", params: { id } }), [router]);
  const searching = query.trim().length > 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <SectionList
        sections={sections}
        keyExtractor={(task) => task.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingBottom: space.group }}
        renderSectionHeader={({ section }) => (
          <View className="flex-row items-center gap-stack bg-background pb-inline pt-margin">
            <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase leading-[18px] tracking-wide text-muted-foreground">
              {section.title}
            </Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {section.data.length}
            </Text>
          </View>
        )}
        renderItem={({ item, section }) =>
          section.key === "tasks" ? <TaskRow task={item} today={today} onComplete={onComplete} onOpen={onOpen} /> : <DoneRow task={item} onRestore={onRestore} onDelete={onDelete} />
        }
        ItemSeparatorComponent={() => <View className="ml-[44px] h-hairline bg-border" />}
        ListEmptyComponent={
          <View className="pt-pause">
            {searching ? <EmptyState title={t.nothingFound} description={t.nothingFoundBody} /> : <EmptyState title={t.searchHintTitle} description={t.searchHint} />}
          </View>
        }
      />

      <View
        onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        style={{ paddingBottom: insets.bottom + space.stack }}
        className="bg-background px-margin pt-stack"
      >
        <View style={readable} className="justify-center">
          <Input
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={t.searchPlaceholder}
            accessibilityLabel={t.searchPlaceholder}
            maxLength={TITLE_MAX}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className="rounded-full border-hairline border-border bg-card pl-[44px] pr-[48px] text-[17px]"
          />
          <View pointerEvents="none" className="absolute left-0 h-[44px] w-[44px] items-center justify-center">
            <SymbolView {...symbolProps("magnifyingglass")} size={20} tintColor={c.mutedForeground} />
          </View>
          {searching ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.clearSearch}
              onPress={() => setQuery("")}
              className="absolute right-0 h-[44px] w-[44px] items-center justify-center active:opacity-60"
            >
              <SymbolView {...symbolProps("xmark.circle")} size={20} tintColor={c.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
