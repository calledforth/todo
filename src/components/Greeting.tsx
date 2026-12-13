import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

type Props = { text: string; color: string };

const STAGGER = 22;

/**
 * Large greeting with a "letter rise": characters fade and rise in with a small
 * stagger on mount and whenever the text changes. Self-contained so the style
 * can be swapped later.
 */
export function Greeting({ text, color }: Props) {
  const words = text.split(' ');
  let index = 0;
  return (
    // Keyed by text so a change remounts the letters and replays the rise.
    <View key={text} style={styles.wrap} accessible accessibilityRole="header" accessibilityLabel={text}>
      {words.map((w, wi) => {
        const start = index;
        index += w.length + 1;
        return (
          <View key={wi} style={styles.word}>
            {Array.from(w).map((ch, ci) => (
              <Letter key={ci} ch={ch} delay={(start + ci) * STAGGER} color={color} />
            ))}
            {wi < words.length - 1 ? <Text style={[styles.letter, { color }]}> </Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function Letter({ ch, delay, color }: { ch: string; delay: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 14 }],
  }));
  return (
    <Animated.Text style={[styles.letter, { color }, style]} importantForAccessibility="no">
      {ch}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  word: { flexDirection: 'row' },
  letter: { fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.9 },
});
