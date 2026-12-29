// Floating liquid-glass pill tab bar for TripSync. Follows the active light/dark palette.
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import { Theme } from '../theme/AppTheme';
import { useApp } from '../contexts/AppContext';

const F: any = (Theme.typography as any).fontFamily || {};
const label = (font: string | undefined, weight: string) => (font ? { fontFamily: font } : { fontWeight: weight as any });

function tabs(state: any, descriptors: any, navigation: any) {
  return state.routes.map((route: any, index: number) => {
    const options = descriptors[route.key]?.options || {};
    const focused = state.index === index;
    const title = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
    const icon = (color: string, size = 22) => (options.tabBarIcon ? options.tabBarIcon({ focused, color, size }) : null);
    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
    };
    const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
    return { key: route.key, focused, title: String(title), icon, onPress, onLongPress, badge: options.tabBarBadge, label: options.tabBarAccessibilityLabel };
  });
}

function Badge({ value }: { value: any }) {
  const { c } = useApp();
  if (value === undefined || value === null || value === false) return null;
  return (
    <View style={{ position: 'absolute', top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.error, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontSize: 10, fontFamily: F.bodyBold || undefined, fontWeight: F.bodyBold ? undefined : '700' }}>{String(value)}</Text>
    </View>
  );
}

export default function AppTabBar({ state, descriptors, navigation }: any) {
  const { c, resolvedMode } = useApp();
  const insets = useSafeAreaInsets();
  const hidden = descriptors[state.routes[state.index]?.key]?.options?.tabBarStyle?.display === 'none';
  if (hidden) return null;
  const items = tabs(state, descriptors, navigation);
  const bottom = Math.max(insets.bottom, 10);
  const dark = resolvedMode !== 'light';
  return (
    <View style={{ backgroundColor: dark ? 'rgba(8,13,28,0.88)' : 'rgba(242,246,255,0.9)', paddingHorizontal: 16, paddingTop: 6, paddingBottom: bottom }}>
      <View style={{ borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: dark ? 'rgba(150,190,255,0.28)' : c.border, shadowColor: dark ? '#3585FF' : '#1D4ED8', shadowOpacity: dark ? 0.35 : 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
        <LinearGradient
          colors={dark ? ['rgba(255,255,255,0.12)', 'rgba(18,26,54,0.88)', 'rgba(57,213,255,0.10)'] : ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.72)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60, paddingHorizontal: 8 }}
        >
          {items.map((t: any) => t.focused ? (
            <Pressable
              key={t.key}
              onPress={t.onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
              accessibilityLabel={t.label || t.title}
              style={{ flexShrink: 1, borderRadius: 22, overflow: 'hidden', shadowColor: c.primary, shadowOpacity: 0.55, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
            >
              <LinearGradient
                colors={[c.primary, c.secondary, c.accent] as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22 }}
              >
                {t.icon(c.textInverse, 20)}
                <Text numberOfLines={1} style={{ color: c.textInverse, fontSize: 13, flexShrink: 1, ...label(F.bodyBold, '700') }}>{t.title}</Text>
              </LinearGradient>
            </Pressable>
          ) : (
            <Pressable key={t.key} onPress={t.onPress} onLongPress={t.onLongPress} accessibilityRole="tab" accessibilityLabel={t.label || t.title} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
              <View>{t.icon(c.textSecondary)}<Badge value={t.badge} /></View>
            </Pressable>
          ))}
        </LinearGradient>
      </View>
    </View>
  );
}
