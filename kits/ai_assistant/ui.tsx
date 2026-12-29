// AI assistant kit building blocks: press feedback, buttons, avatar, typing dots, chips, notices and a bottom sheet.
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { K, haptic } from './theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function iconName(name: string | undefined, fallback: IconName): IconName {
  return ((name && (Ionicons as any).glyphMap && (Ionicons as any).glyphMap[name] !== undefined) ? name : fallback) as IconName;
}

/** A pressable that scales down slightly while pressed. */
export function Press(props: {
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  outerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  label?: string;
  hint?: string;
  selected?: boolean;
  feedback?: 'select' | 'tap' | 'none';
  role?: 'button' | 'tab' | 'radio' | 'link';
  /** Scale down while pressed (default true). Off for long text that is scrolled through. */
  scale?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => {
    if (props.scale === false) return;
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v < 1 ? 0 : 6 }).start();
  };
  return (
    <Pressable
      onPress={() => {
        if (props.disabled) return;
        if (props.feedback === 'select') haptic.select();
        else if (props.feedback !== 'none') haptic.tap();
        props.onPress?.();
      }}
      onLongPress={props.onLongPress}
      onPressIn={() => !props.disabled && to(0.96)}
      onPressOut={() => to(1)}
      disabled={props.disabled}
      style={props.outerStyle}
      accessibilityRole={props.role || 'button'}
      accessibilityLabel={props.label}
      accessibilityHint={props.hint}
      accessibilityState={{ disabled: !!props.disabled, selected: !!props.selected }}
      hitSlop={6}
    >
      <Animated.View style={[props.style, { transform: [{ scale }] }]}>{props.children}</Animated.View>
    </Pressable>
  );
}

/** A soft wash of a theme color behind content (no color math on hex values). */
export function Tint({ color, opacity = 0.12, radius = 0 }: { color: string; opacity?: number; radius?: number }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity, borderRadius: radius }]} />;
}

export function Button(props: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = props.variant || 'primary';
  const bg = v === 'primary' ? K.color.primary : v === 'secondary' ? K.color.surface : 'transparent';
  const fg = v === 'primary' ? K.color.onPrimary : v === 'ghost' ? K.color.primary : K.color.text;
  return (
    <Press
      onPress={props.onPress}
      disabled={props.disabled || props.loading}
      label={props.title}
      outerStyle={props.style}
      style={[
        styles.button,
        props.compact && styles.buttonCompact,
        { backgroundColor: bg, borderRadius: K.radius.full, opacity: props.disabled && !props.loading ? 0.45 : 1 },
        v === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border },
      ]}
    >
      {props.loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={[styles.row, styles.buttonRow]}>
          {props.icon ? <Ionicons name={props.icon} size={props.compact ? 16 : 18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text numberOfLines={2} style={[styles.buttonText, props.compact && { fontSize: K.font.md }, { color: fg }]}>{props.title}</Text>
        </View>
      )}
    </Press>
  );
}

/** A round icon button (header and message actions). */
export function IconButton({ icon, label, onPress, size = 40, color = K.color.text, active, disabled }: { icon: IconName; label: string; onPress?: () => void; size?: number; color?: string; active?: boolean; disabled?: boolean }) {
  return (
    <Press onPress={onPress} label={label} disabled={disabled} feedback="select" style={[styles.iconButton, { width: size, height: size, borderRadius: size / 2, opacity: disabled ? 0.4 : 1 }]}>
      {active ? <Tint color={K.color.primary} opacity={0.14} radius={size / 2} /> : null}
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={active ? K.color.primary : color} />
    </Press>
  );
}

/** Fades and lifts its content in, optionally after a delay (for staggered lists). */
export function FadeIn({ children, delay = 0, style, distance = 8 }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle>; distance?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 280, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** The assistant's avatar: initials or an icon in a primary disc (inverted on a solid primary block), with an optional breathing halo. */
export function Avatar({ initials, icon, size = 40, halo = false, inverse = false }: { initials?: string; icon?: string; size?: number; halo?: boolean; inverse?: boolean }) {
  const disc = inverse ? K.color.onPrimary : K.color.primary;
  const glyph = inverse ? K.color.primary : K.color.onPrimary;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!halo) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [halo, pulse]);
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.32] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {halo ? (
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: K.color.primary, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      ) : null}
      <View style={{ width: halo ? size * 0.84 : size, height: halo ? size * 0.84 : size, borderRadius: size, backgroundColor: disc, alignItems: 'center', justifyContent: 'center' }}>
        {initials ? (
          <Text style={{ color: glyph, fontWeight: K.weight.bold, fontSize: Math.round(size * (halo ? 0.32 : 0.38)), letterSpacing: 0.5 }}>{initials}</Text>
        ) : (
          <Ionicons name={iconName(icon, 'sparkles')} size={Math.round(size * (halo ? 0.4 : 0.48))} color={glyph} />
        )}
      </View>
    </View>
  );
}

/** Three dots that bounce while the assistant is writing. */
export function TypingDots({ label }: { label: string }) {
  const dots = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(Animated.sequence([
        Animated.delay(i * 150),
        Animated.timing(d, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(d, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay((2 - i) * 150 + 200),
      ])),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.typing} accessibilityRole="text" accessibilityLabel={label} accessibilityLiveRegion="polite">
      {dots.map((d, i) => (
        <Animated.View
          key={i}
          style={[styles.dot, {
            opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
            transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
          }]}
        />
      ))}
    </View>
  );
}

export function Chip({ text, onPress, icon }: { text: string; onPress: () => void; icon?: IconName }) {
  return (
    <Press onPress={onPress} label={text} feedback="select" style={styles.chip}>
      {icon ? <Ionicons name={icon} size={15} color={K.color.primary} style={{ marginRight: 6 }} /> : null}
      <Text style={styles.chipText} numberOfLines={2}>{text}</Text>
    </Press>
  );
}

export function Notice({ icon = 'information-circle-outline', text, tone = 'info', children }: { icon?: IconName; text: string; tone?: 'info' | 'warning' | 'danger'; children?: React.ReactNode }) {
  const color = tone === 'warning' ? K.color.warning : tone === 'danger' ? K.color.danger : K.color.info;
  return (
    <View style={[styles.notice, { borderRadius: K.radius.md }]} accessibilityRole="text">
      <Tint color={color} opacity={0.1} radius={K.radius.md} />
      <Ionicons name={icon} size={18} color={color} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.noticeText}>{text}</Text>
        {children}
      </View>
    </View>
  );
}

/** A bottom sheet on a dimmed backdrop (React Native Modal, keyboard aware). */
export function Sheet({ visible, onClose, title, closeLabel, children }: { visible: boolean; onClose: () => void; title?: string; closeLabel: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, K.space.md) + K.space.sm, borderTopLeftRadius: K.radius.xl, borderTopRightRadius: K.radius.xl }]}>
          <View style={styles.grabber} />
          {title ? <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: { minHeight: 50, paddingHorizontal: 22, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  // Long labels wrap inside the button (390 px phones, long languages) instead of running past its edge.
  buttonRow: { maxWidth: '100%', justifyContent: 'center' },
  buttonCompact: { minHeight: 44, paddingHorizontal: 16 },
  buttonText: { flexShrink: 1, textAlign: 'center', fontSize: K.font.lg, fontWeight: K.weight.semibold, letterSpacing: 0.2 },
  iconButton: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  typing: { flexDirection: 'row', alignItems: 'center', height: 28, paddingHorizontal: 2, gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: K.color.textSecondary },
  chip: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: K.radius.lg, backgroundColor: K.color.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border,
  },
  chipText: { fontSize: K.font.md, color: K.color.text, fontWeight: K.weight.medium, flexShrink: 1 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 14, paddingVertical: 12, gap: 10, overflow: 'hidden' },
  noticeText: { fontSize: K.font.md, lineHeight: 20, color: K.color.text },
  backdrop: { flex: 1, backgroundColor: K.color.overlay },
  sheet: { backgroundColor: K.color.background, paddingHorizontal: K.space.md, paddingTop: K.space.sm, maxHeight: '88%' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: K.color.border, marginBottom: K.space.md },
  sheetTitle: { fontSize: K.font.xl, fontWeight: K.weight.bold, color: K.color.text, marginBottom: K.space.md, fontFamily: K.heading },
});
