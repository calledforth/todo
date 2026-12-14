import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GREEN, type Theme } from '../theme';
import { Glass, type BlurTargetRef } from './Glass';
import { MoreIcon } from './Icons';

const SPRING = { damping: 15, stiffness: 220, mass: 0.8 };
/** The update dot: the same green as a completed check. */
const ACCENT = GREEN;

/**
 * True while `visible`, and for `ms` after it turns false so exit animations
 * can finish. Hidden glass is unmounted so its blur does not keep running.
 */
function useMounted(visible: boolean, ms = 320) {
  const [mounted, setMounted] = useState(visible);
  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [visible, ms]);
  return visible || mounted;
}

type Target = BlurTargetRef;

export type MenuItem = {
  label: string;
  /** A second, muted line. */
  sub?: string;
  /** Draws the label in the accent colour and puts a dot on the button. */
  attention?: boolean;
  onPress: () => void;
  testID?: string;
};

/** Small glass "..." button with a menu. */
export function Menu({
  theme,
  blurTarget,
  open,
  onOpenChange,
  items,
  badge = false,
}: {
  theme: Theme;
  blurTarget?: Target;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  items: MenuItem[];
  /** A dot on the button: something in the menu wants attention (an update). */
  badge?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const p = useSharedValue(0);
  const press = useSharedValue(1);
  useEffect(() => {
    p.value = open ? withSpring(1, SPRING) : withTiming(0, { duration: 160 });
  }, [open, p]);
  const menuStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 2),
    transform: [{ scale: 0.4 + 0.6 * p.value }],
  }));
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const menuMounted = useMounted(open, 250);

  return (
    <>
      {open ? <Pressable style={StyleSheet.absoluteFill} onPress={() => onOpenChange(false)} testID="menu-scrim" /> : null}
      <View style={[styles.top, { top: insets.top + 28 }]} pointerEvents="box-none">
        <Animated.View style={btnStyle}>
          <Glass theme={theme} radius={20} blurTarget={blurTarget} style={styles.more}>
            <Pressable
              style={styles.moreHit}
              onPressIn={() => (press.value = withSpring(0.88, SPRING))}
              onPressOut={() => (press.value = withSpring(1, { damping: 9, stiffness: 260 }))}
              onPress={() => onOpenChange(!open)}
              accessibilityRole="button"
              accessibilityLabel="Menu"
              testID="menu-button"
            >
              <MoreIcon color={theme.ink} />
            </Pressable>
          </Glass>
          {badge ? <View pointerEvents="none" style={[styles.badge, { borderColor: theme.bg }]} testID="menu-badge" /> : null}
        </Animated.View>
        {menuMounted ? (
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.menuWrap, menuStyle]}
        >
          <Glass theme={theme} radius={24} blurTarget={blurTarget} style={styles.menu}>
            {items.map((it, i) => (
              <Pressable
                key={it.testID ?? i}
                onPress={it.onPress}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: theme.hair }]}
                accessibilityRole="menuitem"
                accessibilityLabel={it.sub ? `${it.label}. ${it.sub}` : it.label}
                testID={it.testID}
              >
                <View style={styles.itemLine}>
                  {it.attention ? <View style={styles.dot} /> : null}
                  <Text style={[styles.itemText, { color: theme.ink }]}>{it.label}</Text>
                </View>
                {it.sub ? <Text style={[styles.itemSub, { color: theme.muted }]}>{it.sub}</Text> : null}
              </Pressable>
            ))}
          </Glass>
        </Animated.View>
        ) : null}
      </View>
    </>
  );
}

/** Glass toast near the bottom, e.g. "Deleted  Undo". */
export function Toast({
  theme,
  blurTarget,
  toast,
  onAction,
}: {
  theme: Theme;
  blurTarget?: Target;
  toast: { key: number; msg: string; action?: string } | null;
  onAction: () => void;
}) {
  const insets = useSafeAreaInsets();
  const p = useSharedValue(0);
  // Keep showing the last message while the toast fades out.
  const last = useRef(toast);
  if (toast) last.current = toast;
  const shown = last.current;
  const mounted = useMounted(!!toast, 300);
  useEffect(() => {
    p.value = toast ? withSpring(1, SPRING) : withTiming(0, { duration: 200 });
  }, [toast, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 20 }, { scale: 0.9 + 0.1 * p.value }],
  }));
  if (!mounted) return null;
  return (
    <View style={[styles.toastWrap, { bottom: insets.bottom + 96 }]} pointerEvents="box-none">
      <Animated.View style={style} pointerEvents={toast ? 'auto' : 'none'}>
        <Glass theme={theme} radius={24} blurTarget={blurTarget} style={styles.toast}>
          <Text style={[styles.toastText, { color: theme.ink }]} testID="toast-text">
            {shown?.msg ?? ''}
          </Text>
          {shown?.action ? (
            <Pressable
              onPress={onAction}
              style={({ pressed }) => [styles.toastBtn, { backgroundColor: theme.hair }, pressed && { transform: [{ scale: 0.94 }] }]}
              accessibilityRole="button"
              testID="toast-action"
            >
              <Text style={[styles.toastBtnText, { color: theme.ink }]}>{shown.action}</Text>
            </Pressable>
          ) : null}
        </Glass>
      </Animated.View>
    </View>
  );
}

/** Glass "Today" pill that appears when Today has scrolled out of view. */
export function JumpPill({
  theme,
  blurTarget,
  on,
  onPress,
}: {
  theme: Theme;
  blurTarget?: Target;
  on: boolean;
  onPress: () => void;
}) {
  const insets = useSafeAreaInsets();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = on ? withSpring(1, SPRING) : withTiming(0, { duration: 200 });
  }, [on, p]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.5),
    transform: [{ translateY: (1 - p.value) * -70 }, { scale: 0.6 + 0.4 * p.value }],
  }));
  const mounted = useMounted(on, 300);
  if (!mounted) return null;
  return (
    <View style={[styles.jumpWrap, { top: insets.top + 14 }]} pointerEvents="box-none">
      <Animated.View style={style} pointerEvents={on ? 'auto' : 'none'}>
        <Glass theme={theme} radius={20} blurTarget={blurTarget} style={styles.jump}>
          <Pressable
            onPress={onPress}
            style={({ pressed }) => [styles.jumpHit, pressed && { transform: [{ scale: 0.94 }] }]}
            accessibilityRole="button"
            accessibilityLabel="Back to Today"
            testID="jump-today"
            hitSlop={6}
          >
            <Text style={[styles.jumpText, { color: theme.ink }]}>Today</Text>
          </Pressable>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', right: 16, alignItems: 'flex-end' },
  more: { width: 40, height: 40 },
  moreHit: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  menuWrap: { marginTop: 8, transformOrigin: 'top right' },
  menu: { width: 256, padding: 6 },
  item: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18 },
  itemLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemText: { fontSize: 17 },
  itemSub: { fontSize: 13, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ACCENT },
  badge: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: ACCENT,
  },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 18, paddingRight: 8, paddingVertical: 8, minHeight: 48 },
  toastText: { fontSize: 15 },
  toastBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16 },
  toastBtnText: { fontSize: 15, fontWeight: '600' },
  jumpWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  jump: { height: 40 },
  jumpHit: { height: 40, paddingHorizontal: 18, justifyContent: 'center' },
  jumpText: { fontSize: 15, fontWeight: '600' },
});
