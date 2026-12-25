import Constants from "expo-constants";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useT } from "@/lib/i18n";
import { tempo, useReduceMotion } from "@/lib/motion";
import { useTasks } from "@/lib/task-store";
import { useThemeColors } from "@/lib/theme";

/** Long enough for the entrance to land, so a fast load does not flash the splash by. */
const MIN_MS = 1400;
/** A load that never answers must not keep the person out of the app. */
const MAX_MS = 10000;

const TILE = 116;
// The icon file is a rounded tile on a pale square; this zoom crops to the tile itself.
const ART = TILE * 1.34;
const TILE_RADIUS = 26;

/**
 * The launch screen: the app's icon breathing over a soft glow while the task list loads.
 *
 * It covers the app from the first frame and lifts away once the list is ready; it shows once per launch.
 */
export function Splash() {
  const t = useT();
  const c = useThemeColors();
  const reduce = useReduceMotion();
  const { ready, failed } = useTasks();
  const [minPassed, setMinPassed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [gone, setGone] = useState(false);

  const enter = useSharedValue(0);
  const words = useSharedValue(0);
  const breathe = useSharedValue(0);
  const ringA = useSharedValue(0);
  const ringB = useSharedValue(0);
  const leave = useSharedValue(0);

  useEffect(() => {
    const min = setTimeout(() => setMinPassed(true), MIN_MS);
    const max = setTimeout(() => setTimedOut(true), MAX_MS);
    return () => {
      clearTimeout(min);
      clearTimeout(max);
    };
  }, []);

  useEffect(() => {
    if (reduce) {
      enter.value = withTiming(1, { duration: 200 });
      words.value = withTiming(1, { duration: 200 });
      return;
    }
    enter.value = withSpring(1, { duration: tempo.screen, dampingRatio: 0.7 });
    words.value = withDelay(140, withSpring(1, { duration: tempo.screen, dampingRatio: 1 }));
    breathe.value = withDelay(
      tempo.screen,
      withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
    const ripple = { duration: 2200, easing: Easing.out(Easing.quad) };
    ringA.value = withDelay(300, withRepeat(withTiming(1, ripple), -1));
    ringB.value = withDelay(1400, withRepeat(withTiming(1, ripple), -1));
  }, [reduce, enter, words, breathe, ringA, ringB]);

  const leaving = minPassed && (ready || failed || timedOut);
  useEffect(() => {
    if (!leaving) return;
    leave.value = withTiming(1, { duration: reduce ? 200 : 320, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(setGone, true);
    });
  }, [leaving, reduce, leave]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - leave.value }));
  const tileStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.value * 1.5),
    transform: [
      { translateY: (1 - enter.value) * 18 },
      { scale: (0.72 + enter.value * 0.28) * (1 + breathe.value * 0.035) * (1 + leave.value * 0.22) },
    ],
  }));
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: words.value * (1 - leave.value),
    transform: [{ translateY: (1 - words.value) * 14 - leave.value * 10 }],
  }));

  if (gone) return null;

  return (
    <Animated.View
      testID="splash"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t.loadingTasks}
      pointerEvents={leaving ? "none" : "auto"}
      style={[StyleSheet.absoluteFill, { zIndex: 100 }, overlayStyle]}
    >
      <LinearGradient
        colors={[c.background, c.glow, c.background]}
        locations={[0, 0.48, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View className="flex-1 items-center justify-center">
        <View style={{ width: TILE, height: TILE }} className="items-center justify-center">
          <Ring progress={ringA} color={c.primary} />
          <Ring progress={ringB} color={c.primary} />
          <Animated.View
            style={[
              {
                width: TILE,
                height: TILE,
                borderRadius: TILE_RADIUS,
                boxShadow: `0 18px 40px -12px ${c.primary}`,
              },
              tileStyle,
            ]}
          >
            <View
              style={{ width: TILE, height: TILE, borderRadius: TILE_RADIUS, borderCurve: "continuous" }}
              className="items-center justify-center overflow-hidden"
            >
              <Image
                source={require("../assets/icon.png")}
                style={{ width: ART, height: ART }}
                contentFit="cover"
                accessible={false}
              />
            </View>
          </Animated.View>
        </View>

        <Animated.View style={wordsStyle}>
         <View className="mt-[32px] items-center px-[20px]">
          <Text className="text-[30px] font-bold tracking-tight text-foreground">
            {Constants.expoConfig?.name ?? "Todo List"}
          </Text>
          <View className="mt-[14px] flex-row items-center gap-[8px]">
            {[0, 1, 2].map((i) => (
              <Dot key={i} index={i} color={c.primary} still={reduce} />
            ))}
          </View>
          <Text className="mt-[14px] text-center text-[15px] text-muted-foreground">{t.loadingTasks}</Text>
         </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/** A soft outline that spreads out from the icon and thins away. */
function Ring({ progress, color }: { progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: progress.value === 0 ? 0 : 0.4 * (1 - progress.value),
    transform: [{ scale: 1 + progress.value * 1.1 }],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: TILE,
          height: TILE,
          borderRadius: TILE_RADIUS,
          borderWidth: 2,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}

/** One of three dots that light up in turn while the list loads. */
function Dot({ index, color, still }: { index: number; color: string; still: boolean }) {
  const on = useSharedValue(0);
  useEffect(() => {
    if (still) {
      on.value = 0.6;
      return;
    }
    on.value = withDelay(
      index * 180,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 320 }),
          withTiming(0, { duration: 320 }),
          withTiming(0, { duration: 360 }),
        ),
        -1,
      ),
    );
  }, [index, still, on]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.25 + on.value * 0.75,
    transform: [{ scale: 0.75 + on.value * 0.45 }, { translateY: -on.value * 3 }],
  }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, style]} />;
}
