// AI assistant kit: the visual personality from config.ts ui.personality and ui.accent, as numbers the screens and
// blocks apply to theme colors (an energetic study app and a calm wellness helper must not look the same). Pure logic.
import type { AccentLevel, Personality } from './types';

export interface Look {
  personality: Personality;
  accent: AccentLevel;
  /** Hero and ask card: a soft wash of the primary color, or a solid primary block. */
  heroFill: 'tint' | 'solid';
  /** Opacity of primary washes (chips, icon discs, the person's bubbles). */
  tint: number;
  /** Outline width of cards, chips and buttons. */
  border: number;
  /** Outlines in the text color (bold) or the theme's border color (calm). */
  strongOutline: boolean;
  /** Offset of a solid shadow block behind the hero (ask) card only, so a bold home stays tidy (0 = the theme's soft shadow). */
  hardShadow: number;
  headingWeight: 'bold' | 'heavy';
  /** Multiplier on the display font size for block headings. */
  headingScale: number;
  letterSpacing: number;
}

export function lookFor(ui?: { personality?: string; accent?: string } | null): Look {
  const personality: Personality = ui?.personality === 'bold' ? 'bold' : 'calm';
  const accent: AccentLevel = ui?.accent === 'strong' || ui?.accent === 'soft' ? ui.accent : personality === 'bold' ? 'strong' : 'soft';
  const strong = accent === 'strong';
  if (personality === 'bold') {
    return {
      personality, accent, heroFill: strong ? 'solid' : 'tint', tint: strong ? 0.26 : 0.16, border: 2, strongOutline: true,
      hardShadow: 4, headingWeight: 'heavy', headingScale: 1.1, letterSpacing: -0.6,
    };
  }
  return {
    personality, accent, heroFill: strong ? 'solid' : 'tint', tint: strong ? 0.2 : 0.1, border: 1, strongOutline: false,
    hardShadow: 0, headingWeight: 'bold', headingScale: 1, letterSpacing: -0.3,
  };
}
