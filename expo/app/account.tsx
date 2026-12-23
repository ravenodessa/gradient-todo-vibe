import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { deleteAccount, getLinks } from "@/lib/api.gen";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

export default function AccountScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { session, loading } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Signed out, here or on another screen: there is no account to show.
  useEffect(() => {
    if (!loading && !session) router.replace("/");
  }, [loading, session, router]);

  const openPrivacy = async () => {
    try {
      const { privacyUrl } = await getLinks();
      await WebBrowser.openBrowserAsync(privacyUrl);
    } catch {
      setProblem(t.linkFailed);
    }
  };

  const leave = async () => {
    await signOut();
    toast.show({ message: t.signedOut });
  };

  const erase = async () => {
    if (deleting) return;
    setDeleting(true);
    setProblem(null);
    try {
      await deleteAccount();
      await signOut();
      toast.show({ message: t.accountDeleted });
    } catch {
      setProblem(t.deleteFailed);
      setDeleting(false);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item }}
    >
      <View className="rounded-card bg-card px-inset py-item">
        {session ? (
          <>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{t.signedInAs}</Text>
            <Text selectable className="pt-inline text-[17px] leading-[22px]">
              {session.user.email || "—"}
            </Text>
          </>
        ) : (
          <View className="gap-stack">
            <View className="h-[18px] w-[96px] rounded-control bg-muted" />
            <View className="h-[22px] w-[200px] rounded-control bg-muted" />
          </View>
        )}
      </View>

      <Pressable accessibilityRole="link" onPress={openPrivacy} className="min-h-[44px] flex-row items-center rounded-card bg-card px-inset py-stack active:opacity-70">
        <Text className="flex-1 text-[17px] leading-[22px]">{t.privacy}</Text>
        <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
      </Pressable>

      {problem ? (
        <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[20px] text-destructive">
          {problem}
        </Text>
      ) : null}

      <Button variant="tinted" onPress={leave} disabled={!session || deleting} className="mt-item">
        {t.signOut}
      </Button>

      {confirming ? (
        <View className="mt-item gap-item rounded-card bg-card px-inset py-inset">
          <Text accessibilityRole="header" className="text-[17px] font-semibold leading-[22px]">
            {t.deleteConfirmTitle}
          </Text>
          <Text className="text-[15px] leading-[20px] text-muted-foreground">{t.deleteConfirmBody}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: deleting, busy: deleting }}
            disabled={deleting}
            onPress={erase}
            className={`min-h-[44px] items-center justify-center rounded-control bg-destructive px-4 py-3 active:opacity-80 ${deleting ? "opacity-60" : ""}`}
          >
            <Text className="font-semibold text-destructive-foreground">{deleting ? t.deleting : t.deleteConfirm}</Text>
          </Pressable>
          <Button variant="ghost" disabled={deleting} onPress={() => setConfirming(false)}>
            {t.cancel}
          </Button>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={!session}
          onPress={() => setConfirming(true)}
          className="min-h-[44px] items-center justify-center rounded-control px-4 py-3 active:bg-secondary"
        >
          <Text className="text-destructive">{t.deleteAccount}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
