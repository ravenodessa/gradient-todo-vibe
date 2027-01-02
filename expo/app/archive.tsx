import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/components/native";
import { DoneRow } from "@/components/tasks/DoneRow";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useTasks } from "@/lib/task-store";
import { space, useThemeColors } from "@/lib/theme";
import { useArchiveActions } from "@/lib/use-archive-actions";

/** Every completed task, newest first, as on the web app's archive page. */
export default function ArchiveScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { archive, archiveReady, archiveFailed, archiveHidden, loadArchive, clearArchive } = useTasks();
  const { onRestore, onDelete } = useArchiveActions();
  const [confirming, setConfirming] = useState(false);

  // Coming back to the screen picks up what was completed on the web.
  const load = useRef(loadArchive);
  load.current = loadArchive;
  useFocusEffect(useCallback(() => load.current(), []));

  const clear = () => {
    clearArchive();
    setConfirming(false);
    toast.show({ message: t.archiveCleared, duration: 1000 });
  };

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      data={archiveReady ? archive : []}
      keyExtractor={(task) => task.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
      renderItem={({ item }) => <DoneRow task={item} onRestore={onRestore} onDelete={onDelete} />}
      ItemSeparatorComponent={() => <View className="ml-[44px] h-hairline bg-border" />}
      ListHeaderComponent={
        archiveReady && archive.length > 0 ? (
          <Text className="pb-stack text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {t.archiveTotal(archive.length + archiveHidden)}
            {archiveHidden > 0 ? ` · ${t.archiveCut(archive.length)}` : ""}
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        archiveReady ? (
          <View className="pt-pause">
            <EmptyState title={t.archiveEmpty} description={t.archiveEmptyBody} action={{ label: t.backToTasks, onPress: () => (router.canGoBack() ? router.back() : router.replace("/")) }} />
          </View>
        ) : archiveFailed ? (
          <View className="pt-pause">
            <EmptyState title={t.archiveLoadFailed} description={t.loadFailedBody} action={{ label: t.retry, onPress: loadArchive }} />
          </View>
        ) : (
          <View className="gap-item pt-stack">
            {[0, 1, 2, 3].map((row) => (
              <View key={row} className="h-[44px] rounded-control bg-muted" />
            ))}
          </View>
        )
      }
      ListFooterComponent={
        archiveReady && archive.length > 0 ? (
          confirming ? (
            <View className="mt-group gap-item rounded-card bg-card px-inset py-inset">
              <Text accessibilityRole="header" className="text-[17px] font-semibold leading-[22px]">
                {t.deleteAllTitle}
              </Text>
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{t.deleteAllBody}</Text>
              <Pressable accessibilityRole="button" onPress={clear} className="min-h-[44px] items-center justify-center rounded-control bg-destructive px-4 py-3 active:opacity-80">
                <Text className="font-semibold text-destructive-foreground">{t.deleteAll}</Text>
              </Pressable>
              <Button variant="ghost" onPress={() => setConfirming(false)}>
                {t.cancel}
              </Button>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirming(true)}
              className="mt-group min-h-[44px] items-center justify-center rounded-control px-4 py-3 active:bg-secondary"
            >
              <Text className="text-destructive">{t.deleteAll}</Text>
            </Pressable>
          )
        ) : undefined
      }
    />
  );
}
