import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

/** Muted line under the greeting that crossfades when its text changes. */
export function Subtitle({ text, color }: { text: string; color: string }) {
  return (
    <View style={styles.wrap}>
      <Animated.Text
        key={text}
        entering={FadeIn.duration(420).delay(120)}
        exiting={FadeOut.duration(220)}
        style={[styles.text, { color }]}
      >
        {text}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  text: { fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
});
