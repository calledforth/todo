import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
} from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { fmtDue } from '../logic/dates';
import type { Item } from '../logic/store';
import type { Theme } from '../theme';
import { Check } from './Check';
import { TrashIcon, UpIcon } from './Icons';

export type RowApi = {
  shift: SharedValue<number>;
  dragY: SharedValue<number>;
  /** 1 while this row follows the finger (until the drop is committed). */
  active: SharedValue<number>;
};

export type RowHandlers = {
  onToggle: (id: string) => void;
  onMoveToToday: (id: string) => void;
  onDelete: (id: string) => void;
  /** Tap on a row's text: open it in the add sheet. */
  onOpen: (id: string) => void;
  onLayoutRow: (id: string, y: number, h: number) => void;
  register: (id: string, api: RowApi | null) => void;
  onDragStart: (id: string) => void;
  onDragEnd: (id: string) => void;
};

type Props = {
  item: Item;
  /** Which section the row is shown in. */
  inToday: boolean;
  theme: Theme;
  today: Date;
  handlers: RowHandlers;
  /** Live finger position, for auto-scroll while dragging. */
  dragAbsY: SharedValue<number>;
  /** Live vertical translation of the dragged row, read by the parent. */
  dragTrans: SharedValue<number>;
  /** Scroll offset change since the drag started. */
  dragScroll: SharedValue<number>;
  /** False while another row is being dragged or edited. */
  interactive: boolean;
  /** True from lift until the drop has been committed. */
  dragging: boolean;
  animateLayout: boolean;
};

type Line = { x: number; y: number; width: number; height: number };

const SPRING = { damping: 18, stiffness: 220, mass: 0.9 };
const STRIKE = 2;
const layoutAnim = LinearTransition.springify().damping(19).stiffness(170).mass(0.9);

function TodoRowImpl({ item, inToday, theme, today, handlers, dragAbsY, dragTrans, dragScroll, interactive, dragging, animateLayout }: Props) {
  const { width } = useWindowDimensions();
  const [checked, setChecked] = useState(item.done);
  const [celebrating, setCelebrating] = useState(false);
  const editing = false;
  const pending = useRef(false);

  const tx = useSharedValue(0);
  const collapse = useSharedValue(1);
  const collapsing = useSharedValue(0);
  const height = useSharedValue(0);
  const shift = useSharedValue(0);
  const dragY = useSharedValue(0);
  const lift = useSharedValue(0);
  const active = useSharedValue(0);
  const doneP = useSharedValue(item.done ? 1 : 0);
  const crossed = useSharedValue(0);
  // Where the strike line goes: one bar per line of text. Native sends the
  // lines (onTextLayout); web only sends the box, which is one line here.
  const [lines, setLines] = useState<Line[] | null>(null);
  const [box, setBox] = useState<Line | null>(null);
  const onTextLayout = useCallback((e: TextLayoutEvent) => {
    setLines(e.nativeEvent.lines.map(l => ({ x: l.x, y: l.y, width: l.width, height: l.height })));
  }, []);
  const onTextBox = useCallback((e: LayoutChangeEvent) => {
    const { width: w, height: hh } = e.nativeEvent.layout;
    setBox({ x: 0, y: 0, width: w, height: hh });
  }, []);

  // Keep the visual state in step with the store (undo, rollover, reorder).
  useEffect(() => {
    if (!pending.current) {
      setChecked(item.done);
      doneP.value = withTiming(item.done ? 1 : 0, { duration: 250 });
    }
  }, [item.done, doneP]);

  useEffect(() => {
    handlers.register(item.id, { shift, dragY, active });
    return () => handlers.register(item.id, null);
  }, [handlers, item.id, shift, dragY, active]);

  const removeSelf = useCallback(() => handlers.onDelete(item.id), [handlers, item.id]);

  const toggle = useCallback(() => {
    if (pending.current || editing) return;
    pending.current = true;
    const next = !item.done;
    setChecked(next);
    doneP.value = withTiming(next ? 1 : 0, { duration: next ? 420 : 200, easing: Easing.out(Easing.quad) });
    if (next) {
      setCelebrating(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setTimeout(
      () => {
        setCelebrating(false);
        pending.current = false;
        handlers.onToggle(item.id);
      },
      next ? 520 : 140,
    );
  }, [editing, item.done, item.id, handlers, doneP]);

  const startEdit = useCallback(() => {
    if (item.done || checked) return;
    handlers.onOpen(item.id);
  }, [item.done, item.id, checked, handlers]);

  const hapticTick = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const onLift = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    handlers.onDragStart(item.id);
  }, [handlers, item.id]);

  const onDrop = useCallback(() => {
    handlers.onDragEnd(item.id);
  }, [handlers, item.id]);

  const threshold = Math.min(130, width * 0.33);

  const swipe = usePanGesture({
    enabled: interactive && !editing,
    activeOffsetX: [-14, 10000],
    failOffsetY: [-12, 12],
    onUpdate: e => {
      'worklet';
      const x = e.translationX;
      tx.value = x < 0 ? x : x * 0.12;
      const over = x < -threshold ? 1 : 0;
      if (over !== crossed.value) {
        crossed.value = over;
        scheduleOnRN(hapticTick);
      }
    },
    onDeactivate: e => {
      'worklet';
      crossed.value = 0;
      const fling = e.velocityX < -1100 && tx.value < -50;
      if (tx.value < -threshold || fling) {
        tx.value = withTiming(-width, { duration: 180 }, () => {
          collapsing.value = 1;
          collapse.value = withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }, f => {
            if (f) scheduleOnRN(removeSelf);
          });
        });
      } else {
        tx.value = withSpring(0, SPRING);
      }
    },
  });

  const drag = usePanGesture({
    enabled: interactive && !editing && !item.done && !checked,
    activateAfterLongPress: 380,
    onActivate: e => {
      'worklet';
      lift.value = withSpring(1, SPRING);
      dragY.value = 0;
      dragTrans.value = 0;
      dragAbsY.value = e.absoluteY;
      active.value = 1;
      scheduleOnRN(onLift);
    },
    onUpdate: e => {
      'worklet';
      dragY.value = e.translationY;
      dragTrans.value = e.translationY;
      dragAbsY.value = e.absoluteY;
    },
    onDeactivate: () => {
      'worklet';
      lift.value = withSpring(0, SPRING);
      scheduleOnRN(onDrop);
    },
  });

  const gesture = useCompetingGestures(drag, swipe);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { y, height: h } = e.nativeEvent.layout;
      height.value = h;
      handlers.onLayoutRow(item.id, y, h);
    },
    [handlers, item.id, height],
  );

  const wrapStyle = useAnimatedStyle(() =>
    collapsing.value
      ? { height: height.value * collapse.value, opacity: collapse.value, overflow: 'hidden' }
      : {},
  );

  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: shift.value + (active.value ? dragY.value + dragScroll.value : 0) },
      { scale: 1 + lift.value * 0.03 },
    ],
  }));

  const bgStyle = useAnimatedStyle(() => ({
    opacity: interpolate(-tx.value, [0, 24, 80], [0, 0.6, 1], 'clamp'),
  }));

  const trashStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(-tx.value > threshold ? 1.15 : 0.9, SPRING) }],
  }));

  const baseColor = inToday ? theme.ink : theme.inkSoft;
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(doneP.value, [0, 1], [baseColor, theme.muted]),
  }));
  const metaStyle = useAnimatedStyle(() => ({ opacity: 1 - doneP.value }));
  // The strike draws across from the left as the item is completed.
  const strikeStyle = useAnimatedStyle(() => ({
    opacity: doneP.value > 0.01 ? 1 : 0,
    transform: [{ scaleX: doneP.value }],
  }));
  const strikes = lines && lines.length ? lines : box ? [box] : [];

  const due = item.due ? fmtDue(item.due, today) : '';

  return (
    <Animated.View
      layout={animateLayout ? layoutAnim : undefined}
      entering={FadeIn.duration(320)}
      onLayout={onLayout}
      style={dragging ? styles.raised : undefined}
      testID={`row-${item.id}`}
    >
      <GestureDetector gesture={gesture}>
        <Animated.View style={wrapStyle}>
          <Animated.View style={[styles.redBg, { backgroundColor: theme.red }, bgStyle]}>
            <Animated.View style={[styles.trash, trashStyle]}>
              <TrashIcon color="#FFFFFF" size={20} />
              <Text style={styles.trashText}>Delete</Text>
            </Animated.View>
          </Animated.View>
          <Animated.View
            style={[
              styles.row,
              { backgroundColor: theme.bg },
              dragging && [styles.liftedRow, { boxShadow: theme.mode === 'dark' ? '0px 16px 36px -10px rgba(0,0,0,0.7)' : '0px 16px 36px -12px rgba(0,0,0,0.22)' }],
              contentStyle,
            ]}
          >
            <Check
              checked={checked}
              celebrating={celebrating}
              theme={theme}
              onPress={toggle}
              label={checked ? `Reopen ${item.text}` : `Complete ${item.text}`}
            />
            <Pressable onPress={startEdit} style={styles.textHit} accessible={false}>
              <View style={styles.textWrap}>
                <Animated.Text
                  onPress={startEdit}
                  suppressHighlighting
                  onTextLayout={onTextLayout}
                  onLayout={onTextBox}
                  style={[styles.text, textStyle]}
                  testID="row-text"
                >
                  {item.text}
                </Animated.Text>
                {strikes.map((l, i) => (
                  <Animated.View
                    key={i}
                    pointerEvents="none"
                    style={[
                      styles.strike,
                      { left: l.x, top: l.y + l.height * 0.54 - STRIKE / 2, width: l.width, backgroundColor: theme.muted },
                      strikeStyle,
                    ]}
                    testID="row-strike"
                  />
                ))}
              </View>
            </Pressable>
            {due ? (
              <Animated.View style={metaStyle} pointerEvents={checked ? 'none' : 'auto'}>
                <Text style={[styles.due, { color: theme.muted }]}>{due}</Text>
              </Animated.View>
            ) : null}
            {!inToday ? (
              <Animated.View style={metaStyle} pointerEvents={checked ? 'none' : 'auto'}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    handlers.onMoveToToday(item.id);
                  }}
                  hitSlop={8}
                  style={({ pressed }) => [styles.up, pressed && { transform: [{ scale: 0.82 }, { translateY: -2 }] }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${item.text} to Today`}
                  testID="move-today"
                >
                  {({ pressed }) => <UpIcon color={pressed ? theme.ink : theme.muted} />}
                </Pressable>
              </Animated.View>
            ) : null}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export const TodoRow = memo(TodoRowImpl);

const styles = StyleSheet.create({
  raised: { zIndex: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  liftedRow: {
    borderRadius: 16,
    marginHorizontal: 12,
    paddingHorizontal: 12,
  },
  redBg: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 2,
    bottom: 2,
    borderRadius: 14,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 18,
  },
  trash: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trashText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  textHit: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  textWrap: { alignSelf: 'flex-start' },
  text: { fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  strike: { position: 'absolute', height: STRIKE, borderRadius: STRIKE / 2, transformOrigin: 'left' },
  due: { fontSize: 14, marginLeft: 4 },
  up: { width: 32, height: 32, marginVertical: -4, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
});

export const ROW_HEADER_SPACING = 44;

export function SectionHeader({
  theme,
  onLayout,
  shift,
  animateLayout,
}: {
  theme: Theme;
  onLayout: (e: LayoutChangeEvent) => void;
  shift: SharedValue<number>;
  animateLayout: boolean;
}) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  return (
    <Animated.View
      layout={animateLayout ? layoutAnim : undefined}
      onLayout={onLayout}
      style={[headerStyles.wrap, style]}
      testID="mind-header"
    >
      <Text style={[headerStyles.text, { color: theme.muted }]} accessibilityRole="header">
        On your mind
      </Text>
    </Animated.View>
  );
}

const headerStyles = StyleSheet.create({
  wrap: { paddingTop: ROW_HEADER_SPACING, paddingBottom: 6, paddingHorizontal: 24 },
  text: { fontSize: 15, fontWeight: '500', letterSpacing: -0.1 },
});

export function EmptyLine({ text, theme }: { text: string; theme: Theme }) {
  return (
    <View style={{ paddingHorizontal: 24, paddingVertical: 11 }}>
      <Text style={{ fontSize: 17, lineHeight: 23, color: theme.faint }}>{text}</Text>
    </View>
  );
}
