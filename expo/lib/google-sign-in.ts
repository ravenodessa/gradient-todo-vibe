// Google sign-in for the installed app: the system browser signs the person in and returns a one-time code
// through the app's own link. Quick view cannot run it, because it never returns through that link.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";

import { supabase } from "../integrations/supabase/client";

const configured = Constants.expoConfig?.scheme;
const scheme = (Array.isArray(configured) ? configured[0] : configured) ?? "p60c7fd6105634c988563f2afa368c73a";
const redirectTo = `${scheme}://oauth-callback`;

// Used for the sign-in exchange only: it keeps no session, so it never refreshes or revokes the person's tokens.
let exchange: SupabaseClient | undefined;
function exchangeClient(): SupabaseClient {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Sign-in is not configured");
  exchange ??= createClient(url, key, {
    auth: { flowType: "pkce", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "google-signin-pkce" },
  });
  return exchange;
}

export async function signInWithGoogle(): Promise<"signed-in" | "cancelled"> {
  const client = exchangeClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
  if (!data.url) throw new Error("No sign-in page");

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  // The person closed the browser: not an error.
  if (result.type !== "success") return "cancelled";

  const code = /[?&]code=([^&#]+)/.exec(result.url)?.[1];
  if (!code) throw new Error("No sign-in code");
  const exchanged = await client.auth.exchangeCodeForSession(decodeURIComponent(code));
  if (exchanged.error) throw exchanged.error;
  const { access_token, refresh_token } = exchanged.data.session;
  const handed = await supabase.auth.setSession({ access_token, refresh_token });
  if (handed.error) throw handed.error;
  return "signed-in";
}
