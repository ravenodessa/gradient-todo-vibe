import { useRouter } from "expo-router";
import { useEffect } from "react";

// Android also opens the link Google sign-in returns through as a screen; it only steps back to where sign-in began.
export default function OAuthCallback() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
  return null;
}
