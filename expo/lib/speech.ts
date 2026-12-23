import { requireOptionalNativeModule } from "expo";
import type * as SpeechModule from "expo-speech-recognition";
import { Platform } from "react-native";

// Null in a build made before speech recognition was added: a plain import would crash that app at launch.
export const Speech: typeof SpeechModule | null = Platform.OS === "web" || requireOptionalNativeModule("ExpoSpeechRecognition") ? require("expo-speech-recognition") : null;

export const useSpeechRecognitionEvent: typeof SpeechModule.useSpeechRecognitionEvent = Speech?.useSpeechRecognitionEvent ?? (() => {});
