import React from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { UpdateStatus } from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { AnimatedModal, GlassPill } from './LiquidGlass';

interface UpdateModalProps {
  open: boolean;
  status: UpdateStatus;
  t: FullTranslationDict;
  onClose: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ open, status, t, onClose }) => {
  const isChecking = status.stage === 'checking';
  const isDownloading = status.stage === 'downloading';
  const isDownloaded = status.stage === 'downloaded';
  const isAvailable = status.stage === 'available';

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-updater"
      cardClassName="w-full max-w-[500px] max-h-[84vh] flex flex-col rounded-[24px] p-5 gap-4 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-[11px] glass-tile flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">
            {t.softwareUpdates}
          </h2>
        </div>
        <button type="button" onClick={onClose} className="liquid-pill w-8 h-8 p-0 shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-0.5">
        {/* Version Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[16px] glass-tile px-3.5 py-2.5">
            <div className="text-[10.5px] text-[var(--text-muted)]">{t.currentVersion}</div>
            <div className="font-num text-base font-bold text-[var(--text-primary)] mt-0.5">
              v{status.currentVersion}
            </div>
          </div>

          <div className="rounded-[16px] glass-tile px-3.5 py-2.5">
            <div className="text-[10.5px] text-[var(--text-muted)]">{t.latestVersion}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-num text-base font-bold text-[var(--text-primary)]">
                {status.latestVersion ? `v${status.latestVersion}` : '—'}
              </span>
              {isAvailable && (
                <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold animate-fade-scale">
                  {t.updateAvailable}
                </span>
              )}
              {status.stage === 'up-to-date' && (
                <span className="text-[9.5px] px-1.5 py-0.5 rounded-full glass-tile text-emerald-500 font-semibold animate-fade-scale">
                  {t.upToDate}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Status Feedback */}
        {status.stage === 'unconfigured' && (
          <div className="rounded-[14px] px-3.5 py-2.5 glass-tile text-xs text-[var(--text-secondary)] animate-fade-scale">
            {t.updateUnconfigured}
          </div>
        )}

        {status.stage === 'error' && status.error && (
          <div className="rounded-[14px] px-3.5 py-2.5 bg-red-500/12 border border-red-500/25 text-xs text-red-500 animate-fade-scale">
            {status.error}
          </div>
        )}

        {/* Release Notes */}
        {(isAvailable || isDownloading || isDownloaded) && (
          <div className="rounded-[16px] glass-tile p-3.5 flex flex-col gap-2 animate-fade-scale">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {t.releaseNotesLabel} · {status.releaseName || `v${status.latestVersion}`}
              </span>
              {status.sha512Verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/12 text-emerald-500 border border-emerald-500/25">
                  <ShieldCheck className="w-3 h-3" />
                  {t.sha512VerifiedBadge}
                </span>
              )}
            </div>
            <div className="max-h-[150px] overflow-y-auto text-[11.5px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap pr-1">
              {status.releaseNotes?.trim() || t.noReleaseNotes}
            </div>
            {status.assetName && (
              <div className="text-[10.5px] font-num text-[var(--text-muted)] flex items-center justify-between pt-1.5 border-t border-glass-divider">
                <span className="truncate">{status.assetName}</span>
                <span>{formatBytes(status.assetSize)}</span>
              </div>
            )}
          </div>
        )}

        {/* Download Progress */}
        {(isDownloading || isDownloaded) && (
          <div className="rounded-[16px] glass-tile p-3.5 flex flex-col gap-2 animate-fade-scale">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                {isDownloaded ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[var(--accent)] animate-bounce" />
                )}
                {isDownloaded ? t.sha512VerifiedBadge : t.downloadingUpdate}
              </span>
              <span className="font-num font-semibold text-[var(--accent)]">
                {status.progressPercent ?? 0}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--glass-subtle)]">
              <div
                className="h-full rounded-full transition-[width] duration-200 ease-out"
                style={{
                  width: `${Math.min(100, Math.max(0, status.progressPercent ?? 0))}%`,
                  backgroundColor: isDownloaded ? '#10b981' : 'var(--accent)',
                }}
              />
            </div>

            <div className="flex items-center justify-between font-num text-[10.5px] text-[var(--text-muted)]">
              <span>
                {formatBytes(status.transferredBytes)} / {formatBytes(status.totalBytes)}
              </span>
              {isDownloading && status.bytesPerSecond ? (
                <span>{formatBytes(status.bytesPerSecond)}/s</span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 shrink-0">
        {status.releaseUrl ? (
          <GlassPill size="xs" onClick={() => api.openExternalUrl(status.releaseUrl!)}>
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.viewOnGithub}</span>
          </GlassPill>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          {isDownloading && (
            <GlassPill size="sm" onClick={() => api.cancelUpdateDownload()}>
              {t.cancelDownload}
            </GlassPill>
          )}

          {!isDownloading && !isAvailable && !isDownloaded && (
            <button
              type="button"
              disabled={isChecking}
              onClick={() => api.checkForUpdates()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              <span>{isChecking ? t.checkingUpdates : t.checkForUpdates}</span>
            </button>
          )}

          {isAvailable && status.downloadUrl && (
            <button
              type="button"
              onClick={() => api.downloadUpdate()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all hover:brightness-110"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.downloadUpdate}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {isAvailable && !status.downloadUrl && status.releaseUrl && (
            <button
              type="button"
              onClick={() => api.openExternalUrl(status.releaseUrl!)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all hover:brightness-110"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.viewOnGithub}</span>
            </button>
          )}

          {isDownloaded && (
            <button
              type="button"
              onClick={() => api.installUpdateAndRestart()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer bg-emerald-500 text-white hover:bg-emerald-600 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.installAndRestart}</span>
            </button>
          )}
        </div>
      </div>
    </AnimatedModal>
  );
};
