import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/components/native";
import { FavoriteRow } from "@/components/tasks/FavoriteRow";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { useFavorites } from "@/lib/favorite-store";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { TITLE_MAX } from "@/lib/tasks";
import { space, useThemeColors } from "@/lib/theme";

export default function FavoritesScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { favorites, ready, failed, reload, add, setPinned, addToTasks } = useFavorites();
  const input = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState("");
  const [barHeight, setBarHeight] = useState(0);
  useToastClearance(Math.max(0, barHeight - insets.bottom));

  // Coming back to the screen picks up what changed on the web.
  const refresh = useRef(reload);
  refresh.current = reload;
  useFocusEffect(useCallback(() => refresh.current(), []));

  const onAdd = useCallback(
    (id: string) => {
      if (!addToTasks(id)) return;
      success();
      toast.show({ message: t.addedToToday, duration: 1000 });
    },
    [addToTasks, toast, t],
  );
  const onPin = useCallback(
    (id: string, pinned: boolean) => {
      setPinned(id, pinned);
      tick();
    },
    [setPinned],
  );
  const onOpen = useCallback((id: string) => router.push({ pathname: "/favorite/[id]", params: { id } }), [router]);

  const hasDraft = draft.trim().length > 0;
  const submit = () => {
    if (!hasDraft) return;
    add(draft);
    tick();
    setDraft("");
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        data={ready ? favorites : []}
        keyExtractor={(favorite) => favorite.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: space.group }}
        renderItem={({ item }) => <FavoriteRow favorite={item} onAdd={onAdd} onOpen={onOpen} onPin={onPin} />}
        ItemSeparatorComponent={() => <View className="ml-[44px] h-hairline bg-border" />}
        ListEmptyComponent={
          ready ? (
            <View className="pt-pause">
              <EmptyState title={t.noFavorites} description={t.noFavoritesBody} action={{ label: t.addFavorite, onPress: () => input.current?.focus() }} />
            </View>
          ) : failed ? (
            <View className="pt-pause">
              <EmptyState title={t.favoritesLoadFailed} description={t.loadFailedBody} action={{ label: t.retry, onPress: reload }} />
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
          ready && favorites.length > 0 ? (
            <Text className="pt-group text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {t.favoritesTotal(favorites.length)}
            </Text>
          ) : undefined
        }
      />

      <View
        onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        style={{ paddingBottom: insets.bottom + space.stack }}
        className="bg-background px-margin pt-stack"
      >
        <View style={readable} className="flex-row items-center gap-stack">
          <Input
            ref={input}
            value={draft}
            onChangeText={setDraft}
            placeholder={t.favoritePlaceholder}
            accessibilityLabel={t.favoritePlaceholder}
            maxLength={TITLE_MAX}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={submit}
            className="flex-1 rounded-full border-hairline border-border bg-card text-[17px]"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.addFavorite}
            accessibilityState={{ disabled: !hasDraft }}
            disabled={!hasDraft}
            onPress={submit}
            className={`h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80 ${hasDraft ? "" : "opacity-40"}`}
          >
            <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={c.primaryForeground} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
