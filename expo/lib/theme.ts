import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// The day is the page: the web app's indigo night and violet, green for what is due today; things settle into place.
export const palette = {
  light: {
    background: "#f7f7fb",
    foreground: "#171a26",
    card: "#ffffff",
    cardForeground: "#171a26",
    primary: "#6d4fe0",
    primaryForeground: "#ffffff",
    secondary: "#ececf3",
    secondaryForeground: "#171a26",
    muted: "#ececf3",
    mutedForeground: "#5c6072",
    destructive: "#c81e3a",
    destructiveForeground: "#ffffff",
    border: "#e4e4ec",
    input: "#ececf3",
    success: "#197a42",
    glow: "#e4dcff",
    // The summary card is one picture in both appearances; only style props read these.
    winFrom: "#7b5cf0",
    winTo: "#3d2b96",
  },
  dark: {
    background: "#1a1f2c",
    foreground: "#f2f3f8",
    card: "#242b3d",
    cardForeground: "#f2f3f8",
    primary: "#a796f7",
    primaryForeground: "#151927",
    secondary: "#2c3447",
    secondaryForeground: "#f2f3f8",
    muted: "#2c3447",
    mutedForeground: "#a3a9bc",
    destructive: "#ff6b7a",
    destructiveForeground: "#151927",
    border: "#343c52",
    input: "#2c3447",
    success: "#5fd68a",
    glow: "#33296b",
    // The summary card is one picture in both appearances; only style props read these.
    winFrom: "#7b5cf0",
    winTo: "#3d2b96",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
