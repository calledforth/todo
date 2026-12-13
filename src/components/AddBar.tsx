import * as Haptics from 'expo-haptics';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtDue, nextDays, parseDate, type DateKey } from '../logic/dates';
import type { Item } from '../logic/store';
import type { Theme } from '../theme';
import { GlassFill, glassShadow, type BlurTargetRef } from './Glass';
import { CalIcon, CheckIcon, PlusIcon, SunIcon, UpIcon, XIcon } from './Icons';

type Props = {
  theme: Theme;
  today: Date;
  blurTarget?: BlurTargetRef;
  keyboardHeight: SharedValue<number>;
  onAdd: (text: string, due: DateKey | null, toToday: boolean) => void;
  onSave: (id: string, text: string, due: DateKey | null, toToday: boolean) => void;
};

export type AddBarHandle = { openEdit: (item: Item) => void };

const FAB = 60;
const OPEN = 64; // height of the open bar's first line
const SIDE = 6; // gap between the open bar and the screen edge
const ROW = 42; // extra height for the tools row and for the date strip
const MORPH = { damping: 17, stiffness: 190, mass: 0.9 };
const POP = { damping: 9, stiffness: 260, mass: 0.7 };

/**
 * Floating add button that morphs into a glass input bar above the keyboard.
 */
export const AddBar = forwardRef<AddBarHandle, Props>(function AddBar({ theme, today, blurTarget, keyboardHeight, onAdd, onSave }, ref) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const openW = Math.min(W - 2 * SIDE, 640);
  const glassH = OPEN + 2 * ROW + 24;

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [toToday, setToToday] = useState(true);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const [ignore, setIgnore] = useState<string | null>(null);
  const [stripOn, setStripOn] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const openP = useSharedValue(0);
  const h = useSharedValue(FAB);
  const press = useSharedValue(1);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const sendP = useSharedValue(0);

  const parsed = useMemo(
    () => (!picked && value && value !== ignore ? parseDate(value, today) : null),
    [picked, value, ignore, today],
  );
  const due = picked ?? parsed?.due ?? null;
  const hasText = value.trim().length > 0;
  const toolsOn = hasText || !!due;
  const days = useMemo(() => nextDays(today, 14), [today]);

  useEffect(() => {
    h.value = withSpring(open ? OPEN + (toolsOn ? ROW : 0) + (stripOn ? ROW : 0) : FAB, MORPH);
  }, [open, toolsOn, stripOn, h]);

  useEffect(() => {
    sendP.value = withSpring(hasText ? 1 : 0, POP);
  }, [hasText, sendP]);

  const pop = useCallback(() => {
    sx.value = withSequence(
      withTiming(0.9, { duration: 70 }),
      withTiming(1.08, { duration: 140 }),
      withTiming(0.97, { duration: 130 }),
      withSpring(1, POP),
    );
    sy.value = withSequence(
      withTiming(0.9, { duration: 70 }),
      withTiming(0.94, { duration: 140 }),
      withTiming(1.03, { duration: 130 }),
      withSpring(1, POP),
    );
  }, [sx, sy]);

  const openBar = useCallback(() => {
    if (open) return;
    if (editId) {
      // Coming back from an edit: start a fresh to-do.
      setEditId(null);
      setValue('');
      setPicked(null);
      setIgnore(null);
    }
    setToToday(true);
    setStripOn(false);
    setOpen(true);
    openP.value = withSpring(1, MORPH);
    setTimeout(() => input.current?.focus(), 60);
  }, [open, openP, editId]);

  useImperativeHandle(
    ref,
    () => ({
      openEdit: (item: Item) => {
        setEditId(item.id);
        setValue(item.text);
        setPicked(item.due);
        setIgnore(null);
        setToToday(item.today);
        setStripOn(false);
        setOpen(true);
        openP.value = withSpring(1, MORPH);
        setTimeout(() => input.current?.focus(), 60);
      },
    }),
    [openP],
  );

  const closeBar = useCallback(() => {
    if (!open) return;
    setOpen(false);
    if (editId) {
      setEditId(null);
      setValue('');
      setPicked(null);
      setIgnore(null);
    }
    setStripOn(false);
    input.current?.blur();
    Keyboard.dismiss();
    openP.value = withSpring(0, MORPH);
    pop();
  }, [open, openP, pop, editId]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeBar();
      return true;
    });
    return () => sub.remove();
  }, [open, closeBar]);

  const submit = useCallback(() => {
    const v = value;
    if (!v.trim()) return;
    const text = (!picked && parsed ? parsed.clean || v : v).replace(/\s+/g, ' ').trim();
    if (editId) {
      onSave(editId, text, due, toToday);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      closeBar();
      return;
    }
    onAdd(text, due, toToday);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setValue('');
    setPicked(null);
    setIgnore(null);
    setStripOn(false);
    sx.value = withSequence(withTiming(1.025, { duration: 110 }), withSpring(1, POP));
    sy.value = withSequence(withTiming(0.97, { duration: 110 }), withSpring(1, POP));
  }, [value, picked, parsed, due, toToday, onAdd, onSave, editId, closeBar, sx, sy]);

  const closedRight = 20;
  const closedBottom = insets.bottom + 20;
  const openBottomBase = insets.bottom;

  const barStyle = useAnimatedStyle(() => {
    const p = openP.value;
    const openBottom = Math.max(keyboardHeight.value, openBottomBase) + 8;
    return {
      right: closedRight + (SIDE - closedRight) * p,
      bottom: closedBottom + (openBottom - closedBottom) * p,
      width: Math.max(FAB, Math.min(openW, FAB + (openW - FAB) * p)),
      height: h.value,
      borderRadius: 30 + (28 - 30) * Math.min(1, p),
      transform: [{ scale: press.value }, { scaleX: sx.value }, { scaleY: sy.value }],
    };
  });
  const radiusStyle = useAnimatedStyle(() => ({ borderRadius: 30 + (28 - 30) * Math.min(1, openP.value) }));
  const plusStyle = useAnimatedStyle(() => ({
    opacity: interpolate(openP.value, [0, 0.5], [1, 0], 'clamp'),
    transform: [{ rotate: `${openP.value * 135}deg` }, { scale: 1 - 0.4 * Math.min(1, openP.value) }],
  }));
  const formStyle = useAnimatedStyle(() => ({
    opacity: interpolate(openP.value, [0.35, 1], [0, 1], 'clamp'),
    height: h.value,
  }));
  // The send button is always there; it fills in once there is text.
  const sendFill = useAnimatedStyle(() => ({
    opacity: sendP.value,
    transform: [{ scale: 0.6 + 0.4 * sendP.value }],
  }));

  return (
    <>
      {open ? (
        <Animated.View
          entering={FadeIn.duration(250)}
          exiting={FadeOut.duration(250)}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.mode === 'dark' ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.08)' }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={closeBar} accessibilityLabel="Close" testID="scrim" />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.bar, { boxShadow: glassShadow(theme) }, barStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.clip, radiusStyle]}>
          <View style={[styles.glass, { width: openW, height: glassH }]}>
            <GlassFill theme={theme} radius={0} blurTarget={blurTarget} intensity={45} rim={false} />
          </View>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, radiusStyle, { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.rim }]}
        />

        <Animated.View pointerEvents="none" style={[styles.plus, plusStyle]}>
          <PlusIcon color={theme.ink} />
        </Animated.View>

        {!open ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPressIn={() => {
              press.value = withSpring(0.88, { damping: 15, stiffness: 400 });
            }}
            onPressOut={() => {
              press.value = withSpring(1, POP);
            }}
            onPress={openBar}
            accessibilityRole="button"
            accessibilityLabel="Add a to-do"
            testID="fab"
          />
        ) : null}

        <Animated.View
          pointerEvents={open ? 'box-none' : 'none'}
          style={[StyleSheet.absoluteFill, styles.clip, radiusStyle]}
        >
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.form, { width: openW }, formStyle]}
        >
          <View style={styles.line}>
            <TextInput
              ref={input}
              value={value}
              onChangeText={setValue}
              placeholder={editId ? 'Edit to-do' : 'Add a to-do'}
              placeholderTextColor={theme.muted}
              style={[styles.input, { color: theme.ink }]}
              selectionColor={theme.ink}
              cursorColor={theme.ink}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={submit}
              autoCorrect
              testID="add-input"
            />
            <Pressable
              onPress={() => setStripOn(s => !s)}
              style={({ pressed }) => [
                styles.pill,
                styles.calBtn,
                { backgroundColor: stripOn ? theme.ink : theme.hair },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Pick a date"
              testID="cal-button"
            >
              <CalIcon color={stripOn ? theme.bg : theme.muted} />
            </Pressable>
            <Pressable
              onPress={submit}
              disabled={!hasText}
              style={({ pressed }) => [styles.send, { backgroundColor: theme.hair }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={editId ? 'Save' : 'Add'}
              accessibilityState={{ disabled: !hasText }}
              testID="send"
            >
              {editId ? <CheckIcon color={theme.muted} /> : <UpIcon color={theme.muted} width={2.2} />}
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sendFill, { backgroundColor: theme.ink }, sendFill]}>
                {editId ? <CheckIcon color={theme.bg} /> : <UpIcon color={theme.bg} width={2.2} />}
              </Animated.View>
            </Pressable>
          </View>

          {toolsOn ? (
            <Animated.View entering={FadeIn.duration(220)} style={styles.tools}>
              <Pressable
                onPress={() => setToToday(t => !t)}
                style={({ pressed }) => [
                  styles.pill,
                  { backgroundColor: toToday ? theme.ink : theme.hair },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="switch"
                accessibilityState={{ checked: toToday }}
                accessibilityLabel="Add to Today"
                testID="today-toggle"
              >
                <SunIcon color={toToday ? theme.bg : theme.muted} />
                <Text style={[styles.pillText, { color: toToday ? theme.bg : theme.muted }]}>Today</Text>
              </Pressable>
              {due ? (
                <Animated.View key={due} entering={FadeIn.springify().damping(14)}>
                  <Pressable
                    onPress={() => {
                      if (picked) setPicked(null);
                      else setIgnore(value);
                    }}
                    style={({ pressed }) => [styles.pill, { backgroundColor: theme.ink }, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Due ${fmtDue(due, today, true)}. Remove date`}
                    testID="due-chip"
                  >
                    <CalIcon color={theme.bg} size={15} />
                    <Text style={[styles.pillText, { color: theme.bg }]}>{fmtDue(due, today, true)}</Text>
                    <XIcon color={theme.bg} size={13} />
                  </Pressable>
                </Animated.View>
              ) : null}
            </Animated.View>
          ) : null}

          {stripOn ? (
            <Animated.View entering={FadeIn.duration(220)} style={styles.stripWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={styles.strip}
                testID="date-strip"
              >
                {days.map(k => {
                  const on = due === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => {
                        setPicked(k);
                        setStripOn(false);
                        Haptics.selectionAsync().catch(() => {});
                      }}
                      style={({ pressed }) => [
                        styles.pill,
                        { backgroundColor: on ? theme.ink : theme.hair },
                        pressed && styles.pressed,
                      ]}
                      testID={`day-${k}`}
                    >
                      <Text style={[styles.pillText, { color: on ? theme.bg : theme.ink }]}>{fmtDue(k, today)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Animated.View>
          ) : null}
        </Animated.View>
        </Animated.View>
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  bar: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  plus: { position: 'absolute', right: 0, bottom: 0, width: FAB, height: FAB, alignItems: 'center', justifyContent: 'center' },
  glass: { position: 'absolute', right: 0, bottom: 0 },
  form: { position: 'absolute', right: 0, top: 0, paddingTop: 12, paddingLeft: 20, paddingRight: 12, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40 },
  input: { flex: 1, fontSize: 18, padding: 0, margin: 0, height: 40 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, height: 32 },
  stripWrap: { marginTop: 10, height: 32, marginLeft: -20, marginRight: -12 },
  strip: { gap: 6, paddingLeft: 20, paddingRight: 12 },
  pill: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calBtn: { width: 40, height: 40, borderRadius: 20, paddingHorizontal: 0, justifyContent: 'center' },
  pillText: { fontSize: 14 },
  pressed: { transform: [{ scale: 0.92 }] },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sendFill: { borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
