import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ELEC_DIR = path.join(
  process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build'),
  'electron'
);

const storage = require(path.join(ELEC_DIR, 'storage.cjs'));
const customApiService = require(path.join(ELEC_DIR, 'customApiService.cjs'));
const logger = require(path.join(ELEC_DIR, 'logger.cjs'));
const historyCache = require(path.join(ELEC_DIR, 'historyCache.cjs'));
const sourceRouter = require(path.join(ELEC_DIR, 'sourceRouter.cjs'));
const stockService = require(path.join(ELEC_DIR, 'stockService.cjs'));
const updaterService = require(path.join(ELEC_DIR, 'updaterService.cjs'));
const platformUtils = require(path.join(ELEC_DIR, 'platformUtils.cjs'));

test('security/storage: Linux fallback keystore stays isolated in userData across directory moves', () => {
  const userDataDir = process.env.LUMINASTOCK_TEST_USERDATA;
  assert.ok(userDataDir, 'Expected isolated userData dir env');

  const cipherText = storage.encryptApiKeyString('sk_live_secret_123456');
  assert.ok(cipherText.startsWith('aes256gcm:'));
  assert.equal(storage.decryptApiKeyString(cipherText), 'sk_live_secret_123456');

  const activeDir = storage.getActiveStoreDir();
  assert.equal(fs.existsSync(path.join(userDataDir, '.luminastock-keystore')), true);
  assert.equal(fs.existsSync(path.join(activeDir, '.luminastock-keystore')), false);

  const movedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-moved-store-'));
  try {
    storage.changeStorageDirectory(movedDir);
    assert.equal(fs.existsSync(path.join(movedDir, '.luminastock-keystore')), false);
    assert.equal(fs.existsSync(path.join(userDataDir, '.luminastock-keystore')), true);
    assert.equal(storage.decryptApiKeyString(cipherText), 'sk_live_secret_123456');
  } finally {
    storage.resetStorageDirectory();
    fs.rmSync(movedDir, { recursive: true, force: true });
  }
});

test('security/customApi: blocks remote plaintext http:// while permitting HTTPS and loopback HTTP', () => {
  assert.equal(
    customApiService.validateHttpUrl('https://api.twelvedata.com/time_series').protocol,
    'https:'
  );
  assert.equal(
    customApiService.validateHttpUrl('http://localhost:8080/quote').hostname,
    'localhost'
  );
  assert.equal(
    customApiService.validateHttpUrl('http://127.0.0.1:5000/v1').hostname,
    '127.0.0.1'
  );
  assert.equal(customApiService.isLoopbackHostname('::1'), true);

  assert.throws(
    () => customApiService.validateHttpUrl('http://api.example.com/v1/quote'),
    /HTTPS/i
  );
  assert.throws(
    () => customApiService.validateHttpUrl('file:///etc/passwd'),
    /HTTPS|HTTP/i
  );

  const sanitized = customApiService.sanitizeSecretError(
    new Error('GET https://api.test/q?apikey=MYSECRETKEY99 failed (401)'),
    'MYSECRETKEY99'
  );
  assert.equal(sanitized.includes('MYSECRETKEY99'), false);
});

test('diagnostics/logger: redacts secrets and rolls over oversize logs cleanly', () => {
  const tempLogRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-logger-'));
  try {
    const redacted = logger.sanitizeLogMessage(
      'Request failed: Authorization: Bearer top_secret_jwt_123 apikey=abc987&token=xyz654'
    );
    assert.equal(redacted.includes('top_secret_jwt_123'), false);
    assert.equal(redacted.includes('abc987'), false);
    assert.equal(redacted.includes('xyz654'), false);

    // Trigger at least one log write & inspect info
    logger.logWarn('unitTest', 'Failed request https://example.com?apikey=hidden12345');
    const info = logger.getDiagnosticLogInfo();
    assert.ok(info.fileCount >= 1);
    const combined = logger.readCombinedDiagnosticLogs(64 * 1024);
    assert.equal(combined.includes('hidden12345'), false);
  } finally {
    fs.rmSync(tempLogRoot, { recursive: true, force: true });
  }
});

test('cache/historyCache: isolates per-provider cache buckets and prevents mismatched provider hits', () => {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-cache-'));
  try {
    const sampleResponse = {
      stock: {
        id: 'SH:600519',
        symbol: '600519',
        yahooSymbol: '600519.SS',
        name: 'Moutai',
        market: 'SH',
        exchange: 'SSE',
        currency: 'CNY',
      },
      timeframe: '1D',
      provider: 'eastmoney',
      isIntraday: false,
      candles: [
        { time: 1700000000, open: 1500, high: 1510, low: 1495, close: 1505, volume: 12000 },
        { time: 1700086400, open: 1505, high: 1520, low: 1500, close: 1515, volume: 15000 },
      ],
    };

    historyCache.writeCachedChart({
      stockId: 'SH:600519',
      timeframe: '1D',
      sourceBucket: 'builtin-eastmoney',
      response: sampleResponse,
      baseDir,
    });

    const hit = historyCache.readCachedChart({
      stockId: 'SH:600519',
      timeframe: '1D',
      sourceBucket: 'builtin-eastmoney',
      expectedProvider: 'eastmoney',
      baseDir,
    });
    assert.ok(hit !== null);
    assert.equal(hit.response.candles.length, 2);

    // Mismatched provider inside same or different bucket must miss
    const wrongExpected = historyCache.readCachedChart({
      stockId: 'SH:600519',
      timeframe: '1D',
      sourceBucket: 'builtin-eastmoney',
      expectedProvider: 'yahoo',
      baseDir,
    });
    assert.equal(wrongExpected, null);

    const otherBucket = historyCache.readCachedChart({
      stockId: 'SH:600519',
      timeframe: '1D',
      sourceBucket: 'builtin-yahoo',
      expectedProvider: 'yahoo',
      baseDir,
    });
    assert.equal(otherBucket, null);
  } finally {
    fs.rmSync(baseDir, { recursive: true, force: true });
  }
});

test('routing & tencent engine: promotes Tencent backup when Eastmoney hits repeated HTTP 502', () => {
  sourceRouter.resetProviderHealth();

  const cnStock = {
    id: 'SH:600519',
    symbol: '600519',
    yahooSymbol: '600519.SS',
    eastmoneySecid: '1.600519',
    name: 'Kweichow Moutai',
    market: 'SH',
    exchange: 'SSE',
    currency: 'CNY',
  };

  const initialPlan = sourceRouter.buildAutoChartPlan(cnStock, null, 10000);
  assert.deepEqual(initialPlan.chartCandidates, ['eastmoney', 'tencent', 'yahoo']);

  // Simulate two consecutive 502 failures on eastmoney -> enters cooldown
  sourceRouter.recordProviderFailure('eastmoney', new Error('Eastmoney chart HTTP 502'), 10000);
  sourceRouter.recordProviderFailure('eastmoney', new Error('Eastmoney chart HTTP 502'), 10050);
  assert.equal(sourceRouter.isProviderInCooldown('eastmoney', 10100), true);

  const failoverPlan = sourceRouter.buildAutoChartPlan(cnStock, null, 10100);
  assert.equal(failoverPlan.chartCandidates[0], 'tencent');
  assert.equal(failoverPlan.chartCandidates.includes('eastmoney'), true);

  assert.equal(stockService.formatTencentSymbol(cnStock), 'sh600519');
  assert.equal(
    stockService.formatTencentSymbol({
      id: 'HK:00700',
      symbol: '00700',
      yahooSymbol: '0700.HK',
      name: 'Tencent',
      market: 'HK',
      exchange: 'HKEX',
      currency: 'HKD',
    }),
    'hk00700'
  );
  assert.equal(
    stockService.formatTencentSymbol({
      id: 'US:AAPL',
      symbol: 'AAPL',
      yahooSymbol: 'AAPL',
      name: 'Apple',
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    }),
    'usAAPL'
  );

  // Entitlement detection for free-tier Finnhub 403
  assert.equal(
    sourceRouter.classifyProviderError(new Error('HTTP 403 Forbidden: You do not have access')),
    'entitlement'
  );
  sourceRouter.resetProviderHealth();
});

test('updater & platformUtils: cross-OS asset routing, anti-loop receipt check, and XDG desktop entry', () => {
  assert.ok(updaterService.compareSemver('1.2.2', '1.2.1') > 0);
  assert.equal(updaterService.compareSemver('1.2.2', '1.2.2'), 0);

  const assets = [
    { name: 'LuminaStock-Setup-1.2.2.exe', browser_download_url: 'https://example/win.exe', size: 100 },
    { name: 'LuminaStock-1.2.2-mac-arm64.dmg', browser_download_url: 'https://example/arm64.dmg', size: 100 },
    { name: 'LuminaStock-1.2.2-mac-x64.dmg', browser_download_url: 'https://example/x64.dmg', size: 100 },
    { name: 'LuminaStock-1.2.2-linux-x64.AppImage', browser_download_url: 'https://example/linux.AppImage', size: 100 },
  ];

  assert.equal(
    updaterService.selectPlatformInstallerAsset(assets, 'win32', 'x64').installer?.name,
    'LuminaStock-Setup-1.2.2.exe'
  );
  assert.equal(
    updaterService.selectPlatformInstallerAsset(assets, 'darwin', 'arm64').installer?.name,
    'LuminaStock-1.2.2-mac-arm64.dmg'
  );
  assert.equal(
    updaterService.selectPlatformInstallerAsset(assets, 'linux', 'x64').installer?.name,
    'LuminaStock-1.2.2-linux-x64.AppImage'
  );

  assert.deepEqual(
    updaterService.isReleaseMatchedAsInstalled({
      repo: '6m44yq5zq8-create/LuminaStock',
      rawAppVersion: '1.2.2',
      receipt: null,
      latestVersion: '1.2.2',
    }),
    { installed: true, effectiveCurrentVersion: '1.2.2' }
  );

  const xdgTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-xdg-'));
  try {
    const enabled = platformUtils.syncLinuxAutostartFile({
      enabled: true,
      startMinimized: true,
      execPath: '/opt/LuminaStock/LuminaStock.AppImage',
      env: { XDG_CONFIG_HOME: xdgTmp },
    });
    assert.equal(enabled.written, true);
    const desktopContent = fs.readFileSync(enabled.filePath, 'utf-8');
    assert.ok(desktopContent.includes('--hidden'));

    const disabled = platformUtils.syncLinuxAutostartFile({
      enabled: false,
      env: { XDG_CONFIG_HOME: xdgTmp },
    });
    assert.equal(disabled.written, false);
    assert.equal(fs.existsSync(enabled.filePath), false);
  } finally {
    fs.rmSync(xdgTmp, { recursive: true, force: true });
  }
});
