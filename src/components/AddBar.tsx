import * as Haptics from 'expo-haptics';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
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
  onAdd: (text: string, due: DateKey | null, toToday: boolean) => void;
  onSave: (id: string, text: string, due: DateKey | null, toToday: boolean) => void;
};

export type AddBarHandle = { openEdit: (item: Item) => void };

const FAB = 60;
const POP = { damping: 9, stiffness: 260, mass: 0.7 };

/**
 * The editor spans the window independently of the floating button animation.
 */
export const AddBar = forwardRef<AddBarHandle, Props>(function AddBar({ theme, today, blurTarget, onAdd, onSave }, ref) {
  const insets = useSafeAreaInsets();
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [toToday, setToToday] = useState(true);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const [ignore, setIgnore] = useState<string | null>(null);
  const [stripOn, setStripOn] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const press = useSharedValue(1);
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
    sendP.value = withSpring(hasText ? 1 : 0, POP);
  }, [hasText, sendP]);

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
  }, [open, editId]);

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
      },
    }),
    [],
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
  }, [open, editId]);

  useEffect(() => {
    if (!open) return;
    setKeyboardUp(Keyboard.isVisible());
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardUp(false));
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeBar();
      return true;
    });
    return () => {
      show.remove();
      hide.remove();
      sub.remove();
    };
  }, [open, closeBar]);

  const submit = useCallback(() => {
    const v = value;
    if (!v.trim()) return;
    const text = (!picked && parsed ? parsed.clean || v : v).replace(/[ \t]+/g, ' ').trim();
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
  }, [value, picked, parsed, due, toToday, onAdd, onSave, editId, closeBar]);

  const bottom = insets.bottom;
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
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
      {!open ? (
        <Animated.View key="fab" style={[styles.button, { bottom: bottom + 20, boxShadow: glassShadow(theme) }, buttonStyle]}>
          <GlassFill theme={theme} radius={FAB / 2} blurTarget={blurTarget} />
          <PlusIcon color={theme.ink} />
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
        </Animated.View>
      ) : (
        <KeyboardAvoidingView
          behavior="padding"
          pointerEvents="box-none"
          style={styles.editorHost}
        >
          <Animated.View entering={FadeIn.duration(150)} style={[styles.form, { boxShadow: glassShadow(theme), marginBottom: 5 + (keyboardUp ? 0 : bottom) }]}>
            <GlassFill theme={theme} radius={24} blurTarget={blurTarget} rim={false} />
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
                autoFocus
                multiline
                scrollEnabled
                submitBehavior="newline"
                underlineColorAndroid="transparent"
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
        </KeyboardAvoidingView>
      )}
    </>
  );
});

const styles = StyleSheet.create({
  button: {
    position: 'absolute', right: 20, width: FAB, height: FAB, borderRadius: FAB / 2,
    alignItems: 'center', justifyContent: 'center',
  },
  editorHost: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  form: {
    marginHorizontal: 5, borderRadius: 24,
    paddingVertical: 12, paddingLeft: 20, paddingRight: 12,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1, fontSize: 18, lineHeight: 24, paddingHorizontal: 0, paddingVertical: 8,
    minHeight: 40, maxHeight: 5 * 24 + 16, textAlignVertical: 'top',
  },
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
