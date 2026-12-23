import { SymbolView } from "expo-symbols";
import { memo } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { Favorite } from "@/lib/favorites";
import { useT } from "@/lib/i18n";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Props = {
  favorite: Favorite;
  onAdd: (id: string) => void;
  onOpen: (id: string) => void;
  onPin: (id: string, pinned: boolean) => void;
};

export const FavoriteRow = memo(function FavoriteRow({ favorite, onAdd, onOpen, onPin }: Props) {
  const t = useT();
  const c = useThemeColors();
  return (
    <View className="flex-row items-center">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={favorite.pinned ? t.unpin : t.pin}
        accessibilityState={{ selected: favorite.pinned }}
        onPress={() => onPin(favorite.id, !favorite.pinned)}
        className="min-h-[52px] min-w-[44px] items-start justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("pin")} size={22} tintColor={favorite.pinned ? c.primary : c.mutedForeground} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${favorite.title}. ${t.timesAdded(favorite.usageCount)}`}
        onPress={() => onOpen(favorite.id)}
        className="min-h-[52px] flex-1 justify-center py-stack active:opacity-60"
      >
        <Text className="text-[17px] leading-[22px] text-foreground">
          {favorite.title}
          <Text className="text-[17px] leading-[22px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {` (${favorite.usageCount})`}
          </Text>
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.addTitleToToday(favorite.title)}
        onPress={() => onAdd(favorite.id)}
        className="min-h-[52px] min-w-[52px] items-end justify-center active:opacity-60"
      >
        <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-primary/15">
          <SymbolView {...symbolProps("plus")} size={20} tintColor={c.primary} />
        </View>
      </Pressable>
    </View>
  );
});
