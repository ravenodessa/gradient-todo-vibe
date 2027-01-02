import { requireOptionalNativeModule } from "expo";
import type * as SharingModule from "expo-sharing";
import { Platform, Share, TurboModuleRegistry, type ViewInstance } from "react-native";
import type * as ViewShotModule from "react-native-view-shot";

// Both are null in a build made before picture sharing was added: a plain import would crash that app at launch.
const ViewShot: typeof ViewShotModule | null = Platform.OS !== "web" && TurboModuleRegistry.get("RNViewShot") ? require("react-native-view-shot") : null;
const Sharing: typeof SharingModule | null = Platform.OS !== "web" && requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

/**
 * Opens the phone's share sheet with a picture of `card`; where a picture cannot be made, with `text` instead.
 * False when nothing could be shared.
 */
export async function shareCard(card: ViewInstance | null, text: string, title: string): Promise<boolean> {
  if (card && ViewShot && Sharing) {
    try {
      const uri = await ViewShot.captureRef(card, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: title });
      return true;
    } catch {
      // Falls through to the words.
    }
  }
  try {
    await Share.share({ message: text, title });
    return true;
  } catch {
    return false;
  }
}
