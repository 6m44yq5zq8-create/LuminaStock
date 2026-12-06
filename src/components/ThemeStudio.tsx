import React, { useEffect, useState } from 'react';
import { Check, Monitor, Moon, Sparkles, Sun, TrendingUp } from 'lucide-react';
import type {
  AccentPreset,
  AppearanceMode,
  ColorScheme,
  GlassMaterial,
  GlassTheme,
  ResolvedAppearance,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { ACCENT_PRESETS, getThemeMeta, THEMES } from '../theme/themes';

interface ThemeStudioProps {
  variant: 'popover' | 'modal';
  appearance: AppearanceMode;
  resolvedMode: ResolvedAppearance;
  theme: GlassTheme;
  glassMaterial: GlassMaterial;
  accentPreset: AccentPreset;
  colorScheme: ColorScheme;
  t: FullTranslationDict;
  onChangeAppearance: (mode: AppearanceMode) => void;
  onChangeTheme: (theme: GlassTheme) => void;
  onChangeGlassMaterial: (material: GlassMaterial) => void;
  onChangeAccentPreset: (accent: AccentPreset) => void;
  onChangeColorScheme: (scheme: ColorScheme) => void;
}

const GLASS_LEVELS: GlassMaterial[] = ['clear', 'balanced', 'frosted'];

export const ThemeStudio: React.FC<ThemeStudioProps> = ({
  variant,
  appearance,
  resolvedMode,
  theme,
  glassMaterial,
  accentPreset,
  colorScheme,
  t,
  onChangeAppearance,
  onChangeTheme,
  onChangeGlassMaterial,
  onChangeAccentPreset,
  onChangeColorScheme,
}) => {
  const activeGroup = getThemeMeta(theme).group;
  const [groupTab, setGroupTab] = useState<'system' | 'vivid'>(activeGroup);

  useEffect(() => {
    setGroupTab(activeGroup);
  }, [activeGroup]);

  const systemThemes = THEMES.filter((x) => x.group === 'system');
  const vividThemes = THEMES.filter((x) => x.group === 'vivid');
  const visibleThemes = groupTab === 'system' ? systemThemes : vividThemes;
  const isCompact = variant === 'popover';

  const resolvedLabel =
    resolvedMode === 'light' ? t.appearances.light : t.appearances.dark;

  return (
    <div className={`flex flex-col ${isCompact ? 'gap-3' : 'gap-4'}`}>
      {/* 1. Appearance Switch (Follow System / Light / Dark) */}
      <div>
        <div className="flex items-center justify-between px-0.5 mb-1.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t.appearance}
          </span>
          {appearance === 'system' && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              {resolvedLabel}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-full glass-tile">
          {(
            [
              { id: 'system', icon: Monitor, label: t.appearances.system },
              { id: 'light', icon: Sun, label: t.appearances.light },
              { id: 'dark', icon: Moon, label: t.appearances.dark },
            ] as Array<{ id: AppearanceMode; icon: typeof Monitor; label: string }>
          ).map((opt) => {
            const Icon = opt.icon;
            const active = appearance === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAppearance(opt.id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Backdrop Gallery with Category Switch */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 mb-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t.theme}
          </span>
          <div className="inline-flex items-center p-0.5 rounded-full glass-tile text-[10.5px]">
            <button
              type="button"
              onClick={() => setGroupTab('system')}
              className={`px-2.5 py-0.5 rounded-full font-medium transition-all cursor-pointer whitespace-nowrap ${
                groupTab === 'system'
                  ? 'liquid-pill-active text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.themeGroupSystem}
            </button>
            <button
              type="button"
              onClick={() => setGroupTab('vivid')}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium transition-all cursor-pointer whitespace-nowrap ${
                groupTab === 'vivid'
                  ? 'liquid-pill-active text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
              <span>{t.themeGroupVivid}</span>
            </button>
          </div>
        </div>

        <div
          className={`grid gap-1.5 ${
            isCompact ? 'grid-cols-2' : groupTab === 'system' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
          }`}
        >
          {visibleThemes.map((th) => {
            const active = theme === th.id;
            const swatch = resolvedMode === 'light' ? th.swatchLight : th.swatchDark;
            const naturalAccent = resolvedMode === 'light' ? th.accentLight : th.accentDark;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => onChangeTheme(th.id)}
                className={`group flex items-center gap-2.5 p-2 rounded-[14px] border text-left transition-all cursor-pointer ${
                  active
                    ? 'liquid-pill-active border-[var(--accent-border)]'
                    : 'glass-tile hover:bg-[var(--glass-bg-hover)]'
                }`}
              >
                {/* Miniature Liquid Glass Preview Card */}
                <div
                  className="relative w-8 h-6 rounded-[7px] shrink-0 overflow-hidden border shadow-inner transition-transform group-hover:scale-105"
                  style={{
                    background: swatch,
                    borderColor:
                      resolvedMode === 'light'
                        ? 'rgba(15, 23, 42, 0.14)'
                        : 'rgba(255, 255, 255, 0.20)',
                  }}
                >
                  <div
                    className="absolute inset-x-1 bottom-1 h-2 rounded-[3px] backdrop-blur-sm border"
                    style={{
                      background:
                        resolvedMode === 'light'
                          ? 'rgba(255, 255, 255, 0.65)'
                          : 'rgba(18, 22, 31, 0.62)',
                      borderColor:
                        resolvedMode === 'light'
                          ? 'rgba(255, 255, 255, 0.85)'
                          : 'rgba(255, 255, 255, 0.16)',
                    }}
                  />
                  <span
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                    style={{ background: naturalAccent }}
                  />
                </div>

                <span className="text-[11.5px] font-medium text-[var(--text-primary)] truncate flex-1">
                  {t.themes[th.id]}
                </span>
                {active && <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Accent Color Override + Glass Material Surface (crisp horizontal controls) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
            {t.accentColor}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {ACCENT_PRESETS.map((ap) => {
              const active = accentPreset === ap.id;
              const chipBg =
                ap.id === 'auto'
                  ? getThemeMeta(theme)[resolvedMode === 'light' ? 'accentLight' : 'accentDark']
                  : resolvedMode === 'light'
                  ? ap.light
                  : ap.dark;
              return (
                <button
                  key={ap.id}
                  type="button"
                  onClick={() => onChangeAccentPreset(ap.id)}
                  title={ap.id === 'auto' ? t.accentAuto : ap.id}
                  className={`relative flex items-center justify-center rounded-full transition-transform cursor-pointer ${
                    ap.id === 'auto'
                      ? 'px-2 h-5 text-[10px] font-medium glass-tile'
                      : 'w-5 h-5 hover:scale-110'
                  } ${active ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-transparent' : ''}`}
                  style={
                    ap.id === 'auto'
                      ? active
                        ? { borderColor: 'var(--accent-border)', color: 'var(--text-primary)' }
                        : { color: 'var(--text-secondary)' }
                      : { background: chipBg }
                  }
                >
                  {ap.id === 'auto' ? (
                    <span>{t.accentAuto}</span>
                  ) : (
                    active && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shadow-sm"
                        style={{ backgroundColor: 'var(--accent-fg)' }}
                      />
                    )
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
            {t.glassMaterial}
          </span>
          <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-full glass-tile min-w-[168px]">
            {GLASS_LEVELS.map((lv) => {
              const active = glassMaterial === lv;
              return (
                <button
                  key={lv}
                  type="button"
                  onClick={() => onChangeGlassMaterial(lv)}
                  className={`py-1 px-2.5 rounded-full text-[10.5px] font-medium transition-all cursor-pointer truncate ${
                    active
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.glassMaterials[lv]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Market Up / Down Color Convention */}
      <div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-0.5 mb-1.5">
          <TrendingUp className="w-3 h-3" />
          <span>{t.colorConvention}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'us', label: t.colorUS, up: '#16a34a', down: '#dc2626' },
              { id: 'cn', label: t.colorCN, up: '#dc2626', down: '#16a34a' },
            ] as Array<{ id: ColorScheme; label: string; up: string; down: string }>
          ).map((opt) => {
            const active = colorScheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeColorScheme(opt.id)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'liquid-pill-active border-[var(--accent-border)] text-[var(--text-primary)]'
                    : 'glass-tile text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)]'
                }`}
              >
                <span className="flex items-center gap-1 shrink-0">
                  <span className="w-2 h-2 rounded-full" style={{ background: opt.up }} />
                  <span className="w-2 h-2 rounded-full" style={{ background: opt.down }} />
                </span>
                <span className="text-[11px] font-medium truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
