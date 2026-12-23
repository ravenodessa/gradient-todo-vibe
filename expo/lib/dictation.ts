import type { Language } from "./i18n";

/** The language the recognizer listens for, following the app's language. */
export const speechLocale = (language: Language) => (language === "ru" ? "ru-RU" : "en-US");

// Recognized speech often arrives lowercase: the first letter is uppercased, the rest kept as spoken.
export function capitalizeFirst(text: string) {
  const first = Array.from(text)[0] ?? "";
  return first.toLocaleUpperCase() + text.slice(first.length);
}

/** The field's text while dictating: what was typed before, then what has been heard so far, cut to the title limit. */
export function dictated(typed: string, spoken: string, max: number) {
  const before = typed.trim();
  const heard = spoken.trim();
  if (!heard) return typed;
  return (before ? `${before} ${heard}` : capitalizeFirst(heard)).slice(0, max);
}
