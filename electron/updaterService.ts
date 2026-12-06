import { app, net, shell } from 'electron';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { UpdateStatus } from '../shared/types';
import { logWarn } from './logger';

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
  draft?: boolean;
}

export interface LatestYmlManifest {
  version?: string;
  path?: string;
  sha512?: string;
  size?: number;
  releaseDate?: string;
}

/**
 * Official release repository (`owner/repo`).
 * Client update checks and CI releases target this repository automatically.
 */
export const OFFICIAL_GITHUB_REPO = '6m44yq5zq8-create/LuminaStock';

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

export function parseLatestYmlManifest(
  ymlText: string,
  assetName?: string,
  preferredArch?: string
): LatestYmlManifest {
  if (!ymlText) return {};
  const lines = ymlText.split(/\r?\n/);

  const versionMatch = ymlText.match(/^version:\s*['"]?(.+?)['"]?\s*$/m);
  const pathMatch = ymlText.match(/^path:\s*['"]?(.+?)['"]?\s*$/m);
  const topShaMatch = ymlText.match(/^sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?\s*$/m);
  const dateMatch = ymlText.match(/^releaseDate:\s*['"]?(.+?)['"]?\s*$/m);

  const fileEntries: Array<{ url: string; sha512?: string; size?: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    const urlMatch = lines[i].match(/^\s*-\s*url:\s*['"]?(.+?)['"]?\s*$/);
    if (!urlMatch) continue;
    const entryUrl = path.basename(urlMatch[1].trim());
    let sha512: string | undefined;
    let size: number | undefined;
    for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
      if (!/^\s+\S/.test(lines[j]) || /^\s*-\s+url:/.test(lines[j])) break;
      const shaMatch = lines[j].match(/^\s+sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?\s*$/);
      if (shaMatch) sha512 = shaMatch[1];
      const sizeMatch = lines[j].match(/^\s+size:\s*(\d+)\s*$/);
      if (sizeMatch) size = Number(sizeMatch[1]);
    }
    fileEntries.push({ url: entryUrl, sha512, size });
  }

  let picked: { url: string; sha512?: string; size?: number } | undefined;
  let pathMatchesTarget = true;
  if (assetName) {
    const targetLower = path.basename(assetName).toLowerCase();
    picked = fileEntries.find((e) => e.url.toLowerCase() === targetLower);
    const topPathLower = pathMatch?.[1] ? path.basename(pathMatch[1].trim()).toLowerCase() : undefined;
    pathMatchesTarget = Boolean(picked) || topPathLower === targetLower;
  } else if (preferredArch && fileEntries.length > 0) {
    const isArm64 = preferredArch === 'arm64' || preferredArch === 'aarch64';
    const scored = [...fileEntries].sort((a, b) => {
      const score = (name: string) => {
        const l = name.toLowerCase();
        let s = l.endsWith('.dmg') || l.endsWith('.appimage') || l.endsWith('.exe') ? 4 : 1;
        if (isArm64) {
          if (/arm64|aarch64/.test(l)) s += 10;
          else if (/x64|amd64|x86_64/.test(l)) s -= 20;
        } else {
          if (/x64|amd64|x86_64/.test(l)) s += 10;
          else if (/arm64|aarch64/.test(l)) s -= 20;
        }
        return s;
      };
      return score(b.url) - score(a.url);
    });
    picked = scored[0];
  } else if (fileEntries.length > 0) {
    picked = fileEntries[0];
  }

  return {
    version: versionMatch?.[1]?.trim(),
    path: picked?.url || (pathMatch?.[1] ? path.basename(pathMatch[1].trim()) : undefined),
    sha512: picked?.sha512 ?? (pathMatchesTarget ? topShaMatch?.[1] : undefined),
    size: picked?.size,
    releaseDate: dateMatch?.[1]?.trim(),
  };
}

/**
 * Extracts base64 SHA-512 checksum from an electron-builder `latest*.yml` manifest.
 */
export function parseLatestYmlSha512(ymlText: string, assetName?: string): string | undefined {
  return parseLatestYmlManifest(ymlText, assetName).sha512;
}

/**
 * Returns candidate electron-builder YAML manifest filenames for the active OS & CPU architecture.
 */
export function getPlatformManifestNames(
  platform: NodeJS.Platform | string = process.platform,
  arch: string = process.arch
): string[] {
  if (platform === 'darwin') return ['latest-mac.yml'];
  if (platform === 'linux') {
    return arch === 'arm64' ? ['latest-linux-arm64.yml', 'latest-linux.yml'] : ['latest-linux.yml'];
  }
  return ['latest.yml'];
}

function scoreArchAffinity(lowerName: string, arch: string): number {
  const isArm64 = arch === 'arm64' || arch === 'aarch64';
  if (isArm64) {
    if (/arm64|aarch64/.test(lowerName)) return 10;
    if (/universal/.test(lowerName)) return 5;
    if (/x64|amd64|x86_64/.test(lowerName)) return -20;
    return 0;
  }
  if (/x64|amd64|x86_64/.test(lowerName)) return 10;
  if (/universal/.test(lowerName)) return 5;
  if (/arm64|aarch64/.test(lowerName)) return -20;
  return 0;
}

/**
 * Selects the best-matching installer asset and SHA-512 YAML manifest for Windows, macOS, or Linux.
 */
export function selectPlatformInstallerAsset(
  assets: GithubReleaseAsset[],
  platform: NodeJS.Platform | string = process.platform,
  arch: string = process.arch,
  isAppImage: boolean = Boolean(process.env.APPIMAGE)
): {
  installer: GithubReleaseAsset | null;
  latestYml: GithubReleaseAsset | null;
} {
  const manifestNames = getPlatformManifestNames(platform, arch).map((n) => n.toLowerCase());
  let latestYml: GithubReleaseAsset | null = null;
  for (const mName of manifestNames) {
    const found = assets.find((a) => a.name.trim().toLowerCase() === mName);
    if (found) {
      latestYml = found;
      break;
    }
  }

  let candidates: GithubReleaseAsset[] = [];
  if (platform === 'darwin') {
    candidates = assets.filter((a) => {
      const l = a.name.trim().toLowerCase();
      if (l.endsWith('.blockmap')) return false;
      return l.endsWith('.dmg') || l.endsWith('.pkg') || (l.endsWith('.zip') && l.includes('mac'));
    });
  } else if (platform === 'linux') {
    candidates = assets.filter((a) => {
      const l = a.name.trim().toLowerCase();
      if (l.endsWith('.blockmap') || l.endsWith('.zsync')) return false;
      return l.endsWith('.appimage') || l.endsWith('.deb') || l.endsWith('.rpm');
    });
  } else {
    candidates = assets.filter((a) => {
      const l = a.name.trim().toLowerCase();
      return (
        l.endsWith('.exe') &&
        !l.endsWith('__uninstaller.exe') &&
        !l.includes('uninstaller')
      );
    });
  }

  if (candidates.length === 0) {
    return { installer: null, latestYml };
  }

  const ranked = [...candidates].sort((a, b) => {
    const score = (name: string) => {
      const l = name.toLowerCase();
      let s = scoreArchAffinity(l, arch);
      if (platform === 'darwin') {
        if (l.endsWith('.dmg')) s += 6;
        else if (l.endsWith('.pkg')) s += 4;
        else if (l.endsWith('.zip')) s += 3;
      } else if (platform === 'linux') {
        if (l.endsWith('.appimage')) s += isAppImage ? 8 : 6;
        else if (l.endsWith('.deb')) s += 5;
        else if (l.endsWith('.rpm')) s += 4;
      } else {
        if (l.includes('setup')) s += 4;
        if (l.includes('win')) s += 2;
        if (l.includes('portable')) s -= 1;
      }
      return s;
    };
    return score(b.name) - score(a.name);
  });

  return { installer: ranked[0], latestYml };
}

/**
 * Picks the primary Windows NSIS setup `.exe` and optional `latest.yml` from GitHub Release assets.
 */
export function selectWindowsInstallerAsset(assets: GithubReleaseAsset[]): {
  installer: GithubReleaseAsset | null;
  latestYml: GithubReleaseAsset | null;
} {
  return selectPlatformInstallerAsset(assets, 'win32', 'x64', false);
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

export interface BinaryStatsSnapshot {
  exeSize?: number;
  exeMtimeMs?: number;
  exeCtimeMs?: number;
  asarSize?: number;
  asarMtimeMs?: number;
  asarCtimeMs?: number;
}

export interface PendingUpdateReceipt {
  repo?: string;
  tagName?: string;
  targetVersion: string;
  publishedAt?: string;
  assetName?: string;
  assetSize?: number;
  sha512?: string;
  preBinary: BinaryStatsSnapshot;
  launchedAt: number;
}

export interface InstalledReleaseReceipt {
  repo?: string;
  tagName?: string;
  targetVersion: string;
  publishedAt?: string;
  assetName?: string;
  assetSize?: number;
  sha512?: string;
  verifiedBinary?: BinaryStatsSnapshot;
  verifiedAt: number;
}

const PENDING_RECEIPT_FILE = 'pending-update.json';
const INSTALLED_RECEIPT_FILE = 'installed-release.json';

function safeStat(filePath?: string): { size: number; mtimeMs: number; ctimeMs: number } | null {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const st = fs.statSync(filePath);
    return { size: st.size, mtimeMs: st.mtimeMs, ctimeMs: st.ctimeMs };
  } catch {
    return null;
  }
}

export function probeAppBinaryStats(): BinaryStatsSnapshot {
  const exeTarget =
    process.platform === 'linux' && process.env.APPIMAGE
      ? process.env.APPIMAGE
      : process.execPath;
  const exeStat = safeStat(exeTarget);
  const asarCandidate = app?.isPackaged
    ? path.join(process.resourcesPath || '', 'app.asar')
    : path.resolve('dist-electron', 'main.cjs');
  const asarStat = safeStat(asarCandidate);
  return {
    exeSize: exeStat?.size,
    exeMtimeMs: exeStat?.mtimeMs,
    exeCtimeMs: exeStat?.ctimeMs,
    asarSize: asarStat?.size,
    asarMtimeMs: asarStat?.mtimeMs,
    asarCtimeMs: asarStat?.ctimeMs,
  };
}

export function didBinaryUpdate(
  pre?: BinaryStatsSnapshot | null,
  cur?: BinaryStatsSnapshot | null
): boolean {
  if (!pre || !cur) return false;
  if (pre.exeSize !== undefined && cur.exeSize !== undefined && pre.exeSize !== cur.exeSize) {
    return true;
  }
  if (pre.asarSize !== undefined && cur.asarSize !== undefined && pre.asarSize !== cur.asarSize) {
    return true;
  }
  const timeMoved = (a?: number, b?: number) =>
    a !== undefined && b !== undefined && a > 0 && b > 0 && Math.abs(a - b) > 1000;
  return (
    timeMoved(pre.exeCtimeMs, cur.exeCtimeMs) ||
    timeMoved(pre.exeMtimeMs, cur.exeMtimeMs) ||
    timeMoved(pre.asarCtimeMs, cur.asarCtimeMs) ||
    timeMoved(pre.asarMtimeMs, cur.asarMtimeMs)
  );
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return null;
  }
}

function writeJsonSafe(filePath: string, data: unknown): void {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // ignore receipt persistence failure
  }
}

function removeFileSafe(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore cleanup failure
  }
}

export function reconcileInstallReceipts(
  receiptDir: string,
  rawAppVersion: string,
  curBinary: BinaryStatsSnapshot = probeAppBinaryStats(),
  skipPendingPromotion = false
): InstalledReleaseReceipt | null {
  const pendingPath = path.join(receiptDir, PENDING_RECEIPT_FILE);
  const installedPath = path.join(receiptDir, INSTALLED_RECEIPT_FILE);

  if (!skipPendingPromotion) {
    const pending = readJsonSafe<PendingUpdateReceipt>(pendingPath);
    if (pending && pending.targetVersion) {
      if (compareSemver(pending.targetVersion, rawAppVersion) <= 0) {
        removeFileSafe(pendingPath);
        removeFileSafe(installedPath);
      } else if (didBinaryUpdate(pending.preBinary, curBinary)) {
        const promoted: InstalledReleaseReceipt = {
          repo: pending.repo,
          tagName: pending.tagName,
          targetVersion: pending.targetVersion,
          publishedAt: pending.publishedAt,
          assetName: pending.assetName,
          assetSize: pending.assetSize,
          sha512: pending.sha512,
          verifiedBinary: curBinary,
          verifiedAt: Date.now(),
        };
        writeJsonSafe(installedPath, promoted);
        removeFileSafe(pendingPath);
      } else {
        // Binary on disk did not change (e.g., installer canceled by user)
        removeFileSafe(pendingPath);
      }
    }
  }

  const receipt = readJsonSafe<InstalledReleaseReceipt>(installedPath);
  if (!receipt || !receipt.targetVersion) return null;

  if (compareSemver(rawAppVersion, receipt.targetVersion) >= 0) {
    removeFileSafe(installedPath);
    return null;
  }
  if (receipt.verifiedBinary && didBinaryUpdate(receipt.verifiedBinary, curBinary)) {
    // Binary changed outside updater (e.g., manual install of another build)
    removeFileSafe(installedPath);
    return null;
  }
  return receipt;
}

export function isReleaseMatchedAsInstalled(params: {
  repo: string;
  rawAppVersion: string;
  receipt: InstalledReleaseReceipt | null;
  latestVersion: string;
  publishedAt?: string;
  assetSize?: number;
  expectedSha512?: string;
}): { installed: boolean; effectiveCurrentVersion: string } {
  const { repo, rawAppVersion, receipt, latestVersion, publishedAt, assetSize, expectedSha512 } =
    params;

  if (compareSemver(latestVersion, rawAppVersion) <= 0) {
    return { installed: true, effectiveCurrentVersion: rawAppVersion };
  }

  if (receipt && (!receipt.repo || receipt.repo === repo)) {
    const cmp = compareSemver(latestVersion, receipt.targetVersion);
    const effective =
      compareSemver(receipt.targetVersion, rawAppVersion) > 0
        ? receipt.targetVersion
        : rawAppVersion;

    if (cmp < 0) {
      return { installed: true, effectiveCurrentVersion: effective };
    }

    if (cmp === 0) {
      if (expectedSha512 && receipt.sha512 && expectedSha512 !== receipt.sha512) {
        return { installed: false, effectiveCurrentVersion: effective };
      }
      if (publishedAt && receipt.publishedAt && publishedAt !== receipt.publishedAt) {
        return { installed: false, effectiveCurrentVersion: effective };
      }
      if (assetSize && receipt.assetSize && assetSize !== receipt.assetSize) {
        return { installed: false, effectiveCurrentVersion: effective };
      }
      return { installed: true, effectiveCurrentVersion: effective };
    }

    return { installed: false, effectiveCurrentVersion: effective };
  }

  return { installed: false, effectiveCurrentVersion: rawAppVersion };
}

function getDefaultReceiptDir(): string {
  try {
    return app.getPath('userData');
  } catch {
    return path.resolve('.');
  }
}

let cachedEffectiveReceipt: InstalledReleaseReceipt | null | undefined;
let launchedPendingInSession = false;

function getEffectiveInstalledReceipt(forceRefresh = false): InstalledReleaseReceipt | null {
  if (!forceRefresh && cachedEffectiveReceipt !== undefined) {
    return cachedEffectiveReceipt;
  }
  const rawVersion = readPackageMetadata().version;
  cachedEffectiveReceipt = reconcileInstallReceipts(
    getDefaultReceiptDir(),
    rawVersion,
    probeAppBinaryStats(),
    launchedPendingInSession
  );
  return cachedEffectiveReceipt;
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
      const version = typeof pkg.version === 'string' && pkg.version ? pkg.version : '1.3.3';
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
  return { version: app.getVersion() || '1.3.3', publishRepo: null };
}

function readRawAppVersion(): string {
  const meta = readPackageMetadata();
  if (meta.version) return meta.version;
  return app.getVersion() || '1.3.3';
}

function readCurrentAppVersion(forceRefreshReceipt = false): string {
  const raw = readRawAppVersion();
  const receipt = getEffectiveInstalledReceipt(forceRefreshReceipt);
  if (receipt && compareSemver(receipt.targetVersion, raw) > 0) {
    return receipt.targetVersion;
  }
  return raw;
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
  currentVersion: readRawAppVersion(),
};

function emitStatus(patch: Partial<UpdateStatus>): UpdateStatus {
  currentStatus = {
    ...currentStatus,
    ...patch,
    currentVersion: patch.currentVersion ?? readCurrentAppVersion(),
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
  const ver = readCurrentAppVersion(true);
  return {
    ...currentStatus,
    currentVersion: ver,
    repo: currentStatus.repo ?? repo ?? undefined,
  };
}

async function evaluateReleasePayload(
  repo: string,
  rawAppVersion: string,
  receipt: InstalledReleaseReceipt | null,
  release: GithubReleaseResponse
): Promise<UpdateStatus> {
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

  const assets = Array.isArray(release.assets) ? release.assets : [];
  const { installer, latestYml } = selectPlatformInstallerAsset(assets);

  const preliminaryMatch = isReleaseMatchedAsInstalled({
    repo,
    rawAppVersion,
    receipt,
    latestVersion,
    publishedAt: release.published_at,
    assetSize: installer?.size,
  });

  // Fetch optional SHA-512 manifest if release might be newer OR same-tag replacement needs hash verification
  let expectedSha512: string | undefined;
  const needYmlCheck =
    !preliminaryMatch.installed ||
    Boolean(receipt && compareSemver(latestVersion, receipt.targetVersion) === 0 && receipt.sha512);
  if (needYmlCheck && latestYml && isAllowedGithubDownloadUrl(latestYml.browser_download_url)) {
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

  const finalMatch = isReleaseMatchedAsInstalled({
    repo,
    rawAppVersion,
    receipt,
    latestVersion,
    publishedAt: release.published_at,
    assetSize: installer?.size,
    expectedSha512,
  });

  if (finalMatch.installed) {
    return emitStatus({
      stage: 'up-to-date',
      repo,
      currentVersion: finalMatch.effectiveCurrentVersion,
      latestVersion,
      tagName: rawTag,
      releaseName: release.name || `v${latestVersion}`,
      releaseUrl: release.html_url || `https://github.com/${repo}/releases`,
      publishedAt: release.published_at,
      checkedAt: Date.now(),
      error: undefined,
    });
  }

  return emitStatus({
    stage: 'available',
    repo,
    currentVersion: finalMatch.effectiveCurrentVersion,
    latestVersion,
    tagName: rawTag,
    releaseName: release.name || `v${latestVersion}`,
    releaseNotes: release.body || '',
    releaseUrl: release.html_url || `https://github.com/${repo}/releases/latest`,
    publishedAt: release.published_at,
    assetName: installer?.name,
    assetSize: installer?.size,
    downloadUrl: installer?.browser_download_url,
    expectedSha512,
    downloadedSha512: undefined,
    sha512Verified: false,
    downloadedFilePath: undefined,
    progressPercent: 0,
    transferredBytes: 0,
    totalBytes: installer?.size,
    checkedAt: Date.now(),
    error: undefined,
  });
}

async function checkViaWebReleaseRedirect(
  repo: string,
  rawAppVersion: string,
  receipt: InstalledReleaseReceipt | null,
  signal: AbortSignal
): Promise<UpdateStatus> {
  const webUrl = `https://github.com/${repo}/releases/latest`;
  const res = await net.fetch(webUrl, {
    headers: { 'User-Agent': 'LuminaStock-Desktop-Updater' },
    signal,
  });
  const finalUrl = res.url || webUrl;
  const tagMatch = finalUrl.match(/\/releases\/tag\/([^/?#]+)/i);

  if (!tagMatch) {
    const curVer = readCurrentAppVersion();
    return emitStatus({
      stage: 'up-to-date',
      repo,
      currentVersion: curVer,
      latestVersion: curVer,
      releaseUrl: `https://github.com/${repo}/releases`,
      checkedAt: Date.now(),
      error: undefined,
    });
  }

  const tag = decodeURIComponent(tagMatch[1]);
  const latestVersion = tag.replace(/^v/i, '').trim();

  let manifest: LatestYmlManifest = {};
  if (latestVersion) {
    for (const ymlFile of getPlatformManifestNames()) {
      try {
        const ymlUrl = `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${ymlFile}`;
        const ymlRes = await net.fetch(ymlUrl, {
          headers: { 'User-Agent': 'LuminaStock-Desktop-Updater' },
          signal,
        });
        if (ymlRes.ok) {
          manifest = parseLatestYmlManifest(await ymlRes.text(), undefined, process.arch);
          break;
        }
      } catch {
        // ignore missing manifest on web fallback
      }
    }
  }

  const match = isReleaseMatchedAsInstalled({
    repo,
    rawAppVersion,
    receipt,
    latestVersion: latestVersion || rawAppVersion,
    publishedAt: manifest.releaseDate,
    assetSize: manifest.size,
    expectedSha512: manifest.sha512,
  });

  if (!latestVersion || match.installed) {
    return emitStatus({
      stage: 'up-to-date',
      repo,
      currentVersion: match.effectiveCurrentVersion,
      latestVersion: latestVersion || match.effectiveCurrentVersion,
      tagName: tag,
      releaseUrl: finalUrl,
      checkedAt: Date.now(),
      error: undefined,
    });
  }

  const assetName = manifest.path;
  const downloadUrl = assetName
    ? `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(assetName)}`
    : undefined;

  return emitStatus({
    stage: 'available',
    repo,
    currentVersion: match.effectiveCurrentVersion,
    latestVersion,
    tagName: tag,
    releaseName: tag,
    releaseUrl: finalUrl,
    assetName,
    assetSize: manifest.size,
    downloadUrl,
    expectedSha512: manifest.sha512,
    downloadedSha512: undefined,
    sha512Verified: false,
    downloadedFilePath: undefined,
    progressPercent: 0,
    transferredBytes: 0,
    totalBytes: manifest.size,
    checkedAt: Date.now(),
    error: undefined,
  });
}

export async function checkForUpdates(repoOverride?: string): Promise<UpdateStatus> {
  const rawAppVersion = readRawAppVersion();
  const receipt = getEffectiveInstalledReceipt(true);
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
      // Distinguish "repo has zero releases published yet" from broken URL
      const listRes = await net.fetch(`https://api.github.com/repos/${repo}/releases?per_page=5`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'LuminaStock-Desktop-Updater',
        },
        signal: controller.signal,
      });
      if (listRes.ok) {
        const list = ((await listRes.json()) as GithubReleaseResponse[]).filter((r) => !r.draft);
        if (list.length === 0) {
          return emitStatus({
            stage: 'up-to-date',
            repo,
            latestVersion: currentVersion,
            releaseUrl: `https://github.com/${repo}/releases`,
            checkedAt: Date.now(),
            error: undefined,
          });
        }
        return await evaluateReleasePayload(repo, rawAppVersion, receipt, list[0]);
      }
      return await checkViaWebReleaseRedirect(repo, rawAppVersion, receipt, controller.signal);
    }

    if (res.status === 403 || res.status === 429) {
      // Rate-limited API fallback via direct GitHub release web redirect + latest.yml
      return await checkViaWebReleaseRedirect(repo, rawAppVersion, receipt, controller.signal);
    }

    if (!res.ok) {
      return emitStatus({
        stage: 'error',
        repo,
        checkedAt: Date.now(),
        error: `Update service returned HTTP ${res.status}.`,
      });
    }

    const release = (await res.json()) as GithubReleaseResponse;
    return await evaluateReleasePayload(repo, rawAppVersion, receipt, release);
  } catch (err: any) {
    const msg =
      err?.name === 'AbortError'
        ? 'Update check timed out (15s).'
        : err?.message || 'Unable to reach update server.';
    logWarn('updater', 'Update check failed', msg);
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
  const defaultDownloadName =
    process.platform === 'darwin'
      ? 'LuminaStock-Update.dmg'
      : process.platform === 'linux'
      ? 'LuminaStock-Update.AppImage'
      : 'LuminaStock-Setup.exe';
  const safeName =
    path.basename(currentStatus.assetName || defaultDownloadName).replace(/[^\w.-]/g, '_') ||
    defaultDownloadName;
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
      downloadedSha512: computedSha512,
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

    const msg = err?.message || 'Failed to download update.';
    logWarn('updater', 'Update download failed', msg);
    return emitStatus({
      stage: 'error',
      downloadedFilePath: undefined,
      error: msg,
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
    if (currentStatus.latestVersion) {
      const pending: PendingUpdateReceipt = {
        repo: currentStatus.repo,
        tagName: currentStatus.tagName,
        targetVersion: currentStatus.latestVersion,
        publishedAt: currentStatus.publishedAt,
        assetName: currentStatus.assetName,
        assetSize: currentStatus.assetSize || currentStatus.totalBytes,
        sha512: currentStatus.downloadedSha512 || currentStatus.expectedSha512,
        preBinary: probeAppBinaryStats(),
        launchedAt: Date.now(),
      };
      writeJsonSafe(path.join(getDefaultReceiptDir(), PENDING_RECEIPT_FILE), pending);
      launchedPendingInSession = true;
    }

    if (process.platform === 'darwin') {
      shell.openPath(installerPath).catch(() => {
        shell.showItemInFolder(installerPath);
      });
      prepareQuit?.();
      setTimeout(() => {
        app.quit();
      }, 700);
      return true;
    }

    if (process.platform === 'linux') {
      const lower = installerPath.toLowerCase();
      if (lower.endsWith('.appimage')) {
        fs.chmodSync(installerPath, 0o755);
        const currentAppImage = (process.env.APPIMAGE || '').trim();
        let launchPath = installerPath;
        if (currentAppImage && fs.existsSync(currentAppImage)) {
          try {
            const staged = `${currentAppImage}.new`;
            fs.copyFileSync(installerPath, staged);
            fs.chmodSync(staged, 0o755);
            fs.renameSync(staged, currentAppImage);
            launchPath = currentAppImage;
          } catch {
            launchPath = installerPath;
          }
        }
        const child = spawn(launchPath, [], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
        prepareQuit?.();
        setTimeout(() => {
          app.quit();
        }, 350);
        return true;
      }

      shell.openPath(installerPath).catch(() => {
        shell.showItemInFolder(installerPath);
      });
      prepareQuit?.();
      setTimeout(() => {
        app.quit();
      }, 700);
      return true;
    }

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
    removeFileSafe(path.join(getDefaultReceiptDir(), PENDING_RECEIPT_FILE));
    launchedPendingInSession = false;
    emitStatus({
      stage: 'error',
      error: err?.message || 'Failed to launch installer.',
    });
    return false;
  }
}
