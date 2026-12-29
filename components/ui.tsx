// Shared UI building blocks for TripSync. Every color comes from the active palette
// (dark by default, light or system from Profile & Settings).
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch,
  Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import LinearGradient from 'react-native-linear-gradient';
import Svg, { Circle, G } from 'react-native-svg';
import { Theme } from '../theme/AppTheme';
import { useApp } from '../contexts/AppContext';
import { initialsOf } from '../utils/format';

export const FF = Theme.typography.fontFamily as { heading: string; body: string; bodyMedium: string; bodyBold: string };

export const T = StyleSheet.create({
  h1: { fontFamily: FF.heading, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  h2: { fontFamily: FF.heading, fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
  h3: { fontFamily: FF.bodyBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: FF.body, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: FF.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: FF.bodyMedium, fontSize: 13, lineHeight: 18 },
  bold: { fontFamily: FF.bodyBold, fontSize: 14, lineHeight: 20 },
  tiny: { fontFamily: FF.bodyBold, fontSize: 11, lineHeight: 15, letterSpacing: 0.4 },
  num: { fontFamily: FF.heading, fontSize: 27, lineHeight: 32, letterSpacing: -0.5 },
});

/** Screen-size helpers: desktop 32 px, tablet 24 px, mobile 18 px side padding. */
export function useUI() {
  const { c, resolvedMode } = useApp();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 700 && width < 1024;
  const pad = isDesktop ? 32 : isTablet ? 24 : 18;
  const cols = width >= 1000 ? 3 : width >= 640 ? 2 : 1;
  const wide = width >= 640;
  return { c, resolvedMode, width, isDesktop, isTablet, pad, cols, wide };
}

export function Screen({
  children, overlay, onRefresh, refreshing, padBottom = 32, scroll = true,
}: {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  padBottom?: number;
  scroll?: boolean;
}) {
  const { c, resolvedMode } = useApp();
  const { pad } = useUI();
  const insets = useSafeAreaInsets();
  const g = resolvedMode === 'light' ? 0.55 : 1;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <View style={{ position: 'absolute', top: -140, left: -100, width: 380, height: 380, borderRadius: 190, backgroundColor: c.primary, opacity: 0.2 * g }} />
        <View style={{ position: 'absolute', top: 100, right: -130, width: 360, height: 360, borderRadius: 180, backgroundColor: c.secondary, opacity: 0.18 * g }} />
        <View style={{ position: 'absolute', bottom: -170, left: 40, width: 420, height: 420, borderRadius: 210, backgroundColor: c.accent, opacity: 0.11 * g }} />
        <View style={{ position: 'absolute', top: 190, left: -70, width: 220, height: 220, borderRadius: 110, borderWidth: 1, borderColor: c.accent, opacity: 0.2 * g }} />
        <View style={{ position: 'absolute', bottom: 140, right: -50, width: 170, height: 170, borderRadius: 85, borderWidth: 1, borderColor: c.secondary, opacity: 0.26 * g }} />
      </View>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 14, paddingBottom: insets.bottom + padBottom, alignItems: 'center' }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.surface} /> : undefined}
          >
            <View style={{ width: '100%', maxWidth: 1120, gap: 24 }}>{children}</View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1, paddingHorizontal: pad, paddingTop: 14 }}>
            <View style={{ width: '100%', maxWidth: 1120, alignSelf: 'center', flex: 1 }}>{children}</View>
          </View>
        )}
      </View>
      {overlay || null}
    </View>
  );
}

export function PageTitle({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
      {onBack ? <IconBtn name="chevron-back" onPress={onBack} label="Go back" /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.h1, { color: c.text }]} accessibilityRole="header" numberOfLines={2}>{title}</Text>
        <LinearGradient colors={[c.primary, c.secondary, c.accent] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 48, height: 4, borderRadius: 2, marginTop: 6 }} />
        {subtitle ? <Text style={[T.small, { color: c.textMuted, marginTop: 6 }]}>{subtitle}</Text> : null}
      </View>
      {right || null}
    </View>
  );
}

export function Card({
  children, style, padded = true, onPress, onLongPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const { c, resolvedMode } = useApp();
  const dark = resolvedMode !== 'light';
  const base: any = {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: dark ? 'rgba(150,190,255,0.26)' : c.border,
    backgroundColor: dark ? 'rgba(15,23,52,0.62)' : 'rgba(255,255,255,0.7)',
    padding: padded ? 18 : 0,
    overflow: 'hidden',
    shadowColor: dark ? '#3585FF' : '#1D4ED8',
    shadowOpacity: dark ? 0.26 : 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  };
  const inner = (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 22, overflow: 'hidden' }]}>
        <LinearGradient
          colors={dark ? ['rgba(255,255,255,0.13)', 'rgba(255,255,255,0.02)', 'rgba(57,213,255,0.08)'] : ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.6)', 'rgba(57,213,255,0.12)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ position: 'absolute', top: 0, left: 22, right: 22, height: 1, backgroundColor: dark ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.95)' }} />
      </View>
      {children}
    </>
  );
  if (onPress || onLongPress) {
    return (
      <Pressable onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.86, transform: [{ scale: 0.992 }] }]}>
        {inner}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{inner}</View>;
}

export function Btn({
  title, onPress, icon, variant = 'primary', disabled, loading, small, style,
}: {
  title: string;
  onPress?: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useApp();
  const height = small ? 44 : 48;
  const padH = small ? 16 : 20;
  if (variant === 'primary') {
    return (
      <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.86 : 1 }, style]}>
        <LinearGradient
          colors={[c.primary, c.secondary, c.accent] as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ minHeight: height, borderRadius: 999, paddingHorizontal: padH, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', shadowColor: c.primary, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {icon ? <Ionicons name={icon as any} size={small ? 16 : 18} color="#FFFFFF" /> : null}
              <Text style={[T.bold, { color: '#FFFFFF', fontSize: small ? 14 : 15, flexShrink: 1, textAlign: 'center' }]} numberOfLines={2}>{title}</Text>
            </View>
          )}
        </LinearGradient>
      </Pressable>
    );
  }
  const fg = variant === 'danger' ? c.danger : variant === 'ghost' ? c.primary : c.text;
  const bg = variant === 'danger' ? c.danger + '1F' : variant === 'ghost' ? 'transparent' : c.card;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      <View style={{ minHeight: height, borderRadius: 999, paddingHorizontal: padH, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: bg, borderWidth: 1, borderColor: variant === 'danger' ? c.danger + '55' : c.border }}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon ? <Ionicons name={icon as any} size={small ? 16 : 18} color={fg} /> : null}
            <Text style={[T.bold, { color: fg, fontSize: small ? 14 : 15, flexShrink: 1, textAlign: 'center' }]} numberOfLines={2}>{title}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

export function IconBtn({
  name, onPress, label, color, bg, size = 44, badge, disabled,
}: {
  name: string;
  onPress?: () => void;
  label: string;
  color?: string;
  bg?: string;
  size?: number;
  badge?: number;
  disabled?: boolean;
}) {
  const { c } = useApp();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [{
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg || c.card, borderWidth: 1, borderColor: c.border, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      }]}
    >
      <Ionicons name={name as any} size={Math.round(size * 0.48)} color={color || c.text} />
      {badge && badge > 0 ? (
        <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: c.danger, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 10, fontFamily: FF.bodyBold }}>{badge > 9 ? '9+' : String(badge)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Chip({
  label, active, onPress, icon, style,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [{
        height: 44, paddingHorizontal: 14, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6,
        borderWidth: 1, backgroundColor: active ? c.primary : c.card, borderColor: active ? c.accent : c.border,
        shadowColor: active ? c.primary : 'transparent', shadowOpacity: active ? 0.5 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: active ? 4 : 0,
        opacity: pressed ? 0.8 : 1,
      }, style]}
    >
      {icon ? <Ionicons name={icon as any} size={15} color={active ? c.textInverse : c.textSecondary} /> : null}
      <Text style={[T.label, { color: active ? c.textInverse : c.textSecondary }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, color }: { label: string; color?: string }) {
  const { c } = useApp();
  const fg = color || c.primary;
  return (
    <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 999, justifyContent: 'center', backgroundColor: fg + '22', alignSelf: 'flex-start' }}>
      <Text style={[T.tiny, { color: fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function Field(props: {
  label?: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: any;
  secureTextEntry?: boolean;
  autoCapitalize?: any;
  error?: string;
  hint?: string;
  maxLength?: number;
  style?: StyleProp<ViewStyle>;
  autoFocus?: boolean;
}) {
  const { c } = useApp();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: 6 }, props.style]}>
      {props.label ? <Text style={[T.label, { color: c.textSecondary }]}>{props.label}</Text> : null}
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={c.placeholder}
        multiline={props.multiline}
        keyboardType={props.keyboardType || 'default'}
        secureTextEntry={props.secureTextEntry}
        autoCapitalize={props.autoCapitalize || 'sentences'}
        autoCorrect={false}
        maxLength={props.maxLength}
        autoFocus={props.autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: props.multiline ? 96 : 48,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: props.error ? c.error : focused ? c.primary : c.border,
          backgroundColor: c.backgroundSecondary,
          paddingHorizontal: 14,
          paddingVertical: 12,
          color: c.text,
          fontFamily: FF.body,
          fontSize: 15,
          lineHeight: 21,
          textAlignVertical: props.multiline ? 'top' : 'center',
        }}
      />
      {props.error ? <Text style={[T.small, { color: c.error }]}>{props.error}</Text> : null}
      {!props.error && props.hint ? <Text style={[T.small, { color: c.textMuted }]}>{props.hint}</Text> : null}
    </View>
  );
}

export function ProgressBar({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const { c } = useApp();
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: c.border, overflow: 'hidden' }}>
      <View style={{ height, width: `${pct * 100}%`, borderRadius: height, backgroundColor: color || c.primary }} />
    </View>
  );
}

export function SectionHead({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.h2, { color: c.text }]} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={[T.small, { color: c.textMuted, marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {action || null}
    </View>
  );
}

export function EmptyState({
  icon, title, body, imageUri, imageHeight = 232, actionLabel, onAction,
}: {
  icon?: string;
  title: string;
  body?: string;
  imageUri?: string;
  imageHeight?: number;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { c } = useApp();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 10 }}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} contentFit="cover" style={{ width: 168, height: imageHeight, borderRadius: 20 }} />
      ) : (
        <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '1F' }}>
          <Ionicons name={icon || 'sparkles-outline' as any} size={30} color={c.primary} />
        </View>
      )}
      <Text style={[T.h2, { color: c.text, textAlign: 'center' }]}>{title}</Text>
      {body ? <Text style={[T.body, { color: c.textSecondary, textAlign: 'center', maxWidth: 340 }]}>{body}</Text> : null}
      {actionLabel && onAction ? <Btn title={actionLabel} onPress={onAction} style={{ marginTop: 6, minWidth: 200 }} /> : null}
    </Card>
  );
}

export function Sheet({
  visible, onClose, title, children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const { c } = useApp();
  const [mounted, setMounted] = useState(visible);
  const y = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.setValue(600);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 4 }).start();
    } else if (mounted) {
      Animated.timing(y, { toValue: 600, duration: 180, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  if (!mounted) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 60, elevation: 60 }]} pointerEvents="box-none">
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      <Animated.View
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '90%',
          backgroundColor: c.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26,
          borderWidth: 1, borderColor: c.border, overflow: 'hidden', transform: [{ translateY: y }],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 8, paddingTop: 14, paddingBottom: 6 }}>
          <Text style={[T.h2, { color: c.text, flex: 1 }]} numberOfLines={2}>{title || ''}</Text>
          <IconBtn name="close" onPress={onClose} label="Close" size={44} />
        </View>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28, paddingTop: 6, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

export function SwitchRow({ label, sub, value, onValueChange, disabled }: { label: string; sub?: string; value: boolean; onValueChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <Text style={[T.bold, { color: c.text }]}>{label}</Text>
        {sub ? <Text style={[T.small, { color: c.textMuted, marginTop: 2 }]}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} disabled={disabled} trackColor={{ false: c.disabled, true: c.primary }} thumbColor="#FFFFFF" ios_backgroundColor={c.disabled} />
    </View>
  );
}

export function Donut({
  segments, size = 148, thickness = 16, centerTop, centerBottom,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerTop?: string;
  centerBottom?: string;
}) {
  const { c } = useApp();
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation={-90} originX={size / 2} originY={size / 2}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={thickness} fill="none" />
          {total > 0
            ? segments.filter((s) => s.value > 0).map((s) => {
              const len = (Math.max(0, s.value) / total) * circ;
              const dash = `${Math.max(0, len - 2)} ${Math.max(0, circ - len + 2)}`;
              const offset = acc;
              acc += len;
              return (
                <Circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                />
              );
            })
            : null}
        </G>
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', paddingHorizontal: 14 }}>
        {centerTop ? <Text style={[T.h2, { color: c.text, fontSize: 19 }]} numberOfLines={1}>{centerTop}</Text> : null}
        {centerBottom ? <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{centerBottom}</Text> : null}
      </View>
    </View>
  );
}

export function DetailRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 7 }}>
      <Ionicons name={icon as any} size={18} color={c.primary} style={{ marginTop: 2 }} />
      <Text style={[T.label, { color: c.textMuted, width: 92 }]}>{label}</Text>
      <Text style={[T.body, { color: c.text, flex: 1 }]}>{value || 'Not set'}</Text>
    </View>
  );
}

export function AvatarBadge({ name, size = 44 }: { name: string; size?: number }) {
  const { c } = useApp();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '26', borderWidth: 1, borderColor: c.border }}>
      <Text style={[T.bold, { color: c.primary, fontSize: Math.round(size * 0.36) }]}>{initialsOf(name)}</Text>
    </View>
  );
}

/** Confirmation dialog that works on phones and in the browser preview. */
export function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void, destructive = true) {
  if (Platform.OS === 'web') {
    const w: any = (globalThis as any).window;
    if (w && typeof w.confirm === 'function') {
      if (w.confirm(`${title}\n\n${message}`)) onConfirm();
      return;
    }
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

export const BrandGradient = LinearGradient;
