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
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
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
        {kind === 'pick' ? <Stack theme={theme} /> : <Landscape theme={theme} period={period} />}
      </View>
      <Text style={[styles.title, { color: theme.inkSoft }]}>{title}</Text>
      <Text style={[styles.sub, { color: theme.muted }]}>{sub}</Text>
    </Animated.View>
  );
}

// The same little valley in changing light, with a different sky each time.
function Landscape({ theme, period }: { theme: Theme; period: Period }) {
  const night = period === 'evening' || period === 'late';
  const dark = theme.mode === 'dark';
  const morning = period === 'morning';
  const hills = night ? ['#A59ACA', '#706FA6'] : ['#93BEB8', '#518F87'];
  const light = { morning: '#FFAD76', afternoon: '#F4BC53', evening: '#EA9DA2', late: '#969BE8' }[period];
  const p = useBreath(4800);
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 6 - 3 }] }));
  const x = morning ? 90 : 130;
  return (
    <View style={styles.canvas}>
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={light} stopOpacity={0.22} />
            <Stop offset="100%" stopColor={light} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Circle cx={x} cy={56} r={44} fill="url(#sky)" />
        {night ? (
          <Path d="M130 28a20 20 0 1 0 20 28 21 21 0 0 1-20-28Z" fill={dark ? '#FFE1A4' : '#E5AC56'} />
        ) : (
          <Circle cx={x} cy={morning ? 65 : 46} r={19} fill={light} />
        )}
        <Path d="M14 85Q39 83 68 65T127 68Q164 84 206 85Z" fill={hills[0]} opacity={0.52} />
        <Path d="M47 85C94 85 121 47 159 66Q190 84 206 85Z" fill={hills[1]} opacity={dark ? 0.92 : 0.76} />
        <Path d="M19 85Q55 61 98 85Z" fill={hills[1]} />
        <Path d="M36 90H81M124 90H179M91 97H140" stroke={hills[0]} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
        <Path d="M94 90H111M104 94H113" stroke={light} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      {night ? (
        <>
          <Star x={67} y={37} r={5} delay={0} theme={theme} />
          <Star x={96} y={22} r={3} delay={500} theme={theme} />
          <Star x={174} y={47} r={4} delay={1100} theme={theme} />
        </>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, drift]}>
          <Svg width={W} height={H}>
            <Path d="M54 39q6 0 9 5 2-6 9-7M76 29q5 0 7 4 2-5 7-5" stroke={theme.inkSoft} strokeWidth={1.8} strokeLinecap="round" fill="none" />
            <Path d="M149 51h34a8 8 0 0 0-10-6 10 10 0 0 0-19 1q-5 0-5 5" fill={dark ? '#A9CAD7' : '#D5E7ED'} />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

function Star({ x, y, r, delay, theme }: { x: number; y: number; r: number; delay: number; theme: Theme }) {
  const p = useBreath(1800, delay);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + p.value * 0.75, transform: [{ scale: 0.8 + p.value * 0.3 }] }));
  return (
    <Animated.View style={[styles.star, { left: x - r, top: y - r, width: r * 2, height: r * 2 }, style]}>
      <Svg width={r * 2} height={r * 2} viewBox="0 0 10 10">
        <Path d="M5 0.5L6.1 3.9 9.5 5 6.1 6.1 5 9.5 3.9 6.1 0.5 5 3.9 3.9Z" fill={theme.mode === 'dark' ? '#FFE1A4' : '#9384BE'} />
      </Svg>
    </Animated.View>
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
          <Circle cx={(W - 168) / 2 + 16} cy={62} r={5.5} fill="#F7CE80" stroke="#F7CE80" strokeWidth={1.5} />
          <Line x1={(W - 168) / 2 + 30} y1={62} x2={(W - 168) / 2 + 118} y2={62} stroke={theme.muted} strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, arrow]}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <Path
            d={`M${W / 2} 36V12M${W / 2 - 8} 20L${W / 2} 12l8 8`}
            stroke="#579D92"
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
  wrap: { alignItems: 'center', paddingTop: 20, paddingBottom: 4, paddingHorizontal: 24 },
  art: { width: W, height: H },
  canvas: { width: W, height: H },
  star: { position: 'absolute' },
  title: { marginTop: 14, fontSize: 17, lineHeight: 23, fontWeight: '600', letterSpacing: -0.2 },
  sub: { marginTop: 3, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
