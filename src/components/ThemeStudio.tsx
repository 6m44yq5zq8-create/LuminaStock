import React, { useEffect, useState } from 'react';
import { Check, Monitor, Moon, Sun, TrendingUp } from 'lucide-react';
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
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';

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

  const appearanceIndicator = useSlidingIndicator(appearance, [t.appearances]);
  const groupIndicator = useSlidingIndicator(groupTab, [t.themeGroupSystem, t.themeGroupVivid]);
  const glassIndicator = useSlidingIndicator(glassMaterial, [t.glassMaterials]);

  return (
    <div className={`flex flex-col ${isCompact ? 'gap-3' : 'gap-4'}`}>
      {/* 1. Appearance Switch (Follow System / Light / Dark) */}
      <div>
        <div className="flex items-center justify-between px-0.5 mb-1.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t.appearance}
          </span>
          {appearance === 'system' && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)] animate-fade-scale">
              {resolvedLabel}
            </span>
          )}
        </div>

        <div ref={appearanceIndicator.containerRef} className="relative grid grid-cols-3 gap-1 p-1 rounded-full glass-tile">
          <div
            aria-hidden="true"
            className="sliding-pill-indicator liquid-pill-active"
            data-animate={appearanceIndicator.animate ? 'true' : 'false'}
            style={appearanceIndicator.indicatorStyle}
          />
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
                ref={appearanceIndicator.registerItem(opt.id)}
                type="button"
                onClick={() => onChangeAppearance(opt.id)}
                className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[11px] font-medium transition-all duration-150 active:scale-95 cursor-pointer ${
                  active
                    ? appearanceIndicator.ready
                      ? 'text-[var(--text-primary)] font-semibold'
                      : 'liquid-pill-active text-[var(--text-primary)]'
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
          <div ref={groupIndicator.containerRef} className="relative inline-flex items-center p-0.5 rounded-full glass-tile text-[10.5px]">
            <div
              aria-hidden="true"
              className="sliding-pill-indicator liquid-pill-active"
              data-animate={groupIndicator.animate ? 'true' : 'false'}
              style={groupIndicator.indicatorStyle}
            />
            <button
              ref={groupIndicator.registerItem('system')}
              type="button"
              onClick={() => setGroupTab('system')}
              className={`relative z-10 px-2.5 py-0.5 rounded-full font-medium transition-all duration-150 active:scale-95 cursor-pointer whitespace-nowrap ${
                groupTab === 'system'
                  ? groupIndicator.ready
                    ? 'text-[var(--text-primary)]'
                    : 'liquid-pill-active text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.themeGroupSystem}
            </button>
            <button
              ref={groupIndicator.registerItem('vivid')}
              type="button"
              onClick={() => setGroupTab('vivid')}
              className={`relative z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium transition-all duration-150 active:scale-95 cursor-pointer whitespace-nowrap ${
                groupTab === 'vivid'
                  ? groupIndicator.ready
                    ? 'text-[var(--text-primary)]'
                    : 'liquid-pill-active text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{t.themeGroupVivid}</span>
            </button>
          </div>
        </div>

        <div
          key={groupTab}
          className={`grid gap-1.5 animate-tab-in ${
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
                className={`group flex items-center gap-2.5 p-2 rounded-[14px] border text-left transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                  active
                    ? 'liquid-pill-active border-[var(--accent-border)]'
                    : 'glass-tile hover:bg-[var(--glass-bg-hover)]'
                }`}
              >
                {/* Miniature Liquid Glass Preview Card */}
                <div
                  className="relative w-8 h-6 rounded-[7px] shrink-0 overflow-hidden border shadow-inner transition-transform duration-200 group-hover:scale-105"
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
                {active && <Check className="w-3 h-3 text-[var(--accent)] shrink-0 animate-fade-scale" />}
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
                  className={`relative flex items-center justify-center rounded-full transition-transform duration-150 active:scale-90 cursor-pointer ${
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
                        className="w-1.5 h-1.5 rounded-full shadow-sm animate-fade-scale"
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
          <div ref={glassIndicator.containerRef} className="relative grid grid-cols-3 gap-0.5 p-0.5 rounded-full glass-tile min-w-[168px]">
            <div
              aria-hidden="true"
              className="sliding-pill-indicator liquid-pill-active"
              data-animate={glassIndicator.animate ? 'true' : 'false'}
              style={glassIndicator.indicatorStyle}
            />
            {GLASS_LEVELS.map((lv) => {
              const active = glassMaterial === lv;
              return (
                <button
                  key={lv}
                  ref={glassIndicator.registerItem(lv)}
                  type="button"
                  onClick={() => onChangeGlassMaterial(lv)}
                  className={`relative z-10 py-1 px-2.5 rounded-full text-[10.5px] font-medium transition-all duration-150 active:scale-95 cursor-pointer truncate ${
                    active
                      ? glassIndicator.ready
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'liquid-pill-active text-[var(--text-primary)]'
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
