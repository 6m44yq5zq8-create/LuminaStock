import React from 'react';
import {
  ArrowUpCircle,
  Check,
  Compass,
  Database,
  Download,
  FolderInput,
  FolderOpen,
  Globe,
  HardDrive,
  Keyboard,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  DataSourceMode,
  LanguageCode,
  PortfolioCurrency,
  ResolvedAppearance,
  StorageLocationInfo,
  UpdateStatus,
} from '../../shared/types';
import { LANGUAGES } from '../i18n/translations';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { AnimatedModal, GlassPill } from './LiquidGlass';
import { ThemeStudio } from './ThemeStudio';

const REFRESH_OPTIONS = [0, 15, 30, 60];
const BASE_CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  resolvedMode: ResolvedAppearance;
  updateStatus?: UpdateStatus;
  storageInfo?: StorageLocationInfo | null;
  t: FullTranslationDict;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onOpenUpdater?: () => void;
  onOpenStorageFolder?: () => void;
  onChangeStorageFolder?: () => void;
  onResetStorageFolder?: () => void;
  onReplayOnboarding?: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onClose: () => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  desc?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, desc, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl glass-tile text-left transition-colors ${
      disabled ? 'opacity-45 cursor-not-allowed' : 'hover:bg-[var(--glass-bg-hover)] cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <div className="text-xs font-medium text-[var(--text-primary)]">{label}</div>
      {desc && <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">{desc}</div>}
    </div>
    <span
      className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 shrink-0 flex items-center ${
        checked ? 'bg-[var(--accent)]' : 'bg-slate-400/35'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
        style={{ backgroundColor: checked ? 'var(--accent-fg)' : '#ffffff' }}
      />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  resolvedMode,
  updateStatus,
  storageInfo,
  t,
  onUpdate,
  onOpenUpdater,
  onOpenStorageFolder,
  onChangeStorageFolder,
  onResetStorageFolder,
  onReplayOnboarding,
  onExportBackup,
  onImportBackup,
  onClose,
}) => {
  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-settings"
      cardClassName="w-full max-w-[680px] max-h-[88vh] overflow-y-auto rounded-[24px] p-6 flex flex-col gap-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings}</h2>
        <button
          type="button"
          onClick={onClose}
          className="liquid-pill w-8 h-8 p-0"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Unified Visual Studio: Appearance + Backdrops + Accent + Glass Surface + Market Colors */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>
            {t.appearance} · {t.theme}
          </span>
        </div>
        <ThemeStudio
          variant="modal"
          appearance={settings.appearance}
          resolvedMode={resolvedMode}
          theme={settings.theme}
          glassMaterial={settings.glassMaterial || 'balanced'}
          accentPreset={settings.accentPreset || 'auto'}
          colorScheme={settings.colorScheme}
          t={t}
          onChangeAppearance={(appearance) => onUpdate({ appearance })}
          onChangeTheme={(theme) => onUpdate({ theme })}
          onChangeGlassMaterial={(glassMaterial) => onUpdate({ glassMaterial })}
          onChangeAccentPreset={(accentPreset) => onUpdate({ accentPreset })}
          onChangeColorScheme={(colorScheme) => onUpdate({ colorScheme })}
        />
      </section>

      {/* Desktop & Silent Background Companion Controls */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{t.systemBehavior}</span>
          </div>
          <button
            type="button"
            onClick={() => api.windowQuitApp()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
          >
            <Power className="w-3 h-3" />
            <span>{t.quitCompletely}</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <ToggleSwitch
            checked={settings.closeToTray}
            onChange={(v) => onUpdate({ closeToTray: v })}
            label={t.closeToTray}
            desc={t.closeToTrayDesc}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <ToggleSwitch
              checked={settings.launchAtLogin}
              onChange={(v) =>
                onUpdate({ launchAtLogin: v, startMinimized: v ? settings.startMinimized : false })
              }
              label={t.launchAtLogin}
            />
            <ToggleSwitch
              checked={settings.startMinimized}
              disabled={!settings.launchAtLogin}
              onChange={(v) => onUpdate({ startMinimized: v })}
              label={t.startMinimized}
            />
          </div>
          <ToggleSwitch
            checked={settings.globalHotkeyEnabled}
            onChange={(v) => onUpdate({ globalHotkeyEnabled: v })}
            label={t.globalHotkeys}
          />
        </div>
      </section>

      {/* Language (10 global languages) */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{t.language}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {LANGUAGES.map((lang) => (
            <GlassPill
              key={lang.code}
              active={settings.language === lang.code}
              onClick={() => onUpdate({ language: lang.code as LanguageCode })}
              className="justify-between px-2.5 py-1.5 rounded-xl text-xs"
            >
              <span className="truncate">{lang.nativeName}</span>
              {settings.language === lang.code && (
                <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />
              )}
            </GlassPill>
          ))}
        </div>
      </section>

      {/* Data Feed, Base Currency, Auto Refresh & Backup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Database className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{t.apiProvider}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  { id: 'auto', label: t.providerAuto },
                  { id: 'yahoo', label: t.providerYahoo },
                  { id: 'eastmoney', label: t.providerEastmoney },
                ] as Array<{ id: DataSourceMode; label: string }>
              ).map((p) => (
                <GlassPill
                  key={p.id}
                  active={settings.dataSource === p.id}
                  onClick={() => onUpdate({ dataSource: p.id })}
                  className="justify-between px-3 py-1.5 rounded-xl"
                >
                  <span className="text-xs truncate">{p.label}</span>
                  {settings.dataSource === p.id && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  )}
                </GlassPill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <span className="font-num font-bold text-xs text-[var(--text-muted)]">$</span>
              <span>{t.baseCurrency}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BASE_CURRENCIES.map((curr) => (
                <GlassPill
                  key={curr}
                  active={settings.baseCurrency === curr}
                  onClick={() => onUpdate({ baseCurrency: curr })}
                  className="rounded-xl py-1.5 font-num text-xs"
                >
                  {curr}
                </GlassPill>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <RefreshCw className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{t.autoRefresh}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {REFRESH_OPTIONS.map((sec) => (
              <GlassPill
                key={sec}
                active={settings.refreshIntervalSec === sec}
                onClick={() => onUpdate({ refreshIntervalSec: sec })}
                className="rounded-xl py-1.5"
              >
                {sec === 0 ? t.refreshOff : `${t.refreshEvery} ${sec}${t.seconds}`}
              </GlassPill>
            ))}
          </div>

          <div className="pt-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <HardDrive className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{t.dataBackup}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <GlassPill size="xs" onClick={onExportBackup} className="rounded-xl py-1.5">
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportBackup}</span>
              </GlassPill>
              <GlassPill size="xs" onClick={onImportBackup} className="rounded-xl py-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.importBackup}</span>
              </GlassPill>
            </div>
          </div>
        </section>
      </div>

      {/* User Data Storage Location */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.storageLocation}</span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              {storageInfo?.isCustom ? t.customLocation : t.defaultLocation}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <GlassPill size="xs" onClick={() => onOpenStorageFolder?.()}>
              <FolderOpen className="w-3 h-3" />
              <span>{t.openDataFolder}</span>
            </GlassPill>
            <GlassPill size="xs" active onClick={() => onChangeStorageFolder?.()}>
              <FolderInput className="w-3 h-3" />
              <span>{t.changeDataFolder}</span>
            </GlassPill>
            {storageInfo?.isCustom && (
              <GlassPill size="xs" onClick={() => onResetStorageFolder?.()}>
                <RotateCcw className="w-3 h-3" />
                <span>{t.resetDataFolder}</span>
              </GlassPill>
            )}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.storageLocationDesc}</p>

        <div
          className="px-3 py-1.5 rounded-xl glass-tile font-num text-[11px] text-[var(--text-secondary)] truncate select-all"
          title={storageInfo?.currentPath || ''}
        >
          {storageInfo?.currentPath || '—'}
        </div>
      </section>

      {/* Clean Native Software Update Card */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <ArrowUpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.softwareUpdates}</span>
            <span className="font-num text-[10px] px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              v{updateStatus?.currentVersion || '1.0.0'}
            </span>
            {updateStatus?.stage === 'up-to-date' && (
              <span className="text-[10px] font-medium text-emerald-500 animate-fade-scale">
                {t.upToDate}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <GlassPill
              size="xs"
              active={updateStatus?.stage === 'available' || updateStatus?.stage === 'downloaded'}
              onClick={() => {
                if (
                  updateStatus?.stage === 'available' ||
                  updateStatus?.stage === 'downloaded' ||
                  updateStatus?.stage === 'downloading'
                ) {
                  onOpenUpdater?.();
                } else {
                  api.checkForUpdates().then((res) => {
                    if (res.stage === 'available' || res.stage === 'downloaded') {
                      onOpenUpdater?.();
                    }
                  });
                }
              }}
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  updateStatus?.stage === 'checking' ? 'animate-spin text-[var(--accent)]' : ''
                }`}
              />
              <span>
                {updateStatus?.stage === 'available' && updateStatus.latestVersion
                  ? `${t.updateAvailable} v${updateStatus.latestVersion}`
                  : updateStatus?.stage === 'downloaded'
                  ? t.installAndRestart
                  : t.checkForUpdates}
              </span>
            </GlassPill>
          </div>
        </div>

        <ToggleSwitch
          checked={settings.autoCheckUpdates !== false}
          onChange={(v) => onUpdate({ autoCheckUpdates: v })}
          label={t.autoCheckUpdates}
        />

        {updateStatus?.stage === 'unconfigured' && (
          <div className="text-[11px] text-[var(--text-muted)] px-0.5">{t.updateUnconfigured}</div>
        )}
        {updateStatus?.stage === 'error' && updateStatus.error && (
          <div className="text-[11px] text-red-500 px-0.5 animate-fade-scale">
            {updateStatus.error}
          </div>
        )}
      </section>

      {/* Shortcuts & Replay Welcome Guide */}
      <section className="pt-3 border-t border-glass-divider flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-medium">
            <Keyboard className="w-3.5 h-3.5" />
            <span>{t.keyboardShortcuts}</span>
          </div>
          {onReplayOnboarding && (
            <GlassPill size="xs" onClick={onReplayOnboarding}>
              <Compass className="w-3 h-3 text-[var(--accent)]" />
              <span>{t.replayGuide}</span>
            </GlassPill>
          )}
        </div>
        <div className="flex items-center gap-3 font-num flex-wrap">
          <span>Ctrl+K {t.shortcutSearch}</span>
          <span>Ctrl+B</span>
          <span>Ctrl+D {t.shortcutFavorite}</span>
          <span>Alt+Shift+S</span>
          <span>Alt+Shift+M</span>
        </div>
      </section>
    </AnimatedModal>
  );
};
