import { createContext, type ReactNode, useContext, useLayoutEffect, useMemo, useRef } from "react";
import { type StyleProp, View, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { impact, tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

// Hold a row this long before it lifts, so a scroll or a tap never starts a drag.
const HOLD = 350;
const IDLE = 0;
const DRAGGING = 1;
const SETTLING = 2;

type Place = { section: string; index: number };

type Drag = {
  phase: SharedValue<number>;
  active: SharedValue<string | null>;
  section: SharedValue<string>;
  from: SharedValue<number>;
  to: SharedValue<number>;
  y: SharedValue<number>;
  heights: SharedValue<Record<string, number>>;
  where: SharedValue<Record<string, Place>>;
  order: SharedValue<Record<string, string[]>>;
  setHeight: (id: string, height: number) => void;
  onLift: () => void;
  onStep: () => void;
  onRelease: () => void;
  onDrop: (section: string, from: number, to: number) => void;
};

const Context = createContext<Drag | null>(null);

type Props = {
  sections: readonly { key: string; data: readonly { id: string }[] }[];
  /** A row was dropped at a new place inside its own section. */
  onMove: (section: string, from: number, to: number) => void;
  /** True from the lift until just after the drop, so the release never counts as a tap on the row. */
  dragging: { current: boolean };
  children: ReactNode;
};

/** Rows of a sectioned list that are reordered by holding one and dragging it within its section. */
export function SortableSections({ sections, onMove, dragging, children }: Props) {
  const phase = useSharedValue(IDLE);
  const active = useSharedValue<string | null>(null);
  const section = useSharedValue("");
  const from = useSharedValue(0);
  const to = useSharedValue(0);
  const y = useSharedValue(0);
  const heights = useSharedValue<Record<string, number>>({});
  const where = useSharedValue<Record<string, Place>>({});
  const order = useSharedValue<Record<string, string[]>>({});
  const measured = useRef<Record<string, number>>({});
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  const move = useRef(onMove);
  move.current = onMove;

  // The list changed (a drop landed, a task was added or ticked): rows are back in their own places.
  useLayoutEffect(() => {
    const places: Record<string, Place> = {};
    const ids: Record<string, string[]> = {};
    for (const group of sections) {
      ids[group.key] = group.data.map((item) => item.id);
      group.data.forEach((item, index) => {
        places[item.id] = { section: group.key, index };
      });
    }
    where.value = places;
    order.value = ids;
    phase.value = IDLE;
    active.value = null;
    y.value = 0;
  }, [sections, where, order, phase, active, y]);

  const drag = useMemo<Drag>(
    () => ({
      phase,
      active,
      section,
      from,
      to,
      y,
      heights,
      where,
      order,
      setHeight: (id, height) => {
        if (measured.current[id] === height) return;
        measured.current = { ...measured.current, [id]: height };
        heights.value = measured.current;
      },
      onLift: () => {
        if (release.current) clearTimeout(release.current);
        dragging.current = true;
        impact();
      },
      onStep: tick,
      onRelease: () => {
        if (release.current) clearTimeout(release.current);
        release.current = setTimeout(() => {
          dragging.current = false;
        }, 400);
      },
      onDrop: (key, start, end) => move.current(key, start, end),
    }),
    [phase, active, section, from, to, y, heights, where, order, dragging],
  );

  return <Context.Provider value={drag}>{children}</Context.Provider>;
}

type CellProps = {
  item?: unknown;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: ViewProps["onLayout"];
  onFocusCapture?: ViewProps["onFocusCapture"];
};

const taskId = (item: unknown): string | null => {
  if (typeof item !== "object" || item === null || "data" in item) return null;
  const id = (item as { id?: unknown }).id;
  return typeof id === "string" ? id : null;
};

/** The list's cell: a task row can be lifted, a section header stays put. Pass it as `CellRendererComponent`. */
export function SortableCell({ item, children, style, onLayout, onFocusCapture }: CellProps) {
  const drag = useContext(Context);
  const id = taskId(item);
  if (!drag || !id) {
    return (
      <View style={style} onLayout={onLayout} onFocusCapture={onFocusCapture}>
        {children}
      </View>
    );
  }
  return (
    <TaskCell id={id} drag={drag} style={style} onLayout={onLayout} onFocusCapture={onFocusCapture}>
      {children}
    </TaskCell>
  );
}

function TaskCell({ id, drag, children, style, onLayout, onFocusCapture }: CellProps & { id: string; drag: Drag }) {
  const c = useThemeColors();
  const card = c.card;
  const { phase, active, section, from, to, y, heights, where, order, onLift, onStep, onRelease, onDrop } = drag;

  const pan = usePanGesture({
    activateAfterLongPress: HOLD,
    onActivate: () => {
      const place = where.value[id];
      if (!place || phase.value !== IDLE) return;
      active.value = id;
      section.value = place.section;
      from.value = place.index;
      to.value = place.index;
      y.value = 0;
      phase.value = DRAGGING;
      scheduleOnRN(onLift);
    },
    onUpdate: (event) => {
      if (active.value !== id || phase.value !== DRAGGING) return;
      const ids = order.value[section.value] ?? [];
      const start = from.value;
      const tops: number[] = [];
      let total = 0;
      for (const rowId of ids) {
        tops.push(total);
        total += heights.value[rowId] ?? 0;
      }
      const own = heights.value[id] ?? 0;
      const top = tops[start] ?? 0;
      // The row stays inside its own section.
      const moved = Math.max(-top, Math.min(event.translationY, total - top - own));
      y.value = moved;
      let next = start;
      for (let index = start + 1; index < ids.length; index++) {
        if (top + own + moved > (tops[index] ?? 0) + (heights.value[ids[index] ?? ""] ?? 0) / 2) next = index;
      }
      for (let index = start - 1; index >= 0; index--) {
        if (top + moved < (tops[index] ?? 0) + (heights.value[ids[index] ?? ""] ?? 0) / 2) next = index;
      }
      if (next !== to.value) {
        to.value = next;
        scheduleOnRN(onStep);
      }
    },
    onDeactivate: () => {
      if (active.value !== id || phase.value !== DRAGGING) return;
      phase.value = SETTLING;
      scheduleOnRN(onRelease);
      const ids = order.value[section.value] ?? [];
      const start = from.value;
      const end = to.value;
      let rest = 0;
      for (let index = start + 1; index <= end; index++) rest += heights.value[ids[index] ?? ""] ?? 0;
      for (let index = end; index < start; index++) rest -= heights.value[ids[index] ?? ""] ?? 0;
      const key = section.value;
      y.value = withSpring(rest, { duration: 240, dampingRatio: 1 }, () => {
        if (start === end) {
          phase.value = IDLE;
          active.value = null;
          y.value = 0;
        } else {
          scheduleOnRN(onDrop, key, start, end);
        }
      });
    },
  });

  const lifted = useAnimatedStyle(() => {
    if (phase.value === IDLE) {
      return { transform: [{ translateY: 0 }, { scale: 1 }], zIndex: 0, backgroundColor: "transparent", shadowOpacity: 0, elevation: 0 };
    }
    if (active.value === id) {
      return { transform: [{ translateY: y.value }, { scale: 1.02 }], zIndex: 10, backgroundColor: card, shadowOpacity: 0.18, elevation: 6 };
    }
    const place = where.value[id];
    let shift = 0;
    if (place && place.section === section.value) {
      const gap = heights.value[active.value ?? ""] ?? 0;
      if (place.index > from.value && place.index <= to.value) shift = -gap;
      else if (place.index < from.value && place.index >= to.value) shift = gap;
    }
    return {
      transform: [{ translateY: withTiming(shift, { duration: 180 }) }, { scale: 1 }],
      zIndex: 0,
      backgroundColor: "transparent",
      shadowOpacity: 0,
      elevation: 0,
    };
  });

  return (
    <GestureDetector gesture={pan} touchAction="pan-y" userSelect="none" enableContextMenu={false}>
      <Animated.View
        collapsable={false}
        onFocusCapture={onFocusCapture}
        onLayout={(event) => {
          onLayout?.(event);
          drag.setHeight(id, event.nativeEvent.layout.height);
        }}
        style={[
          style,
          // Room around the row, so the lifted card does not hug its text.
          { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 12, shadowColor: c.foreground, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
          lifted,
        ]}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
