import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Clock,
  FolderInput,
  FolderOpen,
  Globe,
  HardDrive,
  LayoutGrid,
  Monitor,
  Moon,
  PieChart,
  Play,
  Star,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AppearanceMode,
  AppSettings,
  ColorScheme,
  LanguageCode,
  PortfolioCurrency,
  ResolvedAppearance,
  StorageLocationInfo,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { LANGUAGES } from '../i18n/translations';
import { announceMenuOpen, subscribeMenuOpen } from '../utils/menuCoordinator';
import { GlassPill } from './LiquidGlass';

const BASE_CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];

type Placement = 'bottom' | 'top' | 'right' | 'left';

interface TourStepConfig {
  selector: string;
  fallbackSelector?: string;
  preferredPlacement: Placement;
  padding: number;
  radius: number;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    selector: '[data-tour="omnibar"]',
    preferredPlacement: 'bottom',
    padding: 6,
    radius: 999,
  },
  {
    selector: '[data-tour="stock-hero"]',
    preferredPlacement: 'bottom',
    padding: 6,
    radius: 20,
  },
  {
    selector: '[data-tour="chart-tools"]',
    preferredPlacement: 'bottom',
    padding: 8,
    radius: 16,
  },
  {
    selector: '[data-tour="watchlist-views"]',
    fallbackSelector: '[data-tour="sidebar-toggle"]',
    preferredPlacement: 'right',
    padding: 8,
    radius: 14,
  },
  {
    selector: '[data-tour="topbar-tools"]',
    preferredPlacement: 'bottom',
    padding: 6,
    radius: 999,
  },
];

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
  radius: number;
  usedFallback?: boolean;
}

interface CardPos {
  top: number;
  left: number;
  width: number;
  caretSide: Placement | null;
  caretOffset: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeCoachmarkLayout(
  spot: SpotRect | null,
  cardW: number,
  cardH: number,
  vw: number,
  vh: number,
  preferred: Placement
): CardPos {
  const MARGIN = 14;
  const GAP = 14;
  const width = Math.min(cardW, vw - MARGIN * 2);

  if (!spot) {
    return {
      top: clamp((vh - cardH) / 2, MARGIN, vh - cardH - MARGIN),
      left: clamp((vw - width) / 2, MARGIN, vw - width - MARGIN),
      width,
      caretSide: null,
      caretOffset: 0,
    };
  }

  const cx = spot.left + spot.width / 2;
  const cy = spot.top + spot.height / 2;

  const spaceBelow = vh - (spot.bottom + GAP) - MARGIN;
  const spaceAbove = spot.top - GAP - MARGIN;
  const spaceRight = vw - (spot.right + GAP) - MARGIN;
  const spaceLeft = spot.left - GAP - MARGIN;

  let chosen: Placement = preferred;
  if (preferred === 'right') {
    if (spaceRight >= width && vh >= cardH + MARGIN * 2) chosen = 'right';
    else if (spaceBelow >= cardH) chosen = 'bottom';
    else if (spaceLeft >= width) chosen = 'left';
    else chosen = 'top';
  } else if (preferred === 'left') {
    if (spaceLeft >= width) chosen = 'left';
    else if (spaceBelow >= cardH) chosen = 'bottom';
    else chosen = 'right';
  } else if (preferred === 'bottom') {
    if (spaceBelow >= cardH) chosen = 'bottom';
    else if (spaceAbove >= cardH) chosen = 'top';
    else chosen = spaceBelow >= spaceAbove ? 'bottom' : 'top';
  } else {
    if (spaceAbove >= cardH) chosen = 'top';
    else chosen = 'bottom';
  }

  if (chosen === 'right') {
    const left = clamp(spot.right + GAP, MARGIN, vw - width - MARGIN);
    const top = clamp(cy - cardH * 0.16, MARGIN, vh - cardH - MARGIN);
    return {
      top,
      left,
      width,
      caretSide: 'left',
      caretOffset: clamp(cy - top, 20, cardH - 20),
    };
  }

  if (chosen === 'left') {
    const left = clamp(spot.left - GAP - width, MARGIN, vw - width - MARGIN);
    const top = clamp(cy - cardH * 0.16, MARGIN, vh - cardH - MARGIN);
    return {
      top,
      left,
      width,
      caretSide: 'right',
      caretOffset: clamp(cy - top, 20, cardH - 20),
    };
  }

  if (chosen === 'top') {
    const top = clamp(spot.top - GAP - cardH, MARGIN, vh - cardH - MARGIN);
    const left = clamp(cx - width / 2, MARGIN, vw - width - MARGIN);
    return {
      top,
      left,
      width,
      caretSide: 'bottom',
      caretOffset: clamp(cx - left, 20, width - 20),
    };
  }

  const top = clamp(spot.bottom + GAP, MARGIN, vh - cardH - MARGIN);
  const left = clamp(cx - width / 2, MARGIN, vw - width - MARGIN);
  const overlapsSpot = top < spot.bottom + 4;
  return {
    top,
    left,
    width,
    caretSide: overlapsSpot ? null : 'top',
    caretOffset: clamp(cx - left, 18, width - 18),
  };
}

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  resolvedMode: ResolvedAppearance;
  storageInfo: StorageLocationInfo | null;
  t: FullTranslationDict;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenStorageFolder: () => void;
  onChangeStorageFolder: () => void;
  onFinish: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  settings,
  resolvedMode,
  storageInfo,
  t,
  onUpdateSettings,
  onOpenStorageFolder,
  onChangeStorageFolder,
  onFinish,
}) => {
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<SpotRect | null>(null);
  const [cardHeight, setCardHeight] = useState(330);
  const [viewport, setViewport] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));

  const cardRef = useRef<HTMLDivElement>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (open) {
      setStep(0);
      announceMenuOpen('modal-onboarding');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    return subscribeMenuOpen('modal-onboarding', () => onFinishRef.current());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onFinishRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const measureTarget = useCallback(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    const cfg = TOUR_STEPS[step];
    const findVisibleEl = (selector?: string): HTMLElement | null => {
      if (!selector) return null;
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return null;

      let cur: HTMLElement | null = el;
      while (cur && cur !== document.body) {
        if (cur.getAttribute('aria-hidden') === 'true') return null;
        const st = window.getComputedStyle(cur);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) {
          return null;
        }
        const cr = cur.getBoundingClientRect();
        if (cr.width < 8 || cr.height < 8) return null;
        cur = cur.parentElement;
      }

      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 12 || r.right <= 0 || r.left >= vw) return null;
      return el;
    };

    const primary = findVisibleEl(cfg.selector);
    const fallback = primary ? null : findVisibleEl(cfg.fallbackSelector);
    const el = primary || fallback;
    if (!el) {
      setSpot(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = cfg.padding;
    const top = Math.max(4, r.top - pad);
    const left = Math.max(4, r.left - pad);
    const right = Math.min(vw - 4, r.right + pad);
    const bottom = Math.min(vh - 4, r.bottom + pad);
    setSpot({
      top,
      left,
      width: Math.max(24, right - left),
      height: Math.max(24, bottom - top),
      right,
      bottom,
      radius: !primary ? 999 : Math.min(cfg.radius, (bottom - top) / 2 + 8),
      usedFallback: !primary,
    });

    if (cardRef.current) {
      setCardHeight(cardRef.current.offsetHeight);
    }
  }, [open, step]);

  useLayoutEffect(() => {
    if (!open) return;
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;

    const scheduleMeasure = () => {
      measureTarget();
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
      t1 = setTimeout(measureTarget, 90);
      t2 = setTimeout(measureTarget, 320);
    };

    scheduleMeasure();
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [open, step, settings.language, resolvedMode, measureTarget]);

  if (!open) return null;

  const totalSteps = TOUR_STEPS.length;
  const cfg = TOUR_STEPS[step];
  const desiredWidth = Math.min(484, viewport.w - 28);
  const pos = computeCoachmarkLayout(
    spot,
    desiredWidth,
    cardHeight,
    viewport.w,
    viewport.h,
    spot?.usedFallback ? 'bottom' : cfg.preferredPlacement
  );

  const dimBackdropColor =
    resolvedMode === 'dark' ? 'rgba(2, 6, 16, 0.62)' : 'rgba(15, 23, 42, 0.44)';

  return (
    <>
      <div
        className={`fixed inset-0 z-[51] animate-modal-backdrop-in ${
          spot ? 'bg-transparent' : 'backdrop-blur-[2px]'
        }`}
        style={spot ? undefined : { backgroundColor: dimBackdropColor }}
        aria-hidden="true"
      />

      {spot && (
        <div
          aria-hidden="true"
          className="fixed z-[52] pointer-events-none transition-spotlight animate-spotlight-ring"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            borderRadius: spot.radius,
            boxShadow: `0 0 0 9999px ${dimBackdropColor}`,
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.welcomeGuide}
        className="fixed z-[54] rounded-[22px] p-4 sm:p-5 liquid-popover transition-coachmark flex flex-col gap-3.5"
        style={{
          top: pos.top,
          left: pos.left,
          width: pos.width,
          maxHeight: Math.max(260, viewport.h - 28),
        }}
      >
        {pos.caretSide === 'top' && (
          <div
            aria-hidden="true"
            className="absolute -top-[6px] w-3 h-3 rotate-45 border-t border-l pointer-events-none"
            style={{
              left: pos.caretOffset - 6,
              background: 'var(--glass-dropdown-bg)',
              borderColor: 'var(--glass-border-side)',
            }}
          />
        )}
        {pos.caretSide === 'bottom' && (
          <div
            aria-hidden="true"
            className="absolute -bottom-[6px] w-3 h-3 rotate-45 border-b border-r pointer-events-none"
            style={{
              left: pos.caretOffset - 6,
              background: 'var(--glass-dropdown-bg)',
              borderColor: 'var(--glass-border-side)',
            }}
          />
        )}
        {pos.caretSide === 'left' && (
          <div
            aria-hidden="true"
            className="absolute -left-[6px] w-3 h-3 rotate-45 border-b border-l pointer-events-none"
            style={{
              top: pos.caretOffset - 6,
              background: 'var(--glass-dropdown-bg)',
              borderColor: 'var(--glass-border-side)',
            }}
          />
        )}
        {pos.caretSide === 'right' && (
          <div
            aria-hidden="true"
            className="absolute -right-[6px] w-3 h-3 rotate-45 border-t border-r pointer-events-none"
            style={{
              top: pos.caretOffset - 6,
              background: 'var(--glass-dropdown-bg)',
              borderColor: 'var(--glass-border-side)',
            }}
          />
        )}

        {/* Header: 5-Step Dots + Close */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    idx === step
                      ? 'w-5 bg-[var(--accent)]'
                      : idx < step
                      ? 'w-2.5 bg-[var(--accent)] opacity-50'
                      : 'w-2.5 bg-[var(--glass-subtle-border)]'
                  }`}
                />
              ))}
            </div>
            <span className="font-num text-[10.5px] font-semibold text-[var(--text-muted)]">
              {step + 1} / {totalSteps}
            </span>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="liquid-pill w-7 h-7 p-0 shrink-0"
            aria-label={t.onboardingSkip}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Body */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          {/* Step 1: Search & Conventions */}
          {step === 0 && (
            <div key="ob-0" className="flex flex-col gap-3 animate-tab-in">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{t.onboardStep1Title}</span>
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                  {t.onboardStep1Desc}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                  {t.language}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGES.map((lang) => (
                    <GlassPill
                      key={lang.code}
                      size="xs"
                      active={settings.language === lang.code}
                      onClick={() => onUpdateSettings({ language: lang.code as LanguageCode })}
                      className="px-2.5 py-1 rounded-xl gap-1"
                    >
                      <span>{lang.nativeName}</span>
                      {settings.language === lang.code && (
                        <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />
                      )}
                    </GlassPill>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                  {t.colorConvention}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'cn', label: t.colorCN },
                      { id: 'us', label: t.colorUS },
                    ] as Array<{ id: ColorScheme; label: string }>
                  ).map((cs) => (
                    <GlassPill
                      key={cs.id}
                      size="xs"
                      active={settings.colorScheme === cs.id}
                      onClick={() => onUpdateSettings({ colorScheme: cs.id })}
                      className="justify-between px-2.5 py-1.5 rounded-xl"
                    >
                      <span className="truncate text-[11px]">{cs.label}</span>
                      {settings.colorScheme === cs.id && (
                        <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />
                      )}
                    </GlassPill>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Live Quote Header, Market Clock & Alerts/Position */}
          {step === 1 && (
            <div key="ob-1" className="flex flex-col gap-2.5 animate-tab-in">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{t.onboardHeroTitle}</span>
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                  {t.onboardHeroDesc}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardHeroClockTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardHeroClockDesc}
                    </div>
                  </div>
                </div>

                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <Bell className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardHeroAlertTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardHeroAlertDesc}
                    </div>
                  </div>
                </div>

                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <Star className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardHeroFavTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardHeroFavDesc}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Chart Styles, Quant, Split View & Replay */}
          {step === 2 && (
            <div key="ob-2" className="flex flex-col gap-2.5 animate-tab-in">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{t.onboardStep2Title}</span>
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                  {t.onboardStep2Desc}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <Activity className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardFeatChartsTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardFeatChartsDesc}
                    </div>
                  </div>
                </div>

                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardFeatSplitTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardFeatSplitDesc}
                    </div>
                  </div>
                </div>

                <div className="rounded-[14px] glass-tile px-3 py-2.5 flex items-start gap-2.5">
                  <Play className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {t.onboardFeatReplayTitle}
                    </div>
                    <div className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">
                      {t.onboardFeatReplayDesc}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Watchlist, Heatmap, Portfolio X-Ray & Broker Sync */}
          {step === 3 && (
            <div key="ob-3" className="flex flex-col gap-3 animate-tab-in">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{t.onboardStep3Title}</span>
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                  {t.onboardStep3Desc}
                </p>
              </div>

              <div className="rounded-[14px] glass-tile p-3 flex flex-col gap-2">
                <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                  {t.baseCurrency}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {BASE_CURRENCIES.map((curr) => (
                    <GlassPill
                      key={curr}
                      size="xs"
                      active={settings.baseCurrency === curr}
                      onClick={() => onUpdateSettings({ baseCurrency: curr })}
                      className="rounded-xl py-1.5 font-num text-[11px]"
                    >
                      {curr}
                    </GlassPill>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-[12px] glass-tile px-3 py-2.5 text-[var(--text-secondary)]">
                  <div className="font-semibold text-[var(--text-primary)]">{t.portfolioXray}</div>
                  <div className="mt-0.5 leading-relaxed opacity-85">{t.onboardPortfolioCardDesc}</div>
                </div>
                <div className="rounded-[12px] glass-tile px-3 py-2.5 text-[var(--text-secondary)]">
                  <div className="font-semibold text-[var(--text-primary)]">{t.brokerSync}</div>
                  <div className="mt-0.5 leading-relaxed opacity-85">{t.onboardBrokerCardDesc}</div>
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Desktop Companion, Storage Folder & Appearance */}
          {step === 4 && (
            <div key="ob-4" className="flex flex-col gap-3 animate-tab-in">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{t.onboardStep4Title}</span>
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                  {t.onboardStep4Desc}
                </p>
              </div>

              <div className="rounded-[14px] glass-tile p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                    {t.storageLocation}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <GlassPill size="xs" onClick={onOpenStorageFolder}>
                      <FolderOpen className="w-3 h-3" />
                      <span>{t.openDataFolder}</span>
                    </GlassPill>
                    <GlassPill size="xs" active onClick={onChangeStorageFolder}>
                      <FolderInput className="w-3 h-3" />
                      <span>{t.changeDataFolder}</span>
                    </GlassPill>
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded-xl glass-tile font-num text-[10.5px] text-[var(--text-secondary)] truncate">
                  {storageInfo?.currentPath || '—'}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                  {t.appearance}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'system', label: t.appearances.system, Icon: Monitor },
                      { id: 'light', label: t.appearances.light, Icon: Sun },
                      { id: 'dark', label: t.appearances.dark, Icon: Moon },
                    ] as Array<{ id: AppearanceMode; label: string; Icon: typeof Sun }>
                  ).map(({ id, label, Icon }) => (
                    <GlassPill
                      key={id}
                      size="xs"
                      active={settings.appearance === id}
                      onClick={() => onUpdateSettings({ appearance: id })}
                      className="rounded-xl py-1.5"
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="text-[11px]">{label}</span>
                    </GlassPill>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-glass-divider shrink-0">
          <button
            type="button"
            onClick={onFinish}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1 rounded-lg cursor-pointer transition-colors"
          >
            {t.onboardingSkip}
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <GlassPill size="xs" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ArrowLeft className="w-3 h-3" />
                <span>{t.onboardingBack}</span>
              </GlassPill>
            )}

            {step < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <span>{t.onboardingNext}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer bg-emerald-500 text-white hover:bg-emerald-600 transition-all"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t.onboardingStart}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
