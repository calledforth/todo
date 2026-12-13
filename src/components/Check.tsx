import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { GREEN, type Theme } from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const SIZE = 24;
const CHECK_LEN = 14;

type Props = {
  /** Visual state: true as soon as the user taps to complete. */
  checked: boolean;
  /** True while the green "done moment" is showing. */
  celebrating: boolean;
  theme: Theme;
  onPress: () => void;
  label: string;
};

/**
 * Round check: hairline ring, fills green with a scale pop and a soft ring
 * pulse when completed, then settles to the ink colour.
 */
export function Check({ checked, celebrating, theme, onPress, label }: Props) {
  const fill = useSharedValue(checked ? 1 : 0);
  const green = useSharedValue(0);
  const scale = useSharedValue(1);
  const pulse = useSharedValue(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    fill.value = withTiming(checked ? 1 : 0, { duration: checked ? 180 : 220 });
    if (checked && celebrating) {
      scale.value = withSequence(
        withTiming(0.78, { duration: 80 }),
        withSpring(1, { damping: 7, stiffness: 320, mass: 0.6 }),
      );
      pulse.value = 0;
      pulse.value = withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) });
    }
  }, [checked, celebrating, fill, scale, pulse]);

  useEffect(() => {
    green.value = celebrating ? withTiming(1, { duration: 90 }) : withTiming(0, { duration: 380 });
  }, [celebrating, green]);

  const circle = useAnimatedStyle(() => {
    const filled = interpolateColor(green.value, [0, 1], [theme.ink, GREEN]);
    return {
      transform: [{ scale: scale.value }],
      backgroundColor: interpolateColor(fill.value, [0, 1], [theme.mode === 'dark' ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,0)', filled]),
      borderColor: interpolateColor(fill.value, [0, 1], [theme.faint, filled]),
    };
  });

  const ring = useAnimatedStyle(() => ({
    opacity: pulse.value > 0 && pulse.value < 1 ? (1 - pulse.value) * 0.45 : 0,
    transform: [{ scale: 1 + pulse.value * 0.95 }],
  }));

  const tick = useAnimatedProps(() => ({
    strokeDashoffset: (1 - fill.value) * CHECK_LEN,
  }));

  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={styles.hit}
      testID="check"
    >
      <View style={styles.box}>
        <Animated.View pointerEvents="none" style={[styles.ring, ring]} />
        <Animated.View style={[styles.circle, circle]}>
          <Svg width={13} height={13} viewBox="0 0 14 14" fill="none">
            <AnimatedPath
              d="M2.5 7.4l3 2.9 6-6.3"
              stroke={theme.bg}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={CHECK_LEN}
              animatedProps={tick}
            />
          </Svg>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { width: SIZE, height: SIZE },
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: GREEN,
  },
});
