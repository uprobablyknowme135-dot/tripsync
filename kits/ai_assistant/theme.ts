// AI assistant kit look: every color comes from the app's theme (theme/AppTheme.ts), never a literal value.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Theme } from '../../theme/AppTheme';
import { AI_CONFIG } from './config';
import { lookFor } from './look';

const t: any = Theme || {};
const c: any = t.colors || {};
const pick = (...keys: string[]) => {
  for (const k of keys) if (typeof c[k] === 'string' && c[k]) return c[k] as string;
  return undefined as unknown as string;
};

/** Relative luminance of a #rgb / #rrggbb color, or null for anything else (rgba, names). */
function luminance(hex: string | undefined): number | null {
  const m = String(hex || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Text on the primary color: the theme's textInverse unless it is hard to read there (contrast under 3:1, the bar for bold button text), then the most readable theme text color. */
function onPrimaryColor(primary: string): string {
  const preferred = pick('textInverse', 'white', 'background');
  const bg = luminance(primary);
  if (bg === null) return preferred;
  const candidates = [preferred, c.text, c.white, c.black, c.background].filter((x) => luminance(x) !== null) as string[];
  const ok = candidates.find((x) => contrast(bg, luminance(x) as number) >= 3);
  if (ok) return ok;
  return candidates.sort((x, y) => contrast(bg, luminance(y) as number) - contrast(bg, luminance(x) as number))[0] || preferred;
}

const PRIMARY = pick('primary', 'accent', 'text');
const LOOK = lookFor(AI_CONFIG.ui);

export const K = {
  color: {
    primary: PRIMARY,
    onPrimary: onPrimaryColor(PRIMARY),
    background: pick('background', 'surface'),
    sunken: pick('backgroundSecondary', 'surface', 'background'),
    surface: pick('surface', 'card', 'background'),
    card: pick('card', 'surface', 'background'),
    text: pick('text', 'black'),
    textSecondary: pick('textSecondary', 'textMuted', 'text'),
    muted: pick('textMuted', 'textSecondary', 'text'),
    border: pick('border', 'divider', 'textMuted'),
    divider: pick('divider', 'border'),
    success: pick('success', 'primary'),
    danger: pick('danger', 'error', 'primary'),
    warning: pick('warning', 'accent', 'primary'),
    info: pick('info', 'primary'),
    disabled: pick('disabled', 'border', 'textMuted'),
    overlay: pick('overlay', 'black'),
    /** Card and chip outlines: the text color for a bold look, the theme's border for a calm one. */
    outline: LOOK.strongOutline ? pick('text', 'black') : pick('border', 'divider', 'textMuted'),
  },
  /** The visual personality from config.ts ui (see look.ts). */
  look: LOOK,
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 40, ...(t.spacing || {}) },
  radius: (() => {
    const r = { sm: 8, md: 12, lg: 16, xl: 24, full: 9999, ...(t.borderRadius || {}) };
    const custom = AI_CONFIG.ui?.radius;
    if (typeof custom === 'number') return { ...r, md: custom, lg: custom, xl: Math.max(custom, r.sm) };
    return r;
  })(),
  font: {
    xs: 11, sm: 12, md: 14, lg: 16, xl: 18, xxl: 20, heading: 24, display: 28,
    ...((t.typography && t.typography.fontSize) || {}),
  },
  weight: {
    regular: '400', medium: '500', semibold: '600', bold: '700', heavy: '800',
    ...(t.typography && t.typography.fontWeight
      ? { regular: t.typography.fontWeight.normal || '400', medium: t.typography.fontWeight.medium || '500', semibold: t.typography.fontWeight.semibold || '600', bold: t.typography.fontWeight.bold || '700', heavy: t.typography.fontWeight.extrabold || '800' }
      : {}),
  } as Record<'regular' | 'medium' | 'semibold' | 'bold' | 'heavy', any>,
  border: 1,
  heading: AI_CONFIG.ui?.headingFontFamily,
  shadow: (t.elevation && t.elevation.sm) || {},
  shadowLg: (t.elevation && t.elevation.md) || {},
  tabular: Platform.OS === 'web' ? {} : { fontVariant: ['tabular-nums'] as any },
  /** Monospace for code blocks. */
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string,
  /** Answer text: about 17 px with a generous line height. */
  body: { fontSize: 16.5, lineHeight: 25 },
};

// Haptics on key actions; silent where the phone has none.
function run(fn: () => any) {
  try {
    const p = fn();
    if (p && typeof p.catch === 'function') p.catch(() => undefined);
  } catch {
    /* no haptics on this device */
  }
}
export const haptic = {
  select: () => run(() => Haptics.selectionAsync()),
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  soft: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft || Haptics.ImpactFeedbackStyle.Light)),
};
