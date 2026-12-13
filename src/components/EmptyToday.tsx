import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { Period } from '../logic/copy';
import type { Theme } from '../theme';

/**
 * What Today shows while it has nothing in it.
 * `clear`: nothing anywhere, a calm horizon (sun by day, moon at night).
 * `pick`: Today is empty but On your mind is not, so the picture points at it.
 */
export type EmptyKind = 'clear' | 'pick';

const W = 220;
const H = 112;
const EASE = Easing.inOut(Easing.sin);

/** 0 → 1 → 0 forever, for slow ambient motion. */
function useBreath(ms: number, delay = 0) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: ms, easing: EASE }), -1, true));
  }, [p, ms, delay]);
  return p;
}

export function EmptyToday({ kind, period, theme }: { kind: EmptyKind; period: Period; theme: Theme }) {
  const night = period === 'evening' || period === 'late';
  const title = kind === 'pick' ? 'Nothing in Today yet.' : night ? 'A quiet night.' : 'A clear day.';
  const sub = kind === 'pick' ? 'Tap ↑ on anything below to bring it up.' : 'Tap + to add the first thing.';
  return (
    <Animated.View entering={FadeIn.duration(420)} style={styles.wrap} testID={`empty-today-${kind}`}>
      <View style={styles.art}>
        {kind === 'pick' ? <Stack theme={theme} /> : night ? <Moon theme={theme} /> : <Sun theme={theme} />}
      </View>
      <Text style={[styles.title, { color: theme.inkSoft }]}>{title}</Text>
      <Text style={[styles.sub, { color: theme.muted }]}>{sub}</Text>
    </Animated.View>
  );
}

function Horizon({ theme }: { theme: Theme }) {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
      <Line x1={18} y1={84} x2={W - 18} y2={84} stroke={theme.faint} strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={62} y1={94} x2={W - 62} y2={94} stroke={theme.faint} strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
      <Line x1={88} y1={103} x2={W - 88} y2={103} stroke={theme.faint} strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />
    </Svg>
  );
}

function Sun({ theme }: { theme: Theme }) {
  const p = useBreath(3200);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: 4 - p.value * 6 }] }));
  const rays = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45, transform: [{ rotate: `${p.value * 12}deg` }] }));
  const R = 24;
  const cx = W / 2;
  const cy = 84;
  return (
    <View style={styles.canvas}>
      {/* Clipped at the horizon: only the part above it shows. */}
      <View style={[styles.clip, { height: cy }]}>
        <Animated.View style={[StyleSheet.absoluteFill, rays]}>
          <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            {Array.from({ length: 9 }, (_, i) => {
              const a = Math.PI + (i * Math.PI) / 8;
              const r1 = R + 10;
              const r2 = R + 18;
              return (
                <Line
                  key={i}
                  x1={cx + Math.cos(a) * r1}
                  y1={cy + Math.sin(a) * r1}
                  x2={cx + Math.cos(a) * r2}
                  y2={cy + Math.sin(a) * r2}
                  stroke={theme.muted}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
              );
            })}
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, rise]}>
          <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <Circle cx={cx} cy={cy} r={R} fill={theme.soft} stroke={theme.muted} strokeWidth={1.6} />
          </Svg>
        </Animated.View>
      </View>
      <Horizon theme={theme} />
    </View>
  );
}

function Star({ x, y, r, delay, theme }: { x: number; y: number; r: number; delay: number; theme: Theme }) {
  const p = useBreath(1800, delay);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + p.value * 0.75, transform: [{ scale: 0.8 + p.value * 0.3 }] }));
  return (
    <Animated.View style={[styles.star, { left: x - r, top: y - r, width: r * 2, height: r * 2 }, style]}>
      <Svg width={r * 2} height={r * 2} viewBox="0 0 10 10">
        <Path d="M5 0.5L6.1 3.9 9.5 5 6.1 6.1 5 9.5 3.9 6.1 0.5 5 3.9 3.9Z" fill={theme.muted} />
      </Svg>
    </Animated.View>
  );
}

function Moon({ theme }: { theme: Theme }) {
  const p = useBreath(3600);
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: -p.value * 4 }] }));
  return (
    <View style={styles.canvas}>
      <Animated.View style={[StyleSheet.absoluteFill, float]}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* A crescent: a disc with a second, offset disc taken out of it. */}
          <Path
            d="M122 22a26 26 0 1 0 14 47.5A22 22 0 0 1 122 22z"
            fill={theme.soft}
            stroke={theme.muted}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
      <Star x={60} y={30} r={5} delay={0} theme={theme} />
      <Star x={164} y={22} r={4} delay={500} theme={theme} />
      <Star x={178} y={58} r={3.5} delay={1100} theme={theme} />
      <Star x={44} y={64} r={3} delay={800} theme={theme} />
      <Horizon theme={theme} />
    </View>
  );
}

/** Rows waiting below, the top one lifting towards Today. */
function Stack({ theme }: { theme: Theme }) {
  const p = useBreath(1600);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -p.value * 6 }] }));
  const arrow = useAnimatedStyle(() => ({ opacity: 0.45 + p.value * 0.55, transform: [{ translateY: -p.value * 9 }] }));
  const card = (y: number, w: number, o: number, lineW: number) => (
    <>
      <Rect x={(W - w) / 2} y={y} width={w} height={26} rx={13} fill={theme.soft} stroke={theme.faint} strokeWidth={1.2} opacity={o} />
      <Circle cx={(W - w) / 2 + 15} cy={y + 13} r={5} fill="none" stroke={theme.faint} strokeWidth={1.4} opacity={o} />
      <Line
        x1={(W - w) / 2 + 28}
        y1={y + 13}
        x2={(W - w) / 2 + 28 + lineW}
        y2={y + 13}
        stroke={theme.faint}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={o}
      />
    </>
  );
  return (
    <View style={styles.canvas}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
        {card(84, 128, 0.5, 56)}
        {card(68, 148, 0.8, 72)}
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, lift]}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <Rect x={(W - 168) / 2} y={48} width={168} height={28} rx={14} fill={theme.bg} stroke={theme.muted} strokeWidth={1.4} />
          <Circle cx={(W - 168) / 2 + 16} cy={62} r={5.5} fill="none" stroke={theme.muted} strokeWidth={1.5} />
          <Line x1={(W - 168) / 2 + 30} y1={62} x2={(W - 168) / 2 + 118} y2={62} stroke={theme.muted} strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, arrow]}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <Path
            d={`M${W / 2} 36V12M${W / 2 - 8} 20L${W / 2} 12l8 8`}
            stroke={theme.ink}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 8, paddingBottom: 4, paddingHorizontal: 24 },
  art: { width: W, height: H },
  canvas: { width: W, height: H },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  star: { position: 'absolute' },
  title: { marginTop: 14, fontSize: 17, lineHeight: 23, fontWeight: '600', letterSpacing: -0.2 },
  sub: { marginTop: 3, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
