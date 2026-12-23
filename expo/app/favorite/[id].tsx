import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useFavorites } from "@/lib/favorite-store";
import { success } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { TITLE_MAX } from "@/lib/tasks";
import { space } from "@/lib/theme";

export default function FavoriteScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { favorites, rename, setPinned, remove, addToTasks } = useFavorites();
  const favorite = favorites.find((item) => item.id === id);
  const [title, setTitle] = useState(favorite?.title ?? "");

  useEffect(() => {
    if (!favorite) router.back();
  }, [favorite, router]);
  if (!favorite) return null;

  // The title saves as it changes; an emptied title keeps the last one.
  const saveTitle = (text: string) => {
    setTitle(text);
    rename(favorite.id, text);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.item }}
    >
      <Input value={title} onChangeText={saveTitle} accessibilityLabel={t.title} placeholder={t.title} maxLength={TITLE_MAX} className="text-[17px]" />
      <Button
        onPress={() => {
          if (!addToTasks(favorite.id)) return;
          success();
          router.back();
          toast.show({ message: t.addedToToday, duration: 1000 });
        }}
      >
        {t.addToToday}
      </Button>
      <Button variant="tinted" onPress={() => setPinned(favorite.id, !favorite.pinned)}>
        {favorite.pinned ? t.unpin : t.pin}
      </Button>
      <Button
        variant="ghost"
        className="mt-item"
        onPress={() => {
          const undo = remove(favorite.id);
          toast.show({ message: t.favoriteDeleted, action: { label: t.undo, onPress: undo } });
        }}
      >
        {t.deleteFavorite}
      </Button>
    </ScrollView>
  );
}
