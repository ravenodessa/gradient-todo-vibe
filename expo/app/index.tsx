import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, SectionList, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, HeaderActions, Meter, useNow } from "@/components/native";
import { SortableCell, SortableSections } from "@/components/tasks/Sortable";
import { TaskRow } from "@/components/tasks/TaskRow";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { dictated, speechLocale } from "@/lib/dictation";
import { LANGUAGES, longDay, setLanguage, useLanguage, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useTasks } from "@/lib/task-store";
import { addDays, dayKey, doneOn, groupTasks, moveItem, TITLE_MAX, type Task } from "@/lib/tasks";
import { space, useThemeColors } from "@/lib/theme";
import { useDictation, type DictationProblem } from "@/lib/use-dictation";

type Section = { key: "overdue" | "today" | "tomorrow" | "later"; title: string; data: Task[] };

export default function DayScreen() {
  const t = useT();
  const language = useLanguage();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { tasks, ready, mode, failed, reload, add, complete, update, reorder, moveOverdue, clearExamples } = useTasks();
  const now = useNow("minute");
  const today = dayKey(now);
  const input = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState("");
  const [barHeight, setBarHeight] = useState(0);
  useToastClearance(Math.max(0, barHeight - insets.bottom));

  const groups = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const sections = useMemo<Section[]>(
    () =>
      (
        [
          { key: "overdue", title: t.overdue, data: groups.overdue },
          { key: "today", title: t.today, data: groups.today },
          { key: "tomorrow", title: t.tomorrow, data: groups.tomorrow },
          { key: "later", title: t.later, data: groups.later },
        ] as Section[]
      ).filter((section) => section.data.length > 0),
    [groups, t],
  );

  const done = doneOn(tasks, today);
  const dayTotal = done + groups.today.length + groups.overdue.length;
  const openCount = sections.reduce((sum, section) => sum + section.data.length, 0);
  const hasExamples = tasks.some((task) => task.example);

  // A drag ends with the finger lifting over a row: that release is not a tap.
  const dragging = useRef(false);
  const onMove = useCallback(
    (key: string, from: number, to: number) => {
      const ids = groups[key as Section["key"]].map((task) => task.id);
      reorder(moveItem(ids, from, to));
    },
    [groups, reorder],
  );

  const onComplete = useCallback(
    (id: string) => {
      if (dragging.current) return;
      const undo = complete(id);
      success();
      toast.show({ message: t.completed, action: { label: t.undo, onPress: undo } });
    },
    [complete, toast, t],
  );
  const onTomorrow = useCallback(
    (id: string) => {
      if (dragging.current) return;
      const undo = update(id, { due: addDays(dayKey(new Date()), 1) });
      tick();
      toast.show({ message: t.moved, action: { label: t.undo, onPress: undo } });
    },
    [update, toast, t],
  );
  const onMoveOverdue = (tomorrow: boolean) => {
    const day = dayKey(new Date());
    const { count, undo } = moveOverdue(tomorrow ? addDays(day, 1) : day);
    if (!count) return;
    tick();
    toast.show({ message: t.overdueMoved(count, tomorrow), action: { label: t.undo, onPress: undo } });
  };
  const onOpen = useCallback(
    (id: string) => {
      if (dragging.current) return;
      router.push({ pathname: "/task/[id]", params: { id } });
    },
    [router],
  );

  // Dictation adds to what was in the field when the microphone was tapped.
  const typed = useRef("");
  const onSpoken = useCallback((spoken: string) => setDraft(dictated(typed.current, spoken, TITLE_MAX)), []);
  const onVoiceProblem = useCallback(
    (problem: DictationProblem) => toast.show({ message: problem === "denied" ? t.voiceDenied : problem === "failed" ? t.voiceFailed : t.voiceUnavailable, symbol: "mic.slash" }),
    [toast, t],
  );
  const voice = useDictation(speechLocale(language), onSpoken, onVoiceProblem);
  const onMic = () => {
    if (!voice.listening) typed.current = draft;
    tick();
    void voice.toggle();
  };

  const submit = (due: string) => {
    if (!draft.trim()) return;
    voice.cancel();
    add(draft, due);
    tick();
    setDraft("");
  };
  const hasDraft = draft.trim().length > 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: longDay(now) }} />
      <HeaderActions actions={[{ icon: "magnifyingglass", label: t.search, onPress: () => router.push("/search") }, { icon: "globe", label: t.language, menu: LANGUAGES.map(({ code, name }) => ({ label: name, icon: code === language ? "checkmark" : undefined, onPress: () => setLanguage(code) })) }, { icon: "star", label: t.favorites, onPress: () => router.push("/favorites") }, { icon: "person.circle", label: mode === "account" ? t.account : t.signIn, onPress: () => router.push(mode === "account" ? "/account" : "/sign-in") }]} />
      <SortableSections sections={sections} onMove={onMove} dragging={dragging}>
      <SectionList
        sections={ready ? sections : []}
        CellRendererComponent={SortableCell}
        keyExtractor={(task) => task.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingBottom: space.group }}
        ListHeaderComponent={
          ready ? (
            <View>
              {mode === "guest" ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.syncTitle}. ${t.syncBody}`}
                  onPress={() => router.push("/sign-in")}
                  className="mt-stack min-h-[44px] flex-row items-center gap-item rounded-card bg-primary/15 px-inset py-item active:bg-primary/25"
                >
                  <SymbolView {...symbolProps("person.circle")} size={24} tintColor={c.primary} />
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold leading-[22px] text-primary">{t.syncTitle}</Text>
                    <Text className="text-[13px] leading-[18px] text-muted-foreground">{t.syncBody}</Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.primary} />
                </Pressable>
              ) : null}
              {dayTotal > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.summary}. ${t.doneToday(done, dayTotal)}`}
                  onPress={() => router.push("/summary")}
                  className="min-h-[44px] pb-item pt-stack active:opacity-60"
                >
                  <View className="flex-row items-center pb-stack">
                    <Text className="flex-1 text-[15px] leading-[20px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {t.doneToday(done, dayTotal)}
                    </Text>
                    <Text className="text-[15px] font-semibold leading-[20px] text-primary">{t.summary}</Text>
                    <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.primary} />
                  </View>
                  <Meter bare label={t.doneTodayLabel} value={done} max={dayTotal} valueText={`${done} / ${dayTotal}`} />
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <View className="bg-background pt-margin">
          <View className="flex-row items-center gap-stack pb-inline">
            {section.key === "overdue" ? <SymbolView {...symbolProps("exclamationmark.triangle")} size={15} tintColor={c.destructive} /> : null}
            <Text accessibilityRole="header" className={`text-[13px] font-semibold uppercase leading-[18px] tracking-wide ${section.key === "overdue" ? "text-destructive" : "text-muted-foreground"}`}>
              {section.title}
            </Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {section.data.length}
            </Text>
          </View>
            {section.key === "overdue" ? (
              <View className="flex-row gap-stack pb-stack pt-inline">
                {[
                  { label: t.allToToday, hint: t.moveOverdueToToday, tomorrow: false },
                  { label: t.allToTomorrow, hint: t.moveOverdueToTomorrow, tomorrow: true },
                ].map((move) => (
                  <Pressable
                    key={move.label}
                    accessibilityRole="button"
                    accessibilityLabel={move.hint}
                    onPress={() => onMoveOverdue(move.tomorrow)}
                    className="min-h-[44px] flex-1 flex-row items-center justify-center gap-inline rounded-control bg-primary/15 px-stack active:bg-primary/25"
                  >
                    <SymbolView {...symbolProps(move.tomorrow ? "arrow.right" : "arrow.down")} size={15} tintColor={c.primary} />
                    <Text className="text-[15px] font-semibold text-primary">{move.label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        )}
        renderItem={({ item, section }) => (
          <TaskRow
            task={item}
            today={today}
            onComplete={onComplete}
            onOpen={onOpen}
            onTomorrow={section.key === "overdue" || section.key === "today" ? onTomorrow : undefined}
          />
        )}
        ItemSeparatorComponent={() => <View className="ml-[44px] h-hairline bg-border" />}
        ListEmptyComponent={
          ready ? (
            <View className="pt-pause">
              <EmptyState title={t.allClear} description={t.allClearBody} action={{ label: t.addTask, onPress: () => input.current?.focus() }} />
            </View>
          ) : failed ? (
            <View className="pt-pause">
              <EmptyState title={t.loadFailed} description={t.loadFailedBody} action={{ label: t.retry, onPress: reload }} />
            </View>
          ) : (
            <View className="gap-item pt-group">
              {[0, 1, 2, 3].map((row) => (
                <View key={row} className="h-[44px] rounded-control bg-muted" />
              ))}
            </View>
          )
        }
        ListFooterComponent={
          ready ? (
            <View className="pt-group">
              {openCount > 0 ? (
                <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {t.left(openCount)}
                </Text>
              ) : null}
              {hasExamples ? (
                <View className="flex-row items-center justify-between pt-stack">
                  <Text className="flex-1 text-[13px] leading-[18px] text-muted-foreground">{t.examples}</Text>
                  <Pressable accessibilityRole="button" onPress={clearExamples} className="min-h-[44px] justify-center pl-item active:opacity-60">
                    <Text className="text-[15px] font-semibold text-primary">{t.clearExamples}</Text>
                  </Pressable>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.archive}
                onPress={() => router.push("/archive")}
                className="mt-item min-h-[44px] flex-row items-center gap-item rounded-card bg-card px-inset py-stack active:opacity-70"
              >
                <SymbolView {...symbolProps("archivebox")} size={20} tintColor={c.mutedForeground} />
                <Text className="flex-1 text-[17px] leading-[22px]">{t.archive}</Text>
                <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
          ) : undefined
        }
      />
      </SortableSections>

      <View
        onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        style={{ paddingBottom: insets.bottom + space.stack }}
        className="bg-background px-margin pt-stack"
      >
        <View style={readable}>
          {hasDraft ? (
            <View className="flex-row gap-stack pb-stack">
              {[
                { label: t.today, due: today },
                { label: t.tomorrow, due: addDays(today, 1) },
                { label: t.nextWeek, due: addDays(today, 7) },
              ].map((chip) => (
                <Pressable
                  key={chip.label}
                  accessibilityRole="button"
                  onPress={() => submit(chip.due)}
                  className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-primary/15 px-stack active:bg-primary/25"
                >
                  <Text className="text-[15px] font-semibold text-primary">{chip.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View className="flex-row items-center gap-stack">
            <View className="flex-1 justify-center">
              <Input
                ref={input}
                value={draft}
                onChangeText={setDraft}
                placeholder={voice.listening ? t.listening : t.addPlaceholder}
                accessibilityLabel={t.addPlaceholder}
                maxLength={TITLE_MAX}
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={() => submit(today)}
                className="rounded-full border-hairline border-border bg-card pr-[48px] text-[17px]"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={voice.listening ? t.stopDictation : t.dictate}
                accessibilityHint={voice.available ? undefined : t.voiceUnavailable}
                accessibilityState={{ selected: voice.listening }}
                onPress={onMic}
                className="absolute right-0 h-[44px] w-[44px] items-center justify-center active:opacity-60"
              >
                <View className={`h-[32px] w-[32px] items-center justify-center rounded-full ${voice.listening ? "bg-destructive" : ""} ${voice.available ? "" : "opacity-40"}`}>
                  <SymbolView {...symbolProps(voice.listening ? "mic.slash" : "mic")} size={20} tintColor={voice.listening ? c.destructiveForeground : c.mutedForeground} />
                </View>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.addTask}
              accessibilityState={{ disabled: !hasDraft }}
              disabled={!hasDraft}
              onPress={() => submit(today)}
              className={`h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80 ${hasDraft ? "" : "opacity-40"}`}
            >
              <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={c.primaryForeground} />
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
