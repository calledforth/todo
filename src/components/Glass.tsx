import { BlurView } from 'expo-blur';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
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
 * "Liquid glass" surface: background blur, a light tint, a hairline rim
 * highlight and a soft shadow. On Android the blur reads the BlurTargetView
 * that wraps the page content.
 */
export function Glass({ theme, radius, blurTarget, style, children, intensity = 40 }: Props) {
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
  intensity = 40,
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
          style={StyleSheet.absoluteFill}
          tint={theme.mode === 'dark' ? 'dark' : 'light'}
          intensity={intensity}
          blurTarget={blurTarget}
          blurMethod={Platform.OS === 'android' && blurTarget ? 'dimezisBlurViewSdk31Plus' : undefined}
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
