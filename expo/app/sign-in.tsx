import { Stack, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleButton } from "@/components/GoogleButton";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { getLinks } from "@/lib/api.gen";
import { signInWithGoogle } from "@/lib/google-sign-in";
import { getT, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { signIn, signUp, useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

/** A sentence the person can act on, never the server's own wording. */
function authMessage(error: unknown): string {
  const { code, status, message } = (error ?? {}) as { code?: string; status?: number; message?: string };
  const text = (message ?? "").toLowerCase();
  const t = getT();
  if (code === "invalid_credentials" || text.includes("invalid login")) return t.authErrors.wrong;
  if (code === "email_not_confirmed" || text.includes("not confirmed")) return t.authErrors.unconfirmed;
  if (code === "user_already_exists" || text.includes("already registered")) return t.authErrors.exists;
  if (code === "weak_password" || text.includes("password should")) return t.authErrors.weak;
  if (code === "email_address_invalid" || code === "validation_failed") return t.authErrors.email;
  if (status === 429 || code?.includes("rate_limit")) return t.authErrors.busy;
  if (!status || text.includes("network") || text.includes("fetch")) return t.authErrors.offline;
  return t.authErrors.other;
}

export default function SignInScreen() {
  const t = useT();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useSession();
  const passwordField = useRef<TextInputInstance>(null);
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const onWeb = Platform.OS === "web";

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) {
      setProblem(t.fillBoth);
      return;
    }
    setBusy("email");
    setProblem(null);
    setNotice(null);
    try {
      if (creating) {
        await signUp(email.trim(), password);
        // With email confirmation on, a new account has no session until its link is opened.
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setCreating(false);
          setPassword("");
          setNotice(t.confirmEmail);
          return;
        }
      } else {
        await signIn(email.trim(), password);
      }
      leave();
    } catch (error) {
      setProblem(authMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    if (busy) return;
    setBusy("google");
    setProblem(null);
    try {
      if ((await signInWithGoogle()) === "signed-in") leave();
    } catch {
      setProblem(t.authErrors.google);
    } finally {
      setBusy(null);
    }
  };

  const openPrivacy = async () => {
    try {
      const { privacyUrl } = await getLinks();
      await WebBrowser.openBrowserAsync(privacyUrl);
    } catch {
      setProblem(t.linkFailed);
    }
  };

  const submitLabel = busy === "email" ? (creating ? t.creatingAccount : t.signingIn) : creating ? t.createAccount : t.signIn;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: creating ? t.createAccount : t.signIn }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item }}
      >
        <Text className="pb-stack text-[17px] leading-[24px] text-muted-foreground">{t.signInLead}</Text>

        {session ? null : (
          <>
            <Input
              value={email}
              onChangeText={setEmail}
              placeholder={t.email}
              accessibilityLabel={t.email}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passwordField.current?.focus()}
              className="text-[17px]"
            />
            <Input
              ref={passwordField}
              value={password}
              onChangeText={setPassword}
              placeholder={t.password}
              accessibilityLabel={t.password}
              secureTextEntry
              textContentType={creating ? "newPassword" : "password"}
              autoComplete={creating ? "new-password" : "current-password"}
              autoCapitalize="none"
              returnKeyType="go"
              onSubmitEditing={submit}
              className="text-[17px]"
            />

            {problem ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[20px] text-destructive">
                {problem}
              </Text>
            ) : null}
            {notice ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[20px] text-success">
                {notice}
              </Text>
            ) : null}

            <Button onPress={submit} disabled={busy !== null} accessibilityState={{ disabled: busy !== null, busy: busy === "email" }} className={busy ? "opacity-60" : ""}>
              {submitLabel}
            </Button>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setCreating(!creating);
                setProblem(null);
                setNotice(null);
              }}
              className="min-h-[44px] items-center justify-center active:opacity-60"
            >
              <Text className="text-[15px] text-primary">{creating ? t.haveAccount : t.noAccount}</Text>
            </Pressable>

            <View className="flex-row items-center gap-item py-stack">
              <View className="h-hairline flex-1 bg-border" />
              <Text className="text-[13px] uppercase leading-[18px] text-muted-foreground">{t.or}</Text>
              <View className="h-hairline flex-1 bg-border" />
            </View>

            <GoogleButton label={t.continueWithGoogle} onPress={google} disabled={onWeb || busy !== null} />
            {onWeb ? <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">{t.googleOnPhoneOnly}</Text> : null}

            <View className="pt-group">
              <Button variant="ghost" onPress={leave}>
                {t.continueAsGuest}
              </Button>
              <Text className="pt-inline text-center text-[13px] leading-[18px] text-muted-foreground">{t.guestNote}</Text>
            </View>
            <Pressable accessibilityRole="link" onPress={openPrivacy} className="min-h-[44px] items-center justify-center active:opacity-60">
              <Text className="text-[13px] leading-[18px] text-muted-foreground underline">{t.privacy}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
