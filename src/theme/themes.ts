import type { AccentPreset, GlassTheme, ResolvedAppearance } from '../../shared/types';

export interface ThemeMeta {
  id: GlassTheme;
  group: 'system' | 'vivid';
  isVivid: boolean;
  swatchLight: string;
  swatchDark: string;
  accentLight: string;
  accentDark: string;
}

export interface AccentMeta {
  id: AccentPreset;
  light: string;
  dark: string;
}

export const ACCENT_PRESETS: AccentMeta[] = [
  { id: 'auto', light: '', dark: '' },
  { id: 'blue', light: '#0071e3', dark: '#4f9cf9' },
  { id: 'emerald', light: '#0f766e', dark: '#34d399' },
  { id: 'amber', light: '#b45309', dark: '#f59e0b' },
  { id: 'violet', light: '#6d28d9', dark: '#a78bfa' },
  { id: 'rose', light: '#be123c', dark: '#fb7185' },
  { id: 'slate', light: '#334155', dark: '#94a3b8' },
];

export const THEMES: ThemeMeta[] = [
  // Minimalist Gradient & System Themes
  {
    id: 'minimal-slate',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #f8fafc 0%, #e9eff6 55%, #dce5f0 100%)',
    swatchDark: 'linear-gradient(135deg, #10141c 0%, #171e2b 55%, #0c1017 100%)',
    accentLight: '#0071e3',
    accentDark: '#4f9cf9',
  },
  {
    id: 'system-graphite',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #f5f5f7 0%, #e8e8ed 55%, #dcdce2 100%)',
    swatchDark: 'linear-gradient(135deg, #141416 0%, #1e1e22 55%, #111113 100%)',
    accentLight: '#1d1d1f',
    accentDark: '#e5e5ea',
  },
  {
    id: 'system-nordic',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #f2f6fa 0%, #e1eaf3 55%, #d3e0ee 100%)',
    swatchDark: 'linear-gradient(135deg, #0d1624 0%, #152336 55%, #0a121e 100%)',
    accentLight: '#1d4ed8',
    accentDark: '#60a5fa',
  },
  {
    id: 'system-paper',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #faf7f2 0%, #f1eadf 55%, #e6dccd 100%)',
    swatchDark: 'linear-gradient(135deg, #181412 0%, #241d19 55%, #120f0d 100%)',
    accentLight: '#b45309',
    accentDark: '#e09f3e',
  },
  {
    id: 'system-sage',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #f3f7f4 0%, #e2ece6 55%, #d4e3da 100%)',
    swatchDark: 'linear-gradient(135deg, #0e1715 0%, #162420 55%, #0a1210 100%)',
    accentLight: '#0f766e',
    accentDark: '#34d399',
  },
  {
    id: 'system-midnight',
    group: 'system',
    isVivid: false,
    swatchLight: 'linear-gradient(135deg, #eff4fb 0%, #dde8f7 55%, #cddcf2 100%)',
    swatchDark: 'linear-gradient(135deg, #091020 0%, #111d38 55%, #070d1a 100%)',
    accentLight: '#1e40af',
    accentDark: '#60a5fa',
  },
  // Preserved Colorful Liquid Aurora Backgrounds
  {
    id: 'vivid-prism',
    group: 'vivid',
    isVivid: true,
    swatchLight: 'linear-gradient(135deg, #e0f2fe 0%, #c7d2fe 50%, #fbcfe8 100%)',
    swatchDark: 'linear-gradient(135deg, #0b1224 0%, #2563eb 50%, #9333ea 100%)',
    accentLight: '#2563eb',
    accentDark: '#38bdf8',
  },
  {
    id: 'vivid-aurora',
    group: 'vivid',
    isVivid: true,
    swatchLight: 'linear-gradient(135deg, #d1fae5 0%, #bae6fd 50%, #e9d5ff 100%)',
    swatchDark: 'linear-gradient(135deg, #04191c 0%, #0d9488 50%, #7c3aed 100%)',
    accentLight: '#0d9488',
    accentDark: '#2dd4bf',
  },
  {
    id: 'vivid-glacier',
    group: 'vivid',
    isVivid: true,
    swatchLight: 'linear-gradient(135deg, #e0f2fe 0%, #93c5fd 50%, #c4b5fd 100%)',
    swatchDark: 'linear-gradient(135deg, #0c192c 0%, #1d4ed8 50%, #4f46e5 100%)',
    accentLight: '#0284c7',
    accentDark: '#60a5fa',
  },
  {
    id: 'vivid-champagne',
    group: 'vivid',
    isVivid: true,
    swatchLight: 'linear-gradient(135deg, #ffedd5 0%, #fbcfe8 50%, #fef08a 100%)',
    swatchDark: 'linear-gradient(135deg, #20130f 0%, #b45309 50%, #9d174d 100%)',
    accentLight: '#c2410c',
    accentDark: '#f59e0b',
  },
];

export function getThemeMeta(id: GlassTheme): ThemeMeta {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function getThemeAccent(
  id: GlassTheme,
  mode: ResolvedAppearance,
  accentPreset: AccentPreset = 'auto'
): string {
  if (accentPreset && accentPreset !== 'auto') {
    const preset = ACCENT_PRESETS.find((a) => a.id === accentPreset);
    if (preset) return mode === 'light' ? preset.light : preset.dark;
  }
  const meta = getThemeMeta(id);
  return mode === 'light' ? meta.accentLight : meta.accentDark;
}
