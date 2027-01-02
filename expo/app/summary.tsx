import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { ScrollView, type ViewInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, useNow } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { longDay, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { shareCard } from "@/lib/share-card";
import { symbolProps } from "@/lib/symbols";
import { useTasks } from "@/lib/task-store";
import { dayKey, doneList } from "@/lib/tasks";
import { space, useThemeColors } from "@/lib/theme";

// As on the web card: the first nine tasks by name, the rest as a count.
const SHOWN = 9;

/** The day's summary card: what was completed today, ready to share. */
export default function SummaryScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { tasks, ready } = useTasks();
  const now = useNow("minute");
  const card = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);

  const done = doneList(tasks, dayKey(now));
  const shown = done.slice(0, SHOWN);
  const more = done.length - shown.length;
  const date = longDay(now);
  const appName = Constants.expoConfig?.name ?? "";

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    const lines = [`${t.summary} — ${date}`, t.summaryCount(done.length), ...shown.map((task) => `✓ ${task.title}`), ...(more > 0 ? [t.summaryMore(more)] : [])];
    const shared = await shareCard(card.current, lines.join("\n"), t.summary);
    setSharing(false);
    if (!shared) toast.show({ message: t.shareFailed });
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item }}
    >
      {!ready ? (
        <View className="h-[360px] rounded-card bg-muted" />
      ) : done.length === 0 ? (
        <View className="pt-pause">
          <EmptyState title={t.summaryEmpty} description={t.summaryEmptyBody} action={{ label: t.backToTasks, onPress: () => (router.canGoBack() ? router.back() : router.replace("/")) }} />
        </View>
      ) : (
        <>
          {/* collapsable={false}: Android must keep this view for a picture to be taken of it. */}
          <View ref={card} collapsable={false} testID="summary-card" className="overflow-hidden rounded-card">
            <LinearGradient colors={[c.winFrom, c.winTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: space.inset }}>
              <View className="min-h-[380px] rounded-card border-hairline border-white/40 bg-white/15 p-margin">
                <Text className="text-[13px] font-semibold uppercase leading-[18px] tracking-wide text-white/85">{date}</Text>
                <Text accessibilityRole="header" className="pt-inline text-[34px] font-bold leading-[41px] text-white">
                  {t.summary}
                </Text>
                <Text className="pt-inline text-[17px] leading-[22px] text-white/85" style={{ fontVariant: ["tabular-nums"] }}>
                  {t.summaryCount(done.length)}
                </Text>
                <View className="flex-1 gap-item pt-margin">
                  {shown.map((task) => (
                    <View key={task.id} className="flex-row items-center gap-item">
                      <View className="h-[24px] w-[24px] items-center justify-center rounded-full bg-white">
                        <SymbolView {...symbolProps("checkmark")} size={15} tintColor={c.winFrom} />
                      </View>
                      <Text numberOfLines={1} className="flex-1 text-[17px] leading-[22px] text-white">
                        {task.title}
                      </Text>
                    </View>
                  ))}
                  {more > 0 ? <Text className="pl-[36px] text-[15px] leading-[20px] text-white/75">{t.summaryMore(more)}</Text> : null}
                </View>
                {appName ? <Text className="pt-margin text-[13px] font-semibold leading-[18px] text-white/80">{appName}</Text> : null}
              </View>
            </LinearGradient>
          </View>
          <Button onPress={share} disabled={sharing} accessibilityState={{ disabled: sharing, busy: sharing }} className="mt-stack">
            {t.share}
          </Button>
        </>
      )}
      {ready ? (
        <Button variant="tinted" onPress={() => router.push("/archive")}>
          {t.archive}
        </Button>
      ) : null}
    </ScrollView>
  );
}
