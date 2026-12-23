import { useCallback, useEffect, useRef, useState } from "react";

import { Speech, useSpeechRecognitionEvent } from "./speech";

export type DictationProblem = "unavailable" | "denied" | "failed";

/**
 * Dictation into one field: `onText` gets everything heard so far, again on each update.
 * `toggle` starts listening or stops it; `cancel` stops and drops what arrives afterwards.
 */
export function useDictation(locale: string, onText: (spoken: string) => void, onProblem: (problem: DictationProblem) => void) {
  const [listening, setListening] = useState(false);
  const active = useRef(false);
  const handlers = useRef({ onText, onProblem });
  handlers.current = { onText, onProblem };

  const finish = useCallback(() => {
    active.current = false;
    setListening(false);
  }, []);

  useSpeechRecognitionEvent("result", (event) => {
    if (active.current) handlers.current.onText(event.results[0]?.transcript ?? "");
  });
  useSpeechRecognitionEvent("end", finish);
  useSpeechRecognitionEvent("error", (event) => {
    const wasActive = active.current;
    finish();
    if (!wasActive || event.error === "aborted" || event.error === "no-speech") return;
    handlers.current.onProblem(event.error === "not-allowed" ? "denied" : event.error === "service-not-allowed" || event.error === "language-not-supported" ? "unavailable" : "failed");
  });

  const cancel = useCallback(() => {
    if (!active.current) return;
    finish();
    try {
      Speech?.ExpoSpeechRecognitionModule.abort();
    } catch {}
  }, [finish]);

  const toggle = useCallback(async () => {
    const recognizer = Speech?.ExpoSpeechRecognitionModule;
    if (active.current) {
      // Stop keeps what was heard: the final result still arrives before "end".
      try {
        recognizer?.stop();
      } catch {}
      return;
    }
    try {
      if (!recognizer || !recognizer.isRecognitionAvailable()) return handlers.current.onProblem("unavailable");
      const permission = await recognizer.requestPermissionsAsync();
      if (!permission.granted) return handlers.current.onProblem("denied");
      active.current = true;
      setListening(true);
      recognizer.start({ lang: locale, interimResults: true, continuous: false });
    } catch {
      finish();
      handlers.current.onProblem("failed");
    }
  }, [locale, finish]);

  useEffect(() => cancel, [cancel]);

  return { available: Speech !== null, listening, toggle, cancel };
}
