import { app, net } from 'electron';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { UpdateStatus } from '../shared/types';

/**
 * Official release repository (`owner/repo` or GitHub URL).
 * Populate this once published on GitHub (alongside `package.json -> build.publish`)
 * so in-app update checking & installation activates automatically.
 */
export const OFFICIAL_GITHUB_REPO = '';

export interface GithubReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
}

interface GithubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GithubReleaseAsset[];
}

const PLACEHOLDER_OWNERS = new Set(['your-github-username', 'yourname', 'owner', 'example']);

/**
 * Normalizes a GitHub repository string (`owner/repo` or `https://github.com/owner/repo`)
 * and rejects placeholder values.
 */
export function normalizeGithubRepo(raw?: string): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  const urlMatch = cleaned.match(/^https?:\/\/(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i);
  if (urlMatch) {
    cleaned = urlMatch[1];
  }

  cleaned = cleaned.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned)) {
    return null;
  }

  const [owner] = cleaned.split('/');
  if (PLACEHOLDER_OWNERS.has(owner.toLowerCase())) {
    return null;
  }
  return cleaned;
}

/**
 * Compares two semver tags (`v1.2.3`, `1.2.3-beta.1`). Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (input: string) => {
    const clean = input.trim().replace(/^v/i, '');
    const dashIdx = clean.indexOf('-');
    const core = dashIdx >= 0 ? clean.slice(0, dashIdx) : clean;
    const pre = dashIdx >= 0 ? clean.slice(dashIdx + 1) : '';
    const nums = core
      .split('.')
      .slice(0, 3)
      .map((part) => {
        const m = part.match(/^\d+/);
        return m ? Number(m[0]) : 0;
      });
    while (nums.length < 3) nums.push(0);
    return { nums, pre };
  };

  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa.nums[i] > pb.nums[i]) return 1;
    if (pa.nums[i] < pb.nums[i]) return -1;
  }

  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  if (pa.pre === pb.pre) return 0;
  return pa.pre > pb.pre ? 1 : -1;
}

/**
 * Extracts base64 SHA-512 checksum from an electron-builder `latest.yml` manifest.
 */
export function parseLatestYmlSha512(ymlText: string, assetName?: string): string | undefined {
  if (!ymlText) return undefined;
  const lines = ymlText.split(/\r?\n/);

  if (assetName) {
    const targetLower = path.basename(assetName).toLowerCase();
    for (let i = 0; i < lines.length; i++) {
      const urlMatch = lines[i].match(/^\s*-?\s*url:\s*['"]?(.+?)['"]?\s*$/);
      if (!urlMatch) continue;
      const entryUrl = path.basename(urlMatch[1].trim()).toLowerCase();
      if (entryUrl === targetLower) {
        for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
          if (/^\s*-\s+url:/.test(lines[j])) break;
          const shaMatch = lines[j].match(/^\s*sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?\s*$/);
          if (shaMatch) return shaMatch[1];
        }
      }
    }
  }

  const topMatch = ymlText.match(/^sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?\s*$/m);
  return topMatch?.[1];
}

/**
 * Picks the primary Windows NSIS setup `.exe` and optional `latest.yml` from GitHub Release assets.
 */
export function selectWindowsInstallerAsset(assets: GithubReleaseAsset[]): {
  installer: GithubReleaseAsset | null;
  latestYml: GithubReleaseAsset | null;
} {
  const latestYml =
    assets.find((a) => a.name.trim().toLowerCase() === 'latest.yml') ?? null;

  const exeCandidates = assets.filter((a) => {
    const lower = a.name.trim().toLowerCase();
    return (
      lower.endsWith('.exe') &&
      !lower.endsWith('__uninstaller.exe') &&
      !lower.includes('uninstaller')
    );
  });

  if (exeCandidates.length === 0) {
    return { installer: null, latestYml };
  }

  const ranked = [...exeCandidates].sort((a, b) => {
    const score = (name: string) => {
      const l = name.toLowerCase();
      let s = 0;
      if (l.includes('setup')) s += 4;
      if (l.includes('x64') || l.includes('win')) s += 2;
      if (l.includes('portable')) s -= 1;
      return s;
    };
    return score(b.name) - score(a.name);
  });

  return { installer: ranked[0], latestYml };
}

function isAllowedGithubDownloadUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

function readPackageMetadata(): { version: string; publishRepo: string | null } {
  try {
    const pkgPaths = [
      path.join(app.getAppPath(), 'package.json'),
      path.resolve('package.json'),
    ];
    for (const pkgPath of pkgPaths) {
      if (!fs.existsSync(pkgPath)) continue;
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const version = typeof pkg.version === 'string' && pkg.version ? pkg.version : '1.0.0';
      const pub = Array.isArray(pkg.build?.publish) ? pkg.build.publish[0] : pkg.build?.publish;
      let publishRepo: string | null = null;
      if (pub?.provider === 'github' && pub?.owner && pub?.repo) {
        publishRepo = normalizeGithubRepo(`${pub.owner}/${pub.repo}`);
      }
      return { version, publishRepo };
    }
  } catch {
    // ignore read error
  }
  return { version: app.getVersion() || '1.0.0', publishRepo: null };
}

function readCurrentAppVersion(): string {
  const meta = readPackageMetadata();
  if (meta.version) return meta.version;
  return app.getVersion() || '1.0.0';
}

export function resolveConfiguredGithubRepo(repoOverride?: string): string | null {
  const fromOverride = normalizeGithubRepo(repoOverride);
  if (fromOverride) return fromOverride;

  const fromOfficial = normalizeGithubRepo(OFFICIAL_GITHUB_REPO);
  if (fromOfficial) return fromOfficial;

  return readPackageMetadata().publishRepo;
}

type StatusListener = (status: UpdateStatus) => void;
const listeners = new Set<StatusListener>();
let activeAbortController: AbortController | null = null;

let currentStatus: UpdateStatus = {
  stage: 'idle',
  currentVersion: readCurrentAppVersion(),
};

function emitStatus(patch: Partial<UpdateStatus>): UpdateStatus {
  currentStatus = {
    ...currentStatus,
    ...patch,
    currentVersion: readCurrentAppVersion(),
  };
  for (const fn of listeners) {
    try {
      fn(currentStatus);
    } catch {
      // ignore listener errors
    }
  }
  return currentStatus;
}

export function subscribeUpdateStatus(listener: StatusListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getUpdateStatus(): UpdateStatus {
  const repo = resolveConfiguredGithubRepo();
  return {
    ...currentStatus,
    currentVersion: readCurrentAppVersion(),
    repo: currentStatus.repo ?? repo ?? undefined,
  };
}

export async function checkForUpdates(repoOverride?: string): Promise<UpdateStatus> {
  const currentVersion = readCurrentAppVersion();
  const repo = resolveConfiguredGithubRepo(repoOverride);
  if (!repo) {
    return emitStatus({
      stage: 'unconfigured',
      currentVersion,
      repo: undefined,
      checkedAt: Date.now(),
      error: undefined,
    });
  }

  emitStatus({
    stage: 'checking',
    currentVersion,
    repo,
    error: undefined,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;
    const res = await net.fetch(apiUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'LuminaStock-Desktop-Updater',
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      return emitStatus({
        stage: 'error',
        repo,
        checkedAt: Date.now(),
        error: `No GitHub Releases found for ${repo} (HTTP 404).`,
      });
    }
    if (!res.ok) {
      return emitStatus({
        stage: 'error',
        repo,
        checkedAt: Date.now(),
        error: `GitHub API returned HTTP ${res.status}.`,
      });
    }

    const release = (await res.json()) as GithubReleaseResponse;
    const rawTag = release.tag_name || release.name || '';
    const latestVersion = rawTag.replace(/^v/i, '').trim();
    if (!latestVersion) {
      return emitStatus({
        stage: 'error',
        repo,
        checkedAt: Date.now(),
        error: 'Latest GitHub release is missing tag_name.',
      });
    }

    const isNewer = compareSemver(latestVersion, currentVersion) > 0;
    if (!isNewer) {
      return emitStatus({
        stage: 'up-to-date',
        repo,
        latestVersion,
        releaseName: release.name || `v${latestVersion}`,
        releaseUrl: release.html_url || `https://github.com/${repo}/releases`,
        publishedAt: release.published_at,
        checkedAt: Date.now(),
        error: undefined,
      });
    }

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const { installer, latestYml } = selectWindowsInstallerAsset(assets);

    let expectedSha512: string | undefined;
    if (latestYml && isAllowedGithubDownloadUrl(latestYml.browser_download_url)) {
      try {
        const ymlController = new AbortController();
        const ymlTimer = setTimeout(() => ymlController.abort(), 5000);
        const ymlRes = await net.fetch(latestYml.browser_download_url, {
          headers: { 'User-Agent': 'LuminaStock-Desktop-Updater' },
          signal: ymlController.signal,
        });
        clearTimeout(ymlTimer);
        if (ymlRes.ok) {
          const ymlText = await ymlRes.text();
          expectedSha512 = parseLatestYmlSha512(ymlText, installer?.name);
        }
      } catch {
        // Optional SHA-512 manifest check failure should not block release notification
      }
    }

    return emitStatus({
      stage: 'available',
      repo,
      latestVersion,
      releaseName: release.name || `v${latestVersion}`,
      releaseNotes: release.body || '',
      releaseUrl: release.html_url || `https://github.com/${repo}/releases/latest`,
      publishedAt: release.published_at,
      assetName: installer?.name,
      assetSize: installer?.size,
      downloadUrl: installer?.browser_download_url,
      expectedSha512,
      sha512Verified: false,
      downloadedFilePath: undefined,
      progressPercent: 0,
      transferredBytes: 0,
      totalBytes: installer?.size,
      checkedAt: Date.now(),
      error: undefined,
    });
  } catch (err: any) {
    const msg =
      err?.name === 'AbortError'
        ? 'GitHub Releases check timed out (15s).'
        : err?.message || 'Failed to check GitHub Releases.';
    return emitStatus({
      stage: 'error',
      repo,
      checkedAt: Date.now(),
      error: msg,
    });
  } finally {
    clearTimeout(timer);
  }
}

export function cancelUpdateDownload(): void {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
}

export async function downloadUpdate(): Promise<UpdateStatus> {
  if (currentStatus.stage === 'downloading') {
    return currentStatus;
  }
  const downloadUrl = currentStatus.downloadUrl;
  if (!downloadUrl || !isAllowedGithubDownloadUrl(downloadUrl)) {
    return emitStatus({
      stage: 'error',
      error: 'No valid GitHub HTTPS installer asset available for this release.',
    });
  }

  const updateDir = path.join(app.getPath('temp'), 'luminastock-updates');
  fs.mkdirSync(updateDir, { recursive: true });
  const safeName =
    path.basename(currentStatus.assetName || 'LuminaStock-Setup.exe').replace(/[^\w.-]/g, '_') ||
    'LuminaStock-Setup.exe';
  const destPath = path.join(updateDir, safeName);

  try {
    if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  } catch {
    // ignore cleanup errors
  }

  const abortController = new AbortController();
  activeAbortController = abortController;

  emitStatus({
    stage: 'downloading',
    progressPercent: 0,
    transferredBytes: 0,
    totalBytes: currentStatus.assetSize || 0,
    bytesPerSecond: 0,
    sha512Verified: false,
    downloadedFilePath: undefined,
    error: undefined,
  });

  let writeStream: fs.WriteStream | null = null;

  try {
    const res = await net.fetch(downloadUrl, {
      headers: {
        Accept: 'application/octet-stream',
        'User-Agent': 'LuminaStock-Desktop-Updater',
      },
      signal: abortController.signal,
    });

    if (!res.ok || !res.body) {
      throw new Error(`Installer download failed (HTTP ${res.status}).`);
    }

    const contentLength = Number(res.headers.get('content-length') || currentStatus.assetSize || 0);
    const totalBytes = Number.isFinite(contentLength) && contentLength > 0 ? contentLength : 0;

    writeStream = fs.createWriteStream(destPath);
    const hasher = crypto.createHash('sha512');
    const reader = res.body.getReader();

    let transferredBytes = 0;
    const startTime = Date.now();
    let lastEmitAt = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const chunk = Buffer.from(value);
      hasher.update(chunk);
      if (!writeStream.write(chunk)) {
        await new Promise<void>((resolve) => writeStream?.once('drain', resolve));
      }
      transferredBytes += chunk.byteLength;

      const now = Date.now();
      if (now - lastEmitAt >= 180) {
        lastEmitAt = now;
        const elapsedSec = Math.max(0.1, (now - startTime) / 1000);
        const progressPercent =
          totalBytes > 0 ? Math.min(99, Math.round((transferredBytes / totalBytes) * 100)) : 0;
        emitStatus({
          stage: 'downloading',
          transferredBytes,
          totalBytes: totalBytes || transferredBytes,
          progressPercent,
          bytesPerSecond: Math.round(transferredBytes / elapsedSec),
        });
      }
    }

    await new Promise<void>((resolve, reject) => {
      if (!writeStream) return resolve();
      writeStream.on('error', reject);
      writeStream.end(() => resolve());
    });
    writeStream = null;

    const computedSha512 = hasher.digest('base64');
    if (currentStatus.expectedSha512 && computedSha512 !== currentStatus.expectedSha512) {
      try {
        fs.unlinkSync(destPath);
      } catch {
        // ignore
      }
      return emitStatus({
        stage: 'error',
        downloadedFilePath: undefined,
        sha512Verified: false,
        error: 'Downloaded installer failed SHA-512 integrity check against latest.yml.',
      });
    }

    return emitStatus({
      stage: 'downloaded',
      downloadedFilePath: destPath,
      transferredBytes,
      totalBytes: totalBytes || transferredBytes,
      progressPercent: 100,
      sha512Verified: Boolean(currentStatus.expectedSha512),
      error: undefined,
    });
  } catch (err: any) {
    try {
      writeStream?.destroy();
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
    } catch {
      // ignore
    }

    if (err?.name === 'AbortError') {
      return emitStatus({
        stage: 'available',
        progressPercent: 0,
        transferredBytes: 0,
        bytesPerSecond: 0,
        downloadedFilePath: undefined,
        error: undefined,
      });
    }

    return emitStatus({
      stage: 'error',
      downloadedFilePath: undefined,
      error: err?.message || 'Failed to download update.',
    });
  } finally {
    if (activeAbortController === abortController) {
      activeAbortController = null;
    }
  }
}

export function installUpdateAndRestart(prepareQuit?: () => void): boolean {
  const installerPath = currentStatus.downloadedFilePath;
  if (!installerPath || !fs.existsSync(installerPath)) {
    return false;
  }

  try {
    const child = spawn(installerPath, [], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    prepareQuit?.();
    setTimeout(() => {
      app.quit();
    }, 250);
    return true;
  } catch (err: any) {
    emitStatus({
      stage: 'error',
      error: err?.message || 'Failed to launch installer.',
    });
    return false;
  }
}
