import { app, safeStorage } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_CUSTOM_API_PROFILES,
  type AiCopilotConfigSummary,
  type AppSettings,
  type BrokerConnectionSummary,
  type ChartDrawing,
  type CustomStockApiCollection,
  type CustomStockApiConfigSummary,
  type CustomStockApiProvider,
  type FavoriteStock,
  type GlassTheme,
  type JournalEntry,
  type LanguageCode,
  type MentionSpikeConfigSummary,
  type NewsApiProvider,
  type NewsProviderConfigSummary,
  type PortfolioCurrency,
  type PriceAlert,
  type StockIdentifier,
  type StockPosition,
  type StorageLocationInfo,
  type DiagnosticLogInfo,
  type WatchlistGroup,
  type WindowBoundsState,
} from '../shared/types';
import { normalizeDrawingsMap } from '../shared/drawingUtils';
import { normalizeIntradayDepth } from '../shared/timeframeUtils';
import { POPULAR_STOCKS } from './catalog';

const USER_DATA_FILES = [
  'favorites.json',
  'groups.json',
  'alerts.json',
  'positions.json',
  'drawings.json',
  'journal.json',
  'recent.json',
  'settings.json',
  'window-state.json',
  'broker-connections.json',
  'custom-market-api.json',
  'ai-copilot.json',
  'mention-spike.json',
  'news-provider.json',
];

export function getDefaultStoreDir(): string {
  return path.join(app.getPath('userData'), 'luminastock-data');
}

function getPointerFilePath(): string {
  return path.join(app.getPath('userData'), 'storage-location.json');
}

function readCustomStoreDir(): string | null {
  try {
    const pointerPath = getPointerFilePath();
    if (!fs.existsSync(pointerPath)) return null;
    const raw = fs.readFileSync(pointerPath, 'utf-8');
    const parsed = JSON.parse(raw) as { customDataDir?: unknown };
    if (typeof parsed.customDataDir === 'string' && parsed.customDataDir.trim()) {
      return path.resolve(parsed.customDataDir.trim());
    }
    return null;
  } catch {
    return null;
  }
}

function getStoreDir(): string {
  const custom = readCustomStoreDir();
  const dir = custom || getDefaultStoreDir();
  try {
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  } catch {
    const fallback = getDefaultStoreDir();
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export function getActiveStoreDir(): string {
  return getStoreDir();
}

export function getStorageLocationInfo(): StorageLocationInfo {
  const defaultPath = path.resolve(getDefaultStoreDir());
  const currentPath = path.resolve(getStoreDir());
  return {
    currentPath,
    defaultPath,
    isCustom: currentPath.toLowerCase() !== defaultPath.toLowerCase(),
  };
}

function copyDataFiles(fromDir: string, toDir: string, overwriteExisting: boolean): void {
  fs.mkdirSync(toDir, { recursive: true });
  for (const filename of USER_DATA_FILES) {
    const src = path.join(fromDir, filename);
    const dest = path.join(toDir, filename);
    if (!fs.existsSync(src)) continue;
    if (!overwriteExisting && fs.existsSync(dest)) continue;
    try {
      fs.copyFileSync(src, dest);
    } catch {
      // ignore individual file lock/copy error
    }
  }
}

/**
 * Relocates user data JSON storage to `targetDir`, validating writability and migrating files.
 */
export function changeStorageDirectory(targetDir: string): StorageLocationInfo {
  const resolvedTarget = path.resolve(targetDir.trim());
  const prevDir = path.resolve(getStoreDir());
  const defaultPath = path.resolve(getDefaultStoreDir());

  if (resolvedTarget.toLowerCase() === prevDir.toLowerCase()) {
    return getStorageLocationInfo();
  }

  fs.mkdirSync(resolvedTarget, { recursive: true });
  const probe = path.join(resolvedTarget, `.luminastock-write-test-${Date.now()}`);
  fs.writeFileSync(probe, 'ok', 'utf-8');
  fs.unlinkSync(probe);

  copyDataFiles(prevDir, resolvedTarget, false);

  const pointerPath = getPointerFilePath();
  fs.mkdirSync(path.dirname(pointerPath), { recursive: true });
  if (resolvedTarget.toLowerCase() === defaultPath.toLowerCase()) {
    if (fs.existsSync(pointerPath)) fs.unlinkSync(pointerPath);
  } else {
    fs.writeFileSync(
      pointerPath,
      JSON.stringify({ customDataDir: resolvedTarget }, null, 2),
      'utf-8'
    );
  }

  return getStorageLocationInfo();
}

/**
 * Restores default AppData storage location and copies current active files back safely.
 */
export function resetStorageDirectory(): StorageLocationInfo {
  const prevDir = path.resolve(getStoreDir());
  const defaultDir = path.resolve(getDefaultStoreDir());
  if (prevDir.toLowerCase() !== defaultDir.toLowerCase()) {
    copyDataFiles(prevDir, defaultDir, true);
  }
  const pointerPath = getPointerFilePath();
  if (fs.existsSync(pointerPath)) {
    fs.unlinkSync(pointerPath);
  }
  return getStorageLocationInfo();
}

function readJsonFile<T>(filename: string, fallback: () => T): T {
  const filePath = path.join(getStoreDir(), filename);
  try {
    if (!fs.existsSync(filePath)) {
      const init = fallback();
      writeJsonFile(filename, init);
      return init;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeJsonFile<T>(filename: string, data: T): void {
  const filePath = path.join(getStoreDir(), filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  if (
    process.platform !== 'win32' &&
    (filename === 'broker-connections.json' ||
      filename === 'custom-market-api.json' ||
      filename === 'mention-spike.json' ||
      filename === 'news-provider.json')
  ) {
    try {
      fs.chmodSync(filePath, 0o600);
    } catch {
      // ignore chmod errors on filesystems without POSIX permissions
    }
  }
}

function detectInitialLanguage(): LanguageCode {
  try {
    const locale = (app.getLocale() || 'en').toLowerCase();
    if (locale.startsWith('zh-tw') || locale.startsWith('zh-hk') || locale.startsWith('zh-hant')) {
      return 'zh-TW';
    }
    if (locale.startsWith('zh')) return 'zh-CN';
    if (locale.startsWith('ja')) return 'ja';
    if (locale.startsWith('ko')) return 'ko';
    if (locale.startsWith('de')) return 'de';
    if (locale.startsWith('fr')) return 'fr';
    if (locale.startsWith('es')) return 'es';
    if (locale.startsWith('pt')) return 'pt';
    if (locale.startsWith('ru')) return 'ru';
    return 'en';
  } catch {
    return 'en';
  }
}

const LEGACY_THEME_MAP: Record<string, GlassTheme> = {
  obsidian: 'vivid-prism',
  aurora: 'vivid-aurora',
  glacier: 'vivid-glacier',
  champagne: 'vivid-champagne',
};

function detectDefaultCurrency(lang: LanguageCode): PortfolioCurrency {
  if (lang === 'zh-CN') return 'CNY';
  if (lang === 'zh-TW') return 'HKD';
  if (lang === 'ja') return 'JPY';
  if (lang === 'de' || lang === 'fr' || lang === 'es' || lang === 'pt') return 'EUR';
  return 'USD';
}

export function getDefaultSettings(): AppSettings {
  const lang = detectInitialLanguage();
  return {
    language: lang,
    appearance: 'system',
    theme: 'minimal-slate',
    glassMaterial: 'balanced',
    accentPreset: 'auto',
    colorScheme: lang === 'zh-CN' || lang === 'zh-TW' || lang === 'ja' || lang === 'ko' ? 'cn' : 'us',
    dataSource: 'auto',
    refreshIntervalSec: 30,
    defaultChartStyle: 'candlestick',
    defaultTimeframe: 'DAY',
    closeToTray: true,
    launchAtLogin: false,
    startMinimized: false,
    globalHotkeyEnabled: true,
    baseCurrency: detectDefaultCurrency(lang),
    privacyMode: false,
    autoCheckUpdates: true,
    githubUpdateRepo: '',
    onboardingCompleted: false,
    historyCacheEnabled: true,
    historyCacheTtlHours: 24,
    historyCacheIntradayMin: 5,
    historyCacheMaxMb: 100,
    intradayDepth: 'standard',
  };
}

export function getDefaultFavorites(): FavoriteStock[] {
  const defaults = ['US:AAPL', 'US:MSFT', 'US:NVDA', 'EU:ASML.AS', 'JP:7203.T', 'SH:600519'];
  const now = Date.now();
  return defaults
    .map((id, idx) => {
      const found = POPULAR_STOCKS.find((s) => s.id === id);
      if (!found) return null;
      return {
        ...found,
        addedAt: now - idx * 1000,
        pinned: idx === 0,
      } as FavoriteStock;
    })
    .filter((x): x is FavoriteStock => Boolean(x));
}

export function readFavorites(): FavoriteStock[] {
  const data = readJsonFile<FavoriteStock[]>('favorites.json', getDefaultFavorites);
  return Array.isArray(data) ? data : getDefaultFavorites();
}

export function writeFavorites(favorites: FavoriteStock[]): void {
  writeJsonFile('favorites.json', favorites);
}

export function readGroups(): WatchlistGroup[] {
  const data = readJsonFile<WatchlistGroup[]>('groups.json', () => []);
  return Array.isArray(data) ? data : [];
}

export function writeGroups(groups: WatchlistGroup[]): void {
  writeJsonFile('groups.json', groups);
}

export function readAlerts(): PriceAlert[] {
  const data = readJsonFile<PriceAlert[]>('alerts.json', () => []);
  return Array.isArray(data) ? data : [];
}

export function writeAlerts(alerts: PriceAlert[]): void {
  writeJsonFile('alerts.json', alerts);
}

export function readPositions(): Record<string, StockPosition> {
  const data = readJsonFile<Record<string, StockPosition>>('positions.json', () => ({}));
  return data && typeof data === 'object' ? data : {};
}

export function writePositions(positions: Record<string, StockPosition>): void {
  writeJsonFile('positions.json', positions);
}

export function readDrawings(): Record<string, ChartDrawing[]> {
  const data = readJsonFile<unknown>('drawings.json', () => ({}));
  return normalizeDrawingsMap(data);
}

export function writeDrawings(drawings: Record<string, ChartDrawing[]>): void {
  writeJsonFile('drawings.json', normalizeDrawingsMap(drawings));
}

export function readWindowState(): WindowBoundsState | null {
  const filePath = path.join(getStoreDir(), 'window-state.json');
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as WindowBoundsState;
    if (parsed && typeof parsed.width === 'number' && typeof parsed.height === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeWindowState(state: WindowBoundsState): void {
  writeJsonFile('window-state.json', state);
}

export function readRecentStocks(): StockIdentifier[] {
  const data = readJsonFile<StockIdentifier[]>('recent.json', () => []);
  return Array.isArray(data) ? data : [];
}

export function writeRecentStocks(stocks: StockIdentifier[]): void {
  writeJsonFile('recent.json', stocks.slice(0, 12));
}

export function readSettings(): AppSettings {
  const defaults = getDefaultSettings();
  const parsed = readJsonFile<Record<string, any>>('settings.json', () => defaults);
  if (parsed && parsed.theme && LEGACY_THEME_MAP[parsed.theme]) {
    parsed.theme = LEGACY_THEME_MAP[parsed.theme];
  }
  const merged = { ...defaults, ...(parsed || {}) };
  merged.intradayDepth = normalizeIntradayDepth(merged.intradayDepth);
  return merged;
}

export function writeSettings(settings: AppSettings): void {
  writeJsonFile('settings.json', settings);
}

export function readJournal(): JournalEntry[] {
  const data = readJsonFile<JournalEntry[]>('journal.json', () => []);
  return Array.isArray(data) ? data : [];
}

export function writeJournal(entries: JournalEntry[]): void {
  writeJsonFile('journal.json', entries);
}

export interface StoredBrokerSecrets {
  apiKey?: string;
  apiSecret?: string;
  flexToken?: string;
  bridgeToken?: string;
}

export interface StoredBrokerRecord extends BrokerConnectionSummary {
  encryptedSecretBase64: string;
}

function readRawBrokerRecords(): StoredBrokerRecord[] {
  const data = readJsonFile<StoredBrokerRecord[]>('broker-connections.json', () => []);
  return Array.isArray(data) ? data : [];
}

function writeRawBrokerRecords(records: StoredBrokerRecord[]): void {
  writeJsonFile('broker-connections.json', records);
}

const LINUX_KEYSTORE_FILE = '.luminastock-keystore';
const LINUX_FALLBACK_PREFIX = 'aes256gcm:';

function supportsLinuxKeystoreFallback(): boolean {
  return process.platform === 'linux' || process.env.LUMINA_TEST_LINUX_FALLBACK === '1';
}

function getKeystoreRootDir(): string {
  try {
    const dir = app?.getPath?.('userData');
    if (dir) {
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    }
  } catch {
    // ignore fallback
  }
  return getStoreDir();
}

function getOrCreateLinuxFallbackKey(createIfMissing: boolean): Buffer | null {
  const isolatedKeyPath = path.join(getKeystoreRootDir(), LINUX_KEYSTORE_FILE);
  const legacyKeyPath = path.join(getStoreDir(), LINUX_KEYSTORE_FILE);

  try {
    if (fs.existsSync(isolatedKeyPath)) {
      const hex = fs.readFileSync(isolatedKeyPath, 'utf-8').trim();
      const buf = Buffer.from(hex, 'hex');
      if (buf.length === 32) return buf;
    }

    // One-time secure migration of legacy keystore out of relocatable luminastock-data/
    if (legacyKeyPath !== isolatedKeyPath && fs.existsSync(legacyKeyPath)) {
      const hex = fs.readFileSync(legacyKeyPath, 'utf-8').trim();
      const buf = Buffer.from(hex, 'hex');
      if (buf.length === 32) {
        fs.mkdirSync(path.dirname(isolatedKeyPath), { recursive: true });
        fs.writeFileSync(isolatedKeyPath, hex, { encoding: 'utf-8', mode: 0o600 });
        try {
          fs.chmodSync(isolatedKeyPath, 0o600);
          fs.unlinkSync(legacyKeyPath);
        } catch {
          // ignore cleanup permission edge cases
        }
        return buf;
      }
    }

    if (!createIfMissing) return null;
    const key = crypto.randomBytes(32);
    fs.mkdirSync(path.dirname(isolatedKeyPath), { recursive: true });
    fs.writeFileSync(isolatedKeyPath, key.toString('hex'), { encoding: 'utf-8', mode: 0o600 });
    try {
      fs.chmodSync(isolatedKeyPath, 0o600);
    } catch {
      // ignore on non-POSIX fs
    }
    return key;
  } catch {
    return null;
  }
}

function sealSecretString(plainText: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(plainText).toString('base64');
  }
  if (supportsLinuxKeystoreFallback()) {
    const key = getOrCreateLinuxFallbackKey(true);
    if (key) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(plainText, 'utf-8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      return `${LINUX_FALLBACK_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
    }
  }
  throw new Error('OS credential encryption (safeStorage) is unavailable in this environment.');
}

function unsealSecretString(payload: string): string {
  if (payload.startsWith(LINUX_FALLBACK_PREFIX)) {
    const parts = payload.slice(LINUX_FALLBACK_PREFIX.length).split(':');
    if (parts.length !== 3) {
      throw new Error('Malformed local encrypted credential payload.');
    }
    const key = getOrCreateLinuxFallbackKey(false);
    if (!key) {
      throw new Error('Local keystore missing for encrypted credentials.');
    }
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf-8');
  }

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('OS credential encryption (safeStorage) is unavailable in this environment.');
  }
  return safeStorage.decryptString(Buffer.from(payload, 'base64'));
}

export function encryptBrokerSecrets(secrets: StoredBrokerSecrets): string {
  return sealSecretString(JSON.stringify(secrets));
}

export function decryptBrokerSecrets(encryptedSecretBase64: string): StoredBrokerSecrets {
  return JSON.parse(unsealSecretString(encryptedSecretBase64)) as StoredBrokerSecrets;
}

export function readBrokerConnectionSummaries(): BrokerConnectionSummary[] {
  return readRawBrokerRecords().map(({ encryptedSecretBase64: _ignored, ...summary }) => summary);
}

export function readBrokerConnectionDecrypted(
  id: string
): { summary: BrokerConnectionSummary; secrets: StoredBrokerSecrets } | null {
  const found = readRawBrokerRecords().find((r) => r.id === id);
  if (!found) return null;
  const { encryptedSecretBase64, ...summary } = found;
  return {
    summary,
    secrets: decryptBrokerSecrets(encryptedSecretBase64),
  };
}

export function upsertBrokerConnection(record: StoredBrokerRecord): BrokerConnectionSummary {
  const existing = readRawBrokerRecords();
  const idx = existing.findIndex((r) => r.id === record.id);
  const next = idx >= 0 ? existing.map((r, i) => (i === idx ? record : r)) : [record, ...existing];
  writeRawBrokerRecords(next);
  const { encryptedSecretBase64: _ignored, ...summary } = record;
  return summary;
}

export function updateBrokerConnectionStatus(
  id: string,
  patch: Partial<Pick<BrokerConnectionSummary, 'lastSyncedAt' | 'lastSyncCount' | 'lastError'>>
): BrokerConnectionSummary | null {
  const existing = readRawBrokerRecords();
  const idx = existing.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  const updated: StoredBrokerRecord = { ...existing[idx], ...patch };
  existing[idx] = updated;
  writeRawBrokerRecords(existing);
  const { encryptedSecretBase64: _ignored, ...summary } = updated;
  return summary;
}

export function deleteBrokerConnectionRecord(id: string): void {
  const existing = readRawBrokerRecords();
  writeRawBrokerRecords(existing.filter((r) => r.id !== id));
}

// ============================================================================
// CUSTOM STOCK MARKET API CONFIG (OS-Encrypted via safeStorage)
// ============================================================================

export interface StoredCustomApiRecord extends CustomStockApiConfigSummary {
  encryptedApiKeyBase64?: string;
}

export interface StoredCustomApiStore {
  schemaVersion: 2;
  activeProfileId: string | null;
  profiles: StoredCustomApiRecord[];
}

const CUSTOM_API_FILE = 'custom-market-api.json';

export function getDefaultCustomApiProfileName(provider: CustomStockApiProvider): string {
  switch (provider) {
    case 'twelvedata':
      return 'Twelve Data';
    case 'finnhub':
      return 'Finnhub';
    case 'alphavantage':
      return 'Alpha Vantage';
    case 'polygon':
      return 'Polygon.io';
    case 'custom-http':
      return 'Custom REST';
  }
}

export function getDefaultCustomApiSummary(): CustomStockApiConfigSummary {
  return {
    id: 'capi_default',
    name: 'Twelve Data',
    enabled: true,
    provider: 'twelvedata',
    baseUrl: '',
    quoteUrlTemplate: '',
    chartUrlTemplate: '',
    searchUrlTemplate: '',
    authMode: 'query',
    authHeaderName: 'X-API-Key',
    authQueryParam: 'apikey',
    fallbackToBuiltin: true,
    hasApiKey: false,
    maskedApiKey: '',
    historyCapability: 'unknown',
  };
}

export function maskSecretTail(secret?: string): string {
  const s = (secret || '').trim();
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `••••${s.slice(-4)}`;
}

export function encryptApiKeyString(apiKey: string): string {
  return sealSecretString(apiKey);
}

export function decryptApiKeyString(encryptedBase64?: string): string {
  if (!encryptedBase64) return '';
  return unsealSecretString(encryptedBase64);
}

function normalizeStoredProfile(
  raw: Partial<StoredCustomApiRecord>,
  fallbackId: string
): StoredCustomApiRecord {
  const defaults = getDefaultCustomApiSummary();
  const provider = raw.provider || defaults.provider;
  const id = (raw.id || '').trim() || fallbackId;
  const name = (raw.name || '').trim() || getDefaultCustomApiProfileName(provider);
  return {
    ...defaults,
    ...raw,
    id,
    name,
    enabled: raw.enabled !== false,
    provider,
    baseUrl: raw.baseUrl?.trim() || '',
    quoteUrlTemplate: raw.quoteUrlTemplate?.trim() || '',
    chartUrlTemplate: raw.chartUrlTemplate?.trim() || '',
    searchUrlTemplate: raw.searchUrlTemplate?.trim() || '',
    authMode: raw.authMode || 'query',
    authHeaderName: raw.authHeaderName?.trim() || 'X-API-Key',
    authQueryParam: raw.authQueryParam?.trim() || 'apikey',
    fallbackToBuiltin: raw.fallbackToBuiltin !== false,
    hasApiKey: Boolean(raw.hasApiKey && raw.encryptedApiKeyBase64),
    maskedApiKey: raw.hasApiKey && raw.encryptedApiKeyBase64 ? raw.maskedApiKey || '' : '',
    historyCapability: raw.historyCapability ?? 'unknown',
  };
}

function isLegacyProfileConfigured(raw: Partial<StoredCustomApiRecord>): boolean {
  return Boolean(
    raw.hasApiKey ||
      raw.encryptedApiKeyBase64 ||
      raw.baseUrl?.trim() ||
      raw.chartUrlTemplate?.trim() ||
      raw.quoteUrlTemplate?.trim() ||
      raw.searchUrlTemplate?.trim() ||
      (raw.provider && raw.provider !== 'twelvedata') ||
      raw.lastTestedAt !== undefined
  );
}

function orderStoreProfiles(store: StoredCustomApiStore): StoredCustomApiRecord[] {
  if (!store.activeProfileId || store.profiles.length <= 1) {
    return store.profiles;
  }
  const activeIdx = store.profiles.findIndex((p) => p.id === store.activeProfileId);
  if (activeIdx <= 0) return store.profiles;
  const active = store.profiles[activeIdx];
  return [active, ...store.profiles.filter((_p, i) => i !== activeIdx)];
}

export function readCustomApiStore(): StoredCustomApiStore {
  const filePath = path.join(getStoreDir(), CUSTOM_API_FILE);
  try {
    if (!fs.existsSync(filePath)) {
      return { schemaVersion: 2, activeProfileId: null, profiles: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as any;
    if (parsed && Array.isArray(parsed.profiles)) {
      const seen = new Set<string>();
      const profiles: StoredCustomApiRecord[] = [];
      for (let i = 0; i < parsed.profiles.length; i++) {
        const raw = parsed.profiles[i];
        if (!raw || typeof raw !== 'object') continue;
        const norm = normalizeStoredProfile(raw, i === 0 ? 'capi_default' : `capi_${i + 1}`);
        if (seen.has(norm.id)) continue;
        seen.add(norm.id);
        profiles.push(norm);
        if (profiles.length >= MAX_CUSTOM_API_PROFILES) break;
      }
      const rawActive =
        typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId.trim() : '';
      const activeProfileId = profiles.some((p) => p.id === rawActive)
        ? rawActive
        : profiles[0]?.id ?? null;
      return {
        schemaVersion: 2,
        activeProfileId,
        profiles,
      };
    }

    if (parsed && typeof parsed.provider === 'string') {
      if (!isLegacyProfileConfigured(parsed)) {
        return { schemaVersion: 2, activeProfileId: null, profiles: [] };
      }
      const migrated = normalizeStoredProfile(parsed, 'capi_default');
      return {
        schemaVersion: 2,
        activeProfileId: migrated.id,
        profiles: [migrated],
      };
    }

    return { schemaVersion: 2, activeProfileId: null, profiles: [] };
  } catch {
    return { schemaVersion: 2, activeProfileId: null, profiles: [] };
  }
}

function toSummary(rec: StoredCustomApiRecord): CustomStockApiConfigSummary {
  const { encryptedApiKeyBase64: _ignored, ...summary } = rec;
  return summary;
}

export function writeCustomApiStore(store: StoredCustomApiStore): CustomStockApiCollection {
  const seen = new Set<string>();
  const normalized: StoredCustomApiRecord[] = [];
  for (let i = 0; i < store.profiles.length; i++) {
    const rec = normalizeStoredProfile(store.profiles[i], `capi_${i + 1}`);
    if (seen.has(rec.id)) continue;
    seen.add(rec.id);
    normalized.push(rec);
    if (normalized.length >= MAX_CUSTOM_API_PROFILES) break;
  }

  const activeProfileId = normalized.some((p) => p.id === store.activeProfileId)
    ? store.activeProfileId
    : normalized[0]?.id ?? null;

  const ordered = orderStoreProfiles({
    schemaVersion: 2,
    activeProfileId,
    profiles: normalized,
  });

  const nextStore: StoredCustomApiStore = {
    schemaVersion: 2,
    activeProfileId,
    profiles: ordered,
  };
  writeJsonFile(CUSTOM_API_FILE, nextStore);

  return {
    activeProfileId,
    profiles: ordered.map(toSummary),
    maxProfiles: MAX_CUSTOM_API_PROFILES,
  };
}

export function readCustomApiCollection(): CustomStockApiCollection {
  const store = readCustomApiStore();
  const ordered = orderStoreProfiles(store);
  return {
    activeProfileId: store.activeProfileId,
    profiles: ordered.map(toSummary),
    maxProfiles: MAX_CUSTOM_API_PROFILES,
  };
}

export function readCustomApiProfileDecryptedById(
  id: string
): { summary: CustomStockApiConfigSummary; apiKey: string } | null {
  const rec = readCustomApiStore().profiles.find((p) => p.id === id);
  if (!rec) return null;
  let apiKey = '';
  if (rec.encryptedApiKeyBase64) {
    try {
      apiKey = decryptApiKeyString(rec.encryptedApiKeyBase64);
    } catch {
      apiKey = '';
    }
  }
  return { summary: toSummary(rec), apiKey };
}

export function readCustomApiProfilesDecrypted(): Array<{
  summary: CustomStockApiConfigSummary;
  apiKey: string;
}> {
  const ordered = orderStoreProfiles(readCustomApiStore());
  return ordered.map((rec) => {
    let apiKey = '';
    if (rec.encryptedApiKeyBase64) {
      try {
        apiKey = decryptApiKeyString(rec.encryptedApiKeyBase64);
      } catch {
        apiKey = '';
      }
    }
    return { summary: toSummary(rec), apiKey };
  });
}

export function readCustomApiRecord(): StoredCustomApiRecord {
  const store = readCustomApiStore();
  const ordered = orderStoreProfiles(store);
  if (ordered.length > 0) return ordered[0];
  return { ...getDefaultCustomApiSummary() };
}

export function writeCustomApiRecord(record: StoredCustomApiRecord): CustomStockApiConfigSummary {
  const store = readCustomApiStore();
  const targetId = record.id?.trim() || store.activeProfileId || 'capi_default';
  const normalized = normalizeStoredProfile({ ...record, id: targetId }, targetId);
  const existingIdx = store.profiles.findIndex((p) => p.id === targetId);
  let profiles: StoredCustomApiRecord[];
  let activeProfileId = store.activeProfileId;

  if (existingIdx >= 0) {
    profiles = store.profiles.map((p, idx) => (idx === existingIdx ? normalized : p));
  } else if (store.profiles.length < MAX_CUSTOM_API_PROFILES) {
    profiles = [...store.profiles, normalized];
    if (!activeProfileId) activeProfileId = normalized.id;
  } else {
    const activeIdx = Math.max(
      0,
      store.profiles.findIndex((p) => p.id === store.activeProfileId)
    );
    profiles = store.profiles.map((p, idx) => (idx === activeIdx ? normalized : p));
    activeProfileId = normalized.id;
  }

  const savedCollection = writeCustomApiStore({
    schemaVersion: 2,
    activeProfileId,
    profiles,
  });
  return savedCollection.profiles.find((p) => p.id === normalized.id) ?? toSummary(normalized);
}

export function readCustomApiSummary(): CustomStockApiConfigSummary {
  return toSummary(readCustomApiRecord());
}

export function readCustomApiDecrypted(): {
  summary: CustomStockApiConfigSummary;
  apiKey: string;
} {
  const rec = readCustomApiRecord();
  let apiKey = '';
  if (rec.encryptedApiKeyBase64) {
    try {
      apiKey = decryptApiKeyString(rec.encryptedApiKeyBase64);
    } catch {
      apiKey = '';
    }
  }
  return { summary: toSummary(rec), apiKey };
}

// ============================================================================
// AI COPILOT CONFIG (BYOK / Local Ollama — OS-Encrypted via safeStorage)
// ============================================================================

export interface StoredAiCopilotRecord extends AiCopilotConfigSummary {
  encryptedApiKeyBase64?: string;
}

const AI_COPILOT_FILE = 'ai-copilot.json';

export function getDefaultAiConfigSummary(): AiCopilotConfigSummary {
  return {
    enabled: false,
    preset: 'ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5:7b',
    hasApiKey: false,
    maskedApiKey: '',
    temperature: 0.2,
  };
}

function toAiSummary(rec: StoredAiCopilotRecord): AiCopilotConfigSummary {
  const { encryptedApiKeyBase64, ...summary } = rec;
  return {
    ...getDefaultAiConfigSummary(),
    ...summary,
    hasApiKey: Boolean(encryptedApiKeyBase64 && summary.hasApiKey),
    maskedApiKey: encryptedApiKeyBase64 ? summary.maskedApiKey : '',
  };
}

export function readAiConfigRecord(): StoredAiCopilotRecord {
  const defaults = getDefaultAiConfigSummary();
  const parsed = readJsonFile<Partial<StoredAiCopilotRecord>>(AI_COPILOT_FILE, () => ({}));
  return {
    ...defaults,
    ...parsed,
    enabled: Boolean(parsed.enabled),
    preset: parsed.preset || defaults.preset,
    baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim() ? parsed.baseUrl.trim() : defaults.baseUrl,
    model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : defaults.model,
    hasApiKey: Boolean(parsed.hasApiKey && parsed.encryptedApiKeyBase64),
    maskedApiKey: parsed.maskedApiKey || '',
    temperature:
      typeof parsed.temperature === 'number' && Number.isFinite(parsed.temperature)
        ? Math.max(0, Math.min(1, parsed.temperature))
        : defaults.temperature,
  };
}

export function readAiConfigSummary(): AiCopilotConfigSummary {
  return toAiSummary(readAiConfigRecord());
}

export function readAiConfigDecrypted(): {
  summary: AiCopilotConfigSummary;
  apiKey: string;
} {
  const rec = readAiConfigRecord();
  let apiKey = '';
  if (rec.encryptedApiKeyBase64) {
    try {
      apiKey = decryptApiKeyString(rec.encryptedApiKeyBase64);
    } catch {
      apiKey = '';
    }
  }
  return { summary: toAiSummary(rec), apiKey };
}

export function writeAiConfigRecord(record: StoredAiCopilotRecord): AiCopilotConfigSummary {
  const defaults = getDefaultAiConfigSummary();
  const cleanRecord: StoredAiCopilotRecord = {
    ...defaults,
    ...record,
    enabled: Boolean(record.enabled),
    baseUrl: record.baseUrl.trim(),
    model: record.model.trim(),
    hasApiKey: Boolean(record.hasApiKey && record.encryptedApiKeyBase64),
    maskedApiKey: record.encryptedApiKeyBase64 ? record.maskedApiKey : '',
  };
  writeJsonFile(AI_COPILOT_FILE, cleanRecord);
  return toAiSummary(cleanRecord);
}

// ============================================================================
// MENTION SPIKE ALERT (optional, off by default — API key sealed via safeStorage)
// ============================================================================

export interface StoredMentionSpikeRecord {
  enabled: boolean;
  hasApiKey: boolean;
  maskedApiKey: string;
  encryptedApiKeyBase64?: string;
  historyDays?: number;
  historyDaysAt?: number;
  lastCheckDay?: string;
  lastCheckAt?: number;
  lastSpikeCount?: number;
  notified?: Record<string, string>;
}

const MENTION_SPIKE_FILE = 'mention-spike.json';
const UTC_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getDefaultMentionSpikeRecord(): StoredMentionSpikeRecord {
  return { enabled: false, hasApiKey: false, maskedApiKey: '' };
}

export function readMentionSpikeRecord(): StoredMentionSpikeRecord {
  // Read-only: an unused feature must not create any file on disk.
  let parsed: Partial<StoredMentionSpikeRecord> = {};
  try {
    const filePath = path.join(getStoreDir(), MENTION_SPIKE_FILE);
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (raw && typeof raw === 'object') parsed = raw;
    }
  } catch {
    parsed = {};
  }

  const notified: Record<string, string> = {};
  if (parsed.notified && typeof parsed.notified === 'object') {
    for (const [key, day] of Object.entries(parsed.notified)) {
      if (typeof day === 'string' && UTC_DAY_RE.test(day)) notified[key] = day;
    }
  }

  return {
    enabled: Boolean(parsed.enabled),
    hasApiKey: Boolean(parsed.hasApiKey && parsed.encryptedApiKeyBase64),
    maskedApiKey: parsed.encryptedApiKeyBase64 ? String(parsed.maskedApiKey || '') : '',
    encryptedApiKeyBase64:
      typeof parsed.encryptedApiKeyBase64 === 'string' && parsed.encryptedApiKeyBase64
        ? parsed.encryptedApiKeyBase64
        : undefined,
    historyDays:
      typeof parsed.historyDays === 'number' && Number.isFinite(parsed.historyDays)
        ? parsed.historyDays
        : undefined,
    historyDaysAt:
      typeof parsed.historyDaysAt === 'number' && Number.isFinite(parsed.historyDaysAt)
        ? parsed.historyDaysAt
        : undefined,
    lastCheckDay:
      typeof parsed.lastCheckDay === 'string' && UTC_DAY_RE.test(parsed.lastCheckDay)
        ? parsed.lastCheckDay
        : undefined,
    lastCheckAt:
      typeof parsed.lastCheckAt === 'number' && Number.isFinite(parsed.lastCheckAt)
        ? parsed.lastCheckAt
        : undefined,
    lastSpikeCount:
      typeof parsed.lastSpikeCount === 'number' && Number.isFinite(parsed.lastSpikeCount)
        ? parsed.lastSpikeCount
        : undefined,
    notified,
  };
}

export function toMentionSpikeSummary(rec: StoredMentionSpikeRecord): MentionSpikeConfigSummary {
  return {
    enabled: rec.enabled,
    hasApiKey: rec.hasApiKey,
    maskedApiKey: rec.hasApiKey ? rec.maskedApiKey : '',
    lastCheckAt: rec.lastCheckAt,
    lastSpikeCount: rec.lastSpikeCount,
  };
}

export function readMentionSpikeApiKey(rec: StoredMentionSpikeRecord): string {
  if (!rec.encryptedApiKeyBase64) return '';
  try {
    return decryptApiKeyString(rec.encryptedApiKeyBase64);
  } catch {
    return '';
  }
}

export function writeMentionSpikeRecord(record: StoredMentionSpikeRecord): MentionSpikeConfigSummary {
  const clean: StoredMentionSpikeRecord = {
    ...record,
    enabled: Boolean(record.enabled),
    hasApiKey: Boolean(record.hasApiKey && record.encryptedApiKeyBase64),
    maskedApiKey: record.encryptedApiKeyBase64 ? record.maskedApiKey : '',
  };
  writeJsonFile(MENTION_SPIKE_FILE, clean);
  return toMentionSpikeSummary(clean);
}

// ============================================================================
// OPTIONAL THIRD-PARTY NEWS PROVIDER (off by default — sealed via safeStorage)
// ============================================================================

export interface StoredNewsProviderRecord {
  enabled: boolean;
  provider: NewsApiProvider;
  hasApiKey: boolean;
  maskedApiKey: string;
  encryptedApiKeyBase64?: string;
  customUrlTemplate?: string;
}

const NEWS_PROVIDER_FILE = 'news-provider.json';
const NEWS_API_PROVIDERS: readonly NewsApiProvider[] = [
  'finnhub',
  'marketaux',
  'alphavantage',
  'alphai',
  'custom-http',
];

export function getDefaultNewsProviderRecord(): StoredNewsProviderRecord {
  return {
    enabled: false,
    provider: 'finnhub',
    hasApiKey: false,
    maskedApiKey: '',
  };
}

export function newsProviderFileExists(): boolean {
  try {
    return fs.existsSync(path.join(getStoreDir(), NEWS_PROVIDER_FILE));
  } catch {
    return false;
  }
}

export function readNewsProviderRecord(): StoredNewsProviderRecord {
  // Read-only: an unused feature must not create any file on disk.
  let parsed: Partial<StoredNewsProviderRecord> = {};
  try {
    const filePath = path.join(getStoreDir(), NEWS_PROVIDER_FILE);
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (raw && typeof raw === 'object') parsed = raw;
    }
  } catch {
    parsed = {};
  }

  const provider: NewsApiProvider =
    typeof parsed.provider === 'string' &&
    NEWS_API_PROVIDERS.includes(parsed.provider as NewsApiProvider)
      ? (parsed.provider as NewsApiProvider)
      : 'finnhub';

  const hasEncrypted =
    typeof parsed.encryptedApiKeyBase64 === 'string' && parsed.encryptedApiKeyBase64.length > 0;

  return {
    enabled: Boolean(parsed.enabled),
    provider,
    hasApiKey: Boolean(parsed.hasApiKey && hasEncrypted),
    maskedApiKey: hasEncrypted ? String(parsed.maskedApiKey || '') : '',
    encryptedApiKeyBase64: hasEncrypted ? parsed.encryptedApiKeyBase64 : undefined,
    customUrlTemplate:
      typeof parsed.customUrlTemplate === 'string' && parsed.customUrlTemplate.trim()
        ? parsed.customUrlTemplate.trim()
        : undefined,
  };
}

export function toNewsProviderSummary(rec: StoredNewsProviderRecord): NewsProviderConfigSummary {
  return {
    enabled: rec.enabled,
    provider: rec.provider,
    hasApiKey: rec.hasApiKey,
    maskedApiKey: rec.hasApiKey ? rec.maskedApiKey : '',
    customUrlTemplate: rec.customUrlTemplate,
  };
}

export function readNewsProviderApiKey(rec: StoredNewsProviderRecord): string {
  if (!rec.encryptedApiKeyBase64) return '';
  try {
    return decryptApiKeyString(rec.encryptedApiKeyBase64);
  } catch {
    return '';
  }
}

export function writeNewsProviderRecord(
  record: StoredNewsProviderRecord
): NewsProviderConfigSummary {
  const clean: StoredNewsProviderRecord = {
    enabled: Boolean(record.enabled),
    provider: NEWS_API_PROVIDERS.includes(record.provider) ? record.provider : 'finnhub',
    hasApiKey: Boolean(record.hasApiKey && record.encryptedApiKeyBase64),
    maskedApiKey: record.encryptedApiKeyBase64 ? record.maskedApiKey : '',
    encryptedApiKeyBase64: record.encryptedApiKeyBase64 || undefined,
    customUrlTemplate:
      record.customUrlTemplate && record.customUrlTemplate.trim()
        ? record.customUrlTemplate.trim()
        : undefined,
  };
  writeJsonFile(NEWS_PROVIDER_FILE, clean);
  return toNewsProviderSummary(clean);
}
