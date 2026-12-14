import { BlurView } from 'expo-blur';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { PixelRatio, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Theme } from '../theme';

export type BlurTargetRef = RefObject<ComponentRef<typeof View> | null>;

type Props = {
  theme: Theme;
  radius: number;
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  intensity?: number;
};

/**
 * Default blur strength. With `blurReduction` below, intensity N blurs like
 * CSS `blur(Npx)`.
 */
export const GLASS_BLUR = 26;

/**
 * expo-blur's Android blur radius is `intensity / reduction` in raw pixels,
 * and its default reduction (4) gives a radius of a few dp on a phone: so
 * faint the glass read as a flat frosted tint. This scale (the one the
 * openmanager phone app uses) makes intensity N blur about as much as CSS
 * `blur(Npx)` at any screen density.
 */
export function blurReduction(pixelRatio = PixelRatio.get()): number {
  return (4 * 0.57735) / Math.max(pixelRatio, 1);
}

/**
 * "Liquid glass" surface: background blur, a light tint, a hairline rim
 * highlight and a soft shadow. On Android the blur reads the BlurTargetView
 * that wraps the page content (see `GlassCanvas`).
 */
export function Glass({ theme, radius, blurTarget, style, children, intensity = GLASS_BLUR }: Props) {
  return (
    <View style={[{ borderRadius: radius, boxShadow: glassShadow(theme) }, style]}>
      <GlassFill theme={theme} radius={radius} blurTarget={blurTarget} intensity={intensity} />
      {children}
    </View>
  );
}

/** The blur, tint and rim layers only, filling the parent. */
export function GlassFill({
  theme,
  radius,
  blurTarget,
  intensity = GLASS_BLUR,
  rim = true,
}: {
  theme: Theme;
  radius: number;
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  intensity?: number;
  rim?: boolean;
}) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
        <BlurView
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          tint={theme.mode === 'dark' ? 'dark' : 'light'}
          intensity={intensity}
          blurTarget={blurTarget}
          blurMethod={Platform.OS === 'android' && blurTarget ? 'dimezisBlurView' : undefined}
          blurReductionFactor={Platform.OS === 'android' ? Platform.Version < 31 ? 4 : blurReduction() : undefined}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.glassTint }]} />
      </View>
      {rim ? (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.rim, opacity: 0.9 },
        ]}
      />
      ) : null}
    </>
  );
}

export const glassShadow = (theme: Theme) =>
  theme.mode === 'dark' ? '0px 10px 30px -6px rgba(0,0,0,0.6)' : '0px 10px 30px -8px rgba(0,0,0,0.18)';

/**
 * The page colour, painted as the blur target's first child. Android's blur
 * records the target's children only, not the target's own background, so
 * wherever the page has no content (below a short list, under the add
 * button) the glass blurred nothing and showed a dark patch. Put this first
 * inside the BlurTargetView.
 */
export function GlassCanvas({ color }: { color: string }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />;
}
