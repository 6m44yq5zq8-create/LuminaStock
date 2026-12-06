import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  FolderInput,
  FolderOpen,
  Globe,
  HardDrive,
  LayoutGrid,
  Monitor,
  Moon,
  PieChart,
  Play,
  Sun,
  X,
} from 'lucide-react';
import type {
  AppearanceMode,
  AppSettings,
  ColorScheme,
  LanguageCode,
  PortfolioCurrency,
  StorageLocationInfo,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { LANGUAGES } from '../i18n/translations';
import { AnimatedModal, GlassPill } from './LiquidGlass';

const BASE_CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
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
  storageInfo,
  t,
  onUpdateSettings,
  onOpenStorageFolder,
  onChangeStorageFolder,
  onFinish,
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const totalSteps = 4;

  const handleCloseComplete = () => {
    onFinish();
  };

  return (
    <AnimatedModal
      open={open}
      onClose={handleCloseComplete}
      menuId="modal-onboarding"
      cardClassName="w-full max-w-[590px] max-h-[88vh] flex flex-col rounded-[26px] p-6 gap-5 overflow-hidden"
    >
      {/* Top Bar: Progress Dots + Step Counter + Close */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] glass-tile flex items-center justify-center shrink-0">
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 text-[var(--accent)]">
              <rect x="3" y="11" width="2.6" height="5.5" rx="0.8" fill="currentColor" opacity="0.45" />
              <rect x="8.7" y="7.5" width="2.6" height="9" rx="0.8" fill="currentColor" opacity="0.72" />
              <rect x="14.4" y="3.5" width="2.6" height="13" rx="0.8" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] leading-tight">
              {t.welcomeGuide}
            </h2>
            <div className="flex items-center gap-1.5 mt-1">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    idx === step
                      ? 'w-6 bg-[var(--accent)]'
                      : idx < step
                      ? 'w-2.5 bg-[var(--accent)] opacity-50'
                      : 'w-2.5 bg-[var(--glass-subtle-border)]'
                  }`}
                />
              ))}
              <span className="ml-1 font-num text-[10px] text-[var(--text-muted)]">
                {step + 1} / {totalSteps}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCloseComplete}
          className="liquid-pill w-8 h-8 p-0 shrink-0"
          aria-label={t.onboardingSkip}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Step Content */}
      <div className="flex-1 min-h-[260px] overflow-y-auto pr-0.5">
        {step === 0 && (
          <div key="ob-0" className="flex flex-col gap-4 animate-tab-in">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[var(--accent)]" />
                <span>{t.onboardStep1Title}</span>
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                {t.onboardStep1Desc}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">{t.language}</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {LANGUAGES.map((lang) => (
                  <GlassPill
                    key={lang.code}
                    size="xs"
                    active={settings.language === lang.code}
                    onClick={() => onUpdateSettings({ language: lang.code as LanguageCode })}
                    className="justify-between px-2.5 py-1.5 rounded-xl"
                  >
                    <span className="truncate">{lang.nativeName}</span>
                    {settings.language === lang.code && (
                      <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />
                    )}
                  </GlassPill>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                {t.colorConvention}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    { id: 'cn', label: t.colorCN },
                    { id: 'us', label: t.colorUS },
                  ] as Array<{ id: ColorScheme; label: string }>
                ).map((cs) => (
                  <GlassPill
                    key={cs.id}
                    size="sm"
                    active={settings.colorScheme === cs.id}
                    onClick={() => onUpdateSettings({ colorScheme: cs.id })}
                    className="justify-between px-3 py-2 rounded-xl"
                  >
                    <span className="truncate text-xs">{cs.label}</span>
                    {settings.colorScheme === cs.id && (
                      <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    )}
                  </GlassPill>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div key="ob-1" className="flex flex-col gap-3.5 animate-tab-in">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--accent)]" />
                <span>{t.onboardStep2Title}</span>
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                {t.onboardStep2Desc}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="rounded-[16px] glass-tile p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.onboardFeatChartsTitle}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                    {t.onboardFeatChartsDesc}
                  </div>
                </div>
              </div>

              <div className="rounded-[16px] glass-tile p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.onboardFeatSplitTitle}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                    {t.onboardFeatSplitDesc}
                  </div>
                </div>
              </div>

              <div className="rounded-[16px] glass-tile p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl glass-tile flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.onboardFeatReplayTitle}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                    {t.onboardFeatReplayDesc}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="ob-2" className="flex flex-col gap-4 animate-tab-in">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <PieChart className="w-4 h-4 text-[var(--accent)]" />
                <span>{t.onboardStep3Title}</span>
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                {t.onboardStep3Desc}
              </p>
            </div>

            <div className="rounded-[16px] glass-tile p-3.5 flex flex-col gap-2.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">{t.baseCurrency}</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {BASE_CURRENCIES.map((curr) => (
                  <GlassPill
                    key={curr}
                    size="sm"
                    active={settings.baseCurrency === curr}
                    onClick={() => onUpdateSettings({ baseCurrency: curr })}
                    className="rounded-xl py-2 font-num text-xs"
                  >
                    {curr}
                  </GlassPill>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
              <div className="rounded-[14px] glass-tile px-3.5 py-2.5 text-[var(--text-secondary)]">
                <div className="font-semibold text-[var(--text-primary)]">{t.portfolioXray}</div>
                <div className="mt-0.5 opacity-85">Alpha · HHI · Rebalancer · Correlation</div>
              </div>
              <div className="rounded-[14px] glass-tile px-3.5 py-2.5 text-[var(--text-secondary)]">
                <div className="font-semibold text-[var(--text-primary)]">{t.brokerSync}</div>
                <div className="mt-0.5 opacity-85">CSV / XLS · IBKR Flex · Alpaca · MiniQMT</div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div key="ob-3" className="flex flex-col gap-4 animate-tab-in">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[var(--accent)]" />
                <span>{t.onboardStep4Title}</span>
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] mt-1 m-0">
                {t.onboardStep4Desc}
              </p>
            </div>

            {/* Data Storage Directory Quick Setup */}
            <div className="rounded-[16px] glass-tile p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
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
              <div className="px-3 py-1.5 rounded-xl glass-tile font-num text-[11px] text-[var(--text-secondary)] truncate">
                {storageInfo?.currentPath || '—'}
              </div>
            </div>

            {/* Appearance Quick Toggle */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">{t.appearance}</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'system', label: t.appearances.system, Icon: Monitor },
                    { id: 'light', label: t.appearances.light, Icon: Sun },
                    { id: 'dark', label: t.appearances.dark, Icon: Moon },
                  ] as Array<{ id: AppearanceMode; label: string; Icon: typeof Sun }>
                ).map(({ id, label, Icon }) => (
                  <GlassPill
                    key={id}
                    size="sm"
                    active={settings.appearance === id}
                    onClick={() => onUpdateSettings({ appearance: id })}
                    className="rounded-xl py-2"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="text-xs">{label}</span>
                  </GlassPill>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-glass-divider shrink-0">
        <button
          type="button"
          onClick={handleCloseComplete}
          className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1 rounded-lg cursor-pointer transition-colors"
        >
          {t.onboardingSkip}
        </button>

        <div className="flex items-center gap-2">
          {step > 0 && (
            <GlassPill size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.onboardingBack}</span>
            </GlassPill>
          )}

          {step < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all hover:brightness-110"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <span>{t.onboardingNext}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCloseComplete}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer bg-emerald-500 text-white hover:bg-emerald-600 transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t.onboardingStart}</span>
            </button>
          )}
        </div>
      </div>
    </AnimatedModal>
  );
};
