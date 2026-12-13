import { BlurTargetView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { type ComponentRef, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  scrollTo,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { AddBar, type AddBarHandle } from './components/AddBar';
import { EmptyToday } from './components/EmptyToday';
import { GlassCanvas } from './components/Glass';
import { Greeting } from './components/Greeting';
import { JumpPill, Menu, Toast, type MenuItem } from './components/Overlays';
import { Subtitle } from './components/Subtitle';
import { EmptyLine, SectionHeader, TodoRow, type RowApi, type RowHandlers } from './components/TodoRow';
import { greeting, periodOf, subtitle } from './logic/copy';
import { appToday, parseDate, toKey, type DateKey } from './logic/dates';
import { dropTarget, HEADER_ID, landingOffset, shiftsFor, type DropTarget, type FlatEl } from './logic/reorder';
import { counts, empty, mindItems, newItem, reducer, rollover, todayItems, type Item, type State } from './logic/store';
import { loadMode, loadState, saveMode, saveState } from './storage';
import { themeFor, type Mode } from './theme';
import { updateRow, useUpdater } from './updates/updater';

type ToastState = { key: number; msg: string; action?: string } | null;
type DragSession = { id: string; els: FlatEl[]; h: number; target: DropTarget | null };

const SPRING = { damping: 20, stiffness: 240, mass: 0.9 };

export default function Main({ initialState, now: fixedNow }: { initialState?: State; now?: Date } = {}) {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const system = useColorScheme();

  // ---------- state and persistence ----------
  const [state, dispatch] = useReducer(reducer, initialState ?? empty());
  const [ready, setReady] = useState(!!initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [modeOverride, setModeOverride] = useState<Mode | null>(null);
  const [now, setNow] = useState(() => fixedNow ?? new Date());

  useEffect(() => {
    if (initialState) return;
    let alive = true;
    (async () => {
      const [saved, mode] = await Promise.all([loadState(), loadMode()]);
      if (!alive) return;
      if (mode) setModeOverride(mode);
      dispatch({ type: 'replace', state: rollover(saved ?? empty()) });
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [initialState]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => saveState(state), 150);
    return () => clearTimeout(t);
  }, [state, ready]);

  // New day check: on launch (above), on return to foreground, and once a minute.
  useEffect(() => {
    if (fixedNow) return;
    const tick = () => {
      setNow(new Date());
      dispatch({ type: 'rollover' });
    };
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') tick();
    });
    const id = setInterval(tick, 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, [fixedNow]);

  const mode: Mode = modeOverride ?? (system === 'dark' ? 'dark' : 'light');
  const theme = themeFor(mode);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  // Only changes when the app day changes, so rows do not re-render every minute.
  const dayKey = toKey(appToday(state.offset, now));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => appToday(state.offset, now), [dayKey]);
  const T = todayItems(state);
  const M = mindItems(state);
  const c = counts(state);
  const hour = now.getHours();

  // ---------- toast and undo ----------
  const [toast, setToast] = useState<ToastState>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoRef = useRef<{ item: Item; index: number } | null>(null);
  const showToast = useCallback((msg: string, action?: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: Date.now(), msg, action });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);
  const onToastAction = useCallback(() => {
    const u = undoRef.current;
    if (u) dispatch({ type: 'restore', item: u.item, index: u.index });
    undoRef.current = null;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // ---------- scrolling ----------
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollOffset(scrollRef);
  const maxScroll = useSharedValue(0);
  const viewportH = useSharedValue(winH);
  const contentH = useSharedValue(0);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const listTop = useRef(0);
  const jumpThreshold = useSharedValue(-1);
  const [jumpOn, setJumpOn] = useState(false);
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });

  useAnimatedReaction(
    () => jumpThreshold.value > 0 && scrollY.value > jumpThreshold.value,
    (on, prev) => {
      if (on !== prev) scheduleOnRN(setJumpOn, on);
    },
  );

  const updateJump = useCallback(() => {
    const hy = layouts.current.get(HEADER_ID);
    if (!hy) return;
    jumpThreshold.value = listTop.current + hy.y - insets.top - 54;
  }, [insets.top, jumpThreshold]);

  const spacerStyle = useAnimatedStyle(() => ({ height: 150 + keyboard.height.value }));

  // ---------- rows, layout registry, editing ----------
  const layouts = useRef(new Map<string, { y: number; h: number }>());
  const rowApis = useRef(new Map<string, RowApi>());
  const headerShift = useSharedValue(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [animateLayout, setAnimateLayout] = useState(true);
  const drag = useRef<DragSession | null>(null);
  const dragAbsY = useSharedValue(0);
  const dragTrans = useSharedValue(0);
  const dragScroll = useSharedValue(0);
  const dragScrollStart = useSharedValue(0);
  const dragOn = useSharedValue(0);
  const lastSent = useSharedValue(0);
  const [dropToken, setDropToken] = useState(0);

  const scrollRowIntoView = useCallback(
    (id: string) => {
      const sub = Keyboard.addListener('keyboardDidShow', e => {
        sub.remove();
        const l = layouts.current.get(id);
        if (!l) return;
        const bottom = listTop.current + l.y + l.h;
        const visibleBottom = scrollY.value + winH - e.endCoordinates.height - 40;
        if (bottom > visibleBottom) {
          scrollRef.current?.scrollTo({ y: scrollY.value + (bottom - visibleBottom), animated: true });
        }
      });
      setTimeout(() => sub.remove(), 1500);
    },
    [scrollRef, scrollY, winH],
  );

  const flatEls = useCallback((): FlatEl[] | null => {
    const s = stateRef.current;
    const els: FlatEl[] = [];
    const push = (id: string, kind: FlatEl['kind'], today: boolean, done: boolean) => {
      const l = layouts.current.get(id);
      if (!l) return false;
      els.push({ id, kind, today, done, y: l.y, h: l.h });
      return true;
    };
    for (const i of todayItems(s)) if (!push(i.id, 'row', true, i.done)) return null;
    if (!push(HEADER_ID, 'header', false, false)) return null;
    for (const i of mindItems(s)) if (!push(i.id, 'row', false, i.done)) return null;
    return els;
  }, []);

  const applyShifts = useCallback(
    (shifts: Record<string, number>) => {
      const els = drag.current?.els ?? [];
      for (const e of els) {
        if (e.id === drag.current?.id) continue;
        const v = shifts[e.id] ?? 0;
        const sv = e.id === HEADER_ID ? headerShift : rowApis.current.get(e.id)?.shift;
        if (sv && sv.value !== v) sv.value = withSpring(v, SPRING);
      }
    },
    [headerShift],
  );

  const onDragMove = useCallback(
    (delta: number) => {
      const d = drag.current;
      if (!d) return;
      const me = d.els.find(e => e.id === d.id);
      if (!me) return;
      const t = dropTarget(d.els, d.id, me.y + me.h / 2 + delta);
      if (!d.target || t.slot !== d.target.slot) {
        if (d.target) Haptics.selectionAsync().catch(() => {});
        d.target = t;
        applyShifts(shiftsFor(d.els, d.id, t.slot, d.h));
      }
    },
    [applyShifts],
  );

  useAnimatedReaction(
    () => (dragOn.value ? dragTrans.value + dragScroll.value : null),
    cur => {
      if (cur === null) return;
      if (Math.abs(cur - lastSent.value) >= 2) {
        lastSent.value = cur;
        scheduleOnRN(onDragMove, cur);
      }
    },
  );

  // Auto-scroll while dragging near the top or bottom edge.
  const topEdge = insets.top + 90;
  const autoScroll = useFrameCallback(() => {
    if (!dragOn.value) return;
    const y = dragAbsY.value;
    const bottomEdge = viewportH.value - 120;
    let v = 0;
    if (y < topEdge) v = -Math.min(16, (topEdge - y) / 5 + 2);
    else if (y > bottomEdge) v = Math.min(16, (y - bottomEdge) / 5 + 2);
    if (v !== 0) {
      const target = Math.max(0, Math.min(maxScroll.value, scrollY.value + v));
      if (target !== scrollY.value) scrollTo(scrollRef, 0, target, false);
    }
    dragScroll.value = scrollY.value - dragScrollStart.value;
  }, false);

  const handlers = useMemo<RowHandlers>(
    () => ({
      onToggle: id => dispatch({ type: 'toggle', id }),
      onMoveToToday: id => dispatch({ type: 'moveToToday', id }),
      onDelete: id => {
        const s = stateRef.current;
        const index = s.items.findIndex(i => i.id === id);
        if (index < 0) return;
        undoRef.current = { item: s.items[index], index };
        dispatch({ type: 'delete', id });
        layouts.current.delete(id);
        showToast('Deleted', 'Undo');
      },
      onOpen: id => {
        const it = stateRef.current.items.find(i => i.id === id);
        if (it) addRef.current?.openEdit(it);
      },
      onLayoutRow: (id, y, h) => {
        layouts.current.set(id, { y, h });
      },
      register: (id, api) => {
        if (api) rowApis.current.set(id, api);
        else rowApis.current.delete(id);
      },
      onDragStart: id => {
        const els = flatEls();
        const me = els?.find(e => e.id === id);
        if (!els || !me) return;
        drag.current = { id, els, h: me.h, target: null };
        dragScrollStart.value = scrollY.value;
        dragScroll.value = 0;
        lastSent.value = 0;
        dragTrans.value = 0;
        dragOn.value = 1;
        autoScroll.setActive(true);
        setDraggingId(id);
        setScrollEnabled(false);
      },
      onDragEnd: id => {
        dragOn.value = 0;
        autoScroll.setActive(false);
        const d = drag.current;
        const api = rowApis.current.get(id);
        if (!d || d.id !== id || !api) {
          drag.current = null;
          setDraggingId(null);
          setScrollEnabled(true);
          return;
        }
        const me = d.els.find(e => e.id === id)!;
        const t = dropTarget(d.els, id, me.y + me.h / 2 + api.dragY.value + dragScroll.value);
        d.target = t;
        applyShifts(shiftsFor(d.els, id, t.slot, d.h));
        const land = landingOffset(d.els, id, t.slot);
        api.dragY.value = withTiming(land - dragScroll.value, { duration: 170 });
        setTimeout(() => {
          const f = d.els.findIndex(e => e.id === id);
          const moved = t.slot !== f && t.slot !== f + 1;
          setAnimateLayout(false);
          if (moved) dispatch({ type: 'reorder', id, toToday: t.toToday, beforeId: t.beforeId });
          setDropToken(n => n + 1);
        }, 180);
      },
    }),
    [flatEls, showToast, scrollRowIntoView, applyShifts, autoScroll, dragOn, dragScroll, dragScrollStart, dragTrans, lastSent, scrollY],
  );

  // After a drop is committed, clear every temporary offset in the same pass.
  useLayoutEffect(() => {
    if (!dropToken) return;
    drag.current = null;
    rowApis.current.forEach(api => {
      api.shift.value = 0;
      api.dragY.value = 0;
      api.active.value = 0;
    });
    headerShift.value = 0;
    dragScroll.value = 0;
    setDraggingId(null);
    setScrollEnabled(true);
    const t = setTimeout(() => setAnimateLayout(true), 120);
    return () => clearTimeout(t);
  }, [dropToken, headerShift, dragScroll]);

  // ---------- add ----------
  const addRef = useRef<AddBarHandle>(null);
  const onAdd = useCallback((text: string, due: DateKey | null, toToday: boolean) => {
    dispatch({ type: 'add', item: newItem(text, due, toToday) });
  }, []);
  const onSave = useCallback((id: string, text: string, due: DateKey | null, toToday: boolean) => {
    dispatch({ type: 'edit', id, text, due, today: toToday });
  }, []);

  // ---------- menu ----------
  const [menuOpen, setMenuOpen] = useState(false);
  // Tests pass a fixed state and clock: no background checks there.
  const update = useUpdater(!initialState);
  const updateView = updateRow(update.state);
  const menuItems: MenuItem[] = [
    {
      label: mode === 'dark' ? 'Light mode' : 'Dark mode',
      testID: 'menu-mode',
      onPress: () => {
        const m: Mode = mode === 'dark' ? 'light' : 'dark';
        setModeOverride(m);
        saveMode(m);
        setMenuOpen(false);
      },
    },
    {
      label: updateView.label,
      sub: updateView.sub,
      attention: updateView.attention,
      testID: 'menu-update',
      // Stays open so the row can show the check and the download.
      onPress: () => {
        update.act();
      },
    },
  ];

  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const interactiveFor = (id: string) => !editingId && (!draggingId || draggingId === id);

  const renderRow = (item: Item, inToday: boolean) => (
    <TodoRow
      key={item.id}
      item={item}
      inToday={inToday}
      theme={theme}
      today={today}
      handlers={handlers}
      dragAbsY={dragAbsY}
      dragTrans={dragTrans}
      dragScroll={dragScroll}
      interactive={interactiveFor(item.id)}
      dragging={draggingId === item.id}
      animateLayout={animateLayout}
    />
  );

  if (!ready) return <View style={[styles.fill, { backgroundColor: theme.bg }]} testID="loading" />;

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <BlurTargetView ref={blurTarget} style={[styles.fill, { backgroundColor: theme.bg }]}>
        <GlassCanvas color={theme.bg} />
        <Animated.ScrollView
          ref={scrollRef}
          scrollEnabled={scrollEnabled}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: insets.top + 14 }}
          onLayout={e => {
            viewportH.value = e.nativeEvent.layout.height;
            maxScroll.value = Math.max(0, contentH.value - e.nativeEvent.layout.height);
          }}
          onContentSizeChange={(_, h) => {
            contentH.value = h;
            maxScroll.value = Math.max(0, h - viewportH.value);
          }}
          testID="scroll"
        >
          <View style={styles.head}>
            {/* On the menu button's line, clear of it. */}
            <View style={styles.greeting}>
              <Greeting key={state.day} text={greeting(hour)} color={theme.ink} />
            </View>
            <Subtitle text={subtitle(hour, c.open, c.done)} color={theme.muted} />
          </View>
          <View
            style={styles.list}
            onLayout={(e: LayoutChangeEvent) => {
              listTop.current = e.nativeEvent.layout.y;
              updateJump();
            }}
          >
            {T.map(i => renderRow(i, true))}
            {T.length === 0 ? <EmptyToday kind={M.length ? 'pick' : 'clear'} period={periodOf(hour)} theme={theme} /> : null}
            <SectionHeader
              theme={theme}
              shift={headerShift}
              animateLayout={animateLayout}
              onLayout={e => {
                layouts.current.set(HEADER_ID, { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height });
                updateJump();
              }}
            />
            {M.map(i => renderRow(i, false))}
            {M.length === 0 ? (
              <EmptyLine text={T.length ? 'Nothing else. Clear head.' : 'Things for later land here.'} theme={theme} />
            ) : null}
          </View>
          <Animated.View style={spacerStyle} />
        </Animated.ScrollView>
      </BlurTargetView>

      <JumpPill
        theme={theme}
        blurTarget={blurTarget}
        on={jumpOn && !menuOpen}
        onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
      />
      <Toast theme={theme} blurTarget={blurTarget} toast={toast} onAction={onToastAction} />
      <AddBar ref={addRef} theme={theme} today={today} blurTarget={blurTarget} keyboardHeight={keyboard.height} onAdd={onAdd} onSave={onSave} />
      <Menu
        theme={theme}
        blurTarget={blurTarget}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        items={menuItems}
        badge={updateView.attention}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: 24 },
  greeting: { marginRight: 40, minHeight: 40, justifyContent: 'center' },
  list: { marginTop: 20 },
});
