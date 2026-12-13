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
const UTIL_DIR = path.join(
  process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build'),
  'utils'
);

const storage = require(path.join(ELEC_DIR, 'storage.cjs'));
const customApiService = require(path.join(ELEC_DIR, 'customApiService.cjs'));
const brokerService = require(path.join(ELEC_DIR, 'brokerService.cjs'));
const logger = require(path.join(ELEC_DIR, 'logger.cjs'));
const historyCache = require(path.join(ELEC_DIR, 'historyCache.cjs'));
const sourceRouter = require(path.join(ELEC_DIR, 'sourceRouter.cjs'));
const stockService = require(path.join(ELEC_DIR, 'stockService.cjs'));
const cryptoService = require(path.join(ELEC_DIR, 'cryptoService.cjs'));
const updaterService = require(path.join(ELEC_DIR, 'updaterService.cjs'));
const platformUtils = require(path.join(ELEC_DIR, 'platformUtils.cjs'));
const aiService = require(path.join(ELEC_DIR, 'aiService.cjs'));
const cryptoUtils = require(path.join(UTIL_DIR, 'cryptoUtils.cjs'));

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

test('broker & transport hardening: IBKR XML response validation and HTTPS-only Eastmoney hosts', () => {
  const retryRes = brokerService.validateIbkrStatementResponse(
    '<FlexStatementResponse status="Fail"><ErrorCode>1019</ErrorCode><ErrorMessage>Generation in progress</ErrorMessage></FlexStatementResponse>'
  );
  assert.equal(retryRes.ready, false);
  assert.equal(retryRes.retryable, true);

  assert.deepEqual(
    brokerService.validateIbkrStatementResponse(
      '<FlexQueryResponse queryName="Positions"><FlexStatements /></FlexQueryResponse>'
    ),
    { ready: true, retryable: false }
  );

  const errRes = brokerService.validateIbkrStatementResponse(
    '<FlexStatementResponse status="Fail"><ErrorCode>1012</ErrorCode><ErrorMessage>Token expired</ErrorMessage></FlexStatementResponse>'
  );
  assert.equal(errRes.ready, false);
  assert.equal(errRes.retryable, false);
  assert.match(errRes.error || '', /Token expired/);

  const htmlRes = brokerService.validateIbkrStatementResponse(
    '<html><body>502 Bad Gateway</body></html>'
  );
  assert.equal(htmlRes.ready, false);
  assert.equal(htmlRes.retryable, false);
  assert.match(htmlRes.error || '', /Unexpected IBKR/i);

  assert.ok(
    Array.isArray(stockService.EASTMONEY_HIS_HOSTS) &&
      stockService.EASTMONEY_HIS_HOSTS.length >= 2
  );
  for (const host of stockService.EASTMONEY_HIS_HOSTS) {
    assert.ok(host.startsWith('https://'), `Expected HTTPS host, got ${host}`);
  }
});

test('security/customApi: unsaved testCustomApiConnection probe does not overwrite saved config or health', async () => {
  sourceRouter.resetProviderHealth();
  const prevFetch = globalThis.fetch;
  try {
    const saved = customApiService.saveCustomApiSettings({
      provider: 'finnhub',
      apiKey: 'saved_real_key_1234',
      fallbackToBuiltin: true,
    });
    assert.equal(storage.readCustomApiRecord().lastTestedAt, undefined);

    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Map(),
      text: async () => JSON.stringify({ error: 'Invalid API key' }),
      json: async () => ({ error: 'Invalid API key' }),
    });

    const probe = await customApiService.testCustomApiConnection(
      {
        provider: 'finnhub',
        apiKey: 'unsaved_probe_key_999',
        fallbackToBuiltin: true,
      },
      'AAPL'
    );
    assert.equal(probe.ok, false);

    // Saved record and provider health must remain completely untouched by the unsaved probe
    const afterRecord = storage.readCustomApiRecord();
    assert.equal(afterRecord.lastTestedAt, undefined);
    assert.equal(afterRecord.lastTestOk, undefined);

    const snap = sourceRouter.getDataSourceHealthSnapshot(saved);
    const finnhubHealth = snap.find((entry) => entry.provider === 'finnhub');
    assert.equal(finnhubHealth?.consecutiveFailures ?? 0, 0);
    assert.equal(finnhubHealth?.healthy ?? true, true);
  } finally {
    globalThis.fetch = prevFetch;
    sourceRouter.resetProviderHealth();
    storage.writeCustomApiStore({ schemaVersion: 2, activeProfileId: null, profiles: [] });
  }
});

test('customApi v2: legacy v1 migration, max 3 profile cap, priority/toggle/delete, and failover isolation', async () => {
  sourceRouter.resetProviderHealth();
  const prevFetch = globalThis.fetch;
  const storePath = path.join(storage.getActiveStoreDir(), 'custom-market-api.json');

  try {
    // 1. Legacy v1 single-object migration
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    fs.writeFileSync(
      storePath,
      JSON.stringify({
        provider: 'twelvedata',
        authMode: 'query',
        authHeaderName: 'X-API-Key',
        authQueryParam: 'apikey',
        fallbackToBuiltin: true,
        hasApiKey: true,
        maskedApiKey: '••••v199',
        encryptedApiKeyBase64: storage.encryptApiKeyString('legacy_v1_secret_99'),
        historyCapability: 'full',
      }),
      'utf-8'
    );

    const migrated = storage.readCustomApiCollection();
    assert.equal(migrated.maxProfiles, 3);
    assert.equal(migrated.profiles.length, 1);
    assert.equal(migrated.activeProfileId, 'capi_default');
    assert.equal(migrated.profiles[0].name, 'Twelve Data');
    assert.equal(migrated.profiles[0].enabled, true);
    assert.equal(migrated.profiles[0].hasApiKey, true);
    assert.equal(storage.readCustomApiSummary().id, 'capi_default');
    assert.equal(
      storage.readCustomApiProfileDecryptedById('capi_default')?.apiKey,
      'legacy_v1_secret_99'
    );

    // 2. Add up to 3 profiles + enforce cap of 3 + priority/toggle/delete
    storage.writeCustomApiStore({ schemaVersion: 2, activeProfileId: null, profiles: [] });

    const c1 = customApiService.saveCustomApiProfile({
      provider: 'twelvedata',
      apiKey: 'td_key_primary_1111',
      fallbackToBuiltin: true,
    });
    assert.equal(c1.profiles.length, 1);
    assert.equal(c1.profiles[0].name, 'Twelve Data');
    const p1 = c1.profiles[0];

    const c2 = customApiService.saveCustomApiProfile({
      provider: 'twelvedata',
      apiKey: 'td_key_backup_2222',
      fallbackToBuiltin: true,
    });
    assert.equal(c2.profiles.length, 2);
    const p2 = c2.profiles.find((p) => p.id !== p1.id);
    assert.ok(p2, 'Expected second profile');
    assert.equal(p2.name, 'Twelve Data #2');

    const c3 = customApiService.saveCustomApiProfile({
      name: 'Finnhub Quote',
      provider: 'finnhub',
      apiKey: 'fh_key_quote_3333',
      fallbackToBuiltin: true,
    });
    assert.equal(c3.profiles.length, 3);
    const p3 = c3.profiles.find((p) => p.id !== p1.id && p.id !== p2.id);
    assert.ok(p3, 'Expected third profile');

    // Reject 4th profile
    assert.throws(
      () =>
        customApiService.saveCustomApiProfile({
          provider: 'polygon',
          apiKey: 'poly_key_4444',
        }),
      /Maximum 3/i
    );

    // Set primary & reorder
    const afterSetPrimary = customApiService.setActiveCustomApiProfile(p2.id);
    assert.equal(afterSetPrimary.activeProfileId, p2.id);
    assert.equal(afterSetPrimary.profiles[0].id, p2.id);

    const afterReorder = customApiService.reorderCustomApiProfiles([p3.id, p1.id, p2.id]);
    assert.deepEqual(
      afterReorder.profiles.map((p) => p.id),
      [p3.id, p1.id, p2.id]
    );
    assert.equal(afterReorder.activeProfileId, p3.id);

    // Pausing p1 without re-sending apiKey keeps hasApiKey intact
    const afterPause = customApiService.saveCustomApiProfile({
      id: p1.id,
      name: p1.name,
      enabled: false,
      provider: p1.provider,
      fallbackToBuiltin: true,
    });
    const pausedP1 = afterPause.profiles.find((p) => p.id === p1.id);
    assert.equal(pausedP1?.enabled, false);
    assert.equal(pausedP1?.hasApiKey, true);
    assert.equal(storage.readCustomApiProfileDecryptedById(p1.id)?.apiKey, 'td_key_primary_1111');

    // Deleting active profile reassigns activeProfileId cleanly
    const afterDelete = customApiService.deleteCustomApiProfile(p3.id);
    assert.equal(afterDelete.profiles.length, 2);
    assert.equal(afterDelete.activeProfileId, afterDelete.profiles[0].id);

    // 3. Per-profile health isolation & failover across two twelvedata profiles + quote-only finnhub
    sourceRouter.resetProviderHealth();
    const profA = { ...p1, enabled: true, historyCapability: 'full' };
    const profB = { ...p2, enabled: true, historyCapability: 'full' };
    const profC = { ...p3, enabled: true, historyCapability: 'quote-only' };
    const usStock = {
      id: 'US:AAPL',
      symbol: 'AAPL',
      yahooSymbol: 'AAPL',
      name: 'Apple',
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    };

    const keyA = sourceRouter.getCustomProfileHealthKey(profA);
    sourceRouter.recordProviderFailure(keyA, new Error('HTTP 429 rate limit exceeded'), 50000);
    assert.equal(sourceRouter.isCustomProfileInCooldown(profA, 50100), true);
    assert.equal(sourceRouter.isCustomProfileInCooldown(profB, 50100), false);

    const chartPlan = sourceRouter.buildAutoChartPlan(usStock, [profA, profB, profC], 50100);
    assert.deepEqual(
      chartPlan.customChartProfiles.map((p) => p.id),
      [profB.id]
    );
    assert.deepEqual(
      chartPlan.quoteOnlyProfiles.map((p) => p.id),
      [profC.id]
    );
    assert.equal(chartPlan.enrichQuoteWithCustom, true);
    assert.equal(chartPlan.steps[0].kind, 'custom');
    assert.equal(chartPlan.steps[0].profile.id, profB.id);

    const quotePlan = sourceRouter.buildAutoQuoteProfilePlan(usStock, [profA, profB, profC], 50100);
    assert.deepEqual(
      quotePlan.filter((s) => s.kind === 'custom').map((s) => s.profile.id),
      [profB.id, profC.id]
    );

    const healthSnap = sourceRouter.getDataSourceHealthSnapshot([profA, profB, profC], 50100);
    const snapA = healthSnap.find((e) => e.id === profA.id);
    const snapB = healthSnap.find((e) => e.id === profB.id);
    assert.equal(snapA?.healthy, false);
    assert.equal(snapA?.inCooldown, true);
    assert.equal(snapA?.label, profA.name);
    assert.equal(snapB?.healthy, true);
    assert.equal(snapB?.inCooldown, false);

    // 4. Unsaved new-profile test probe without id or apiKey must NOT borrow any saved profile's key
    let fetchedUrls = 0;
    globalThis.fetch = async () => {
      fetchedUrls++;
      throw new Error('Should not perform HTTP call without API key');
    };

    const probeNoKey = await customApiService.testCustomApiConnection(
      {
        provider: 'twelvedata',
        fallbackToBuiltin: true,
      },
      'AAPL'
    );
    assert.equal(probeNoKey.ok, false);
    assert.equal(fetchedUrls, 0);
    assert.match(probeNoKey.message, /API Key is required/i);
  } finally {
    globalThis.fetch = prevFetch;
    sourceRouter.resetProviderHealth();
    storage.writeCustomApiStore({ schemaVersion: 2, activeProfileId: null, profiles: [] });
  }
});

test('smart auto hardening: not-found isolation, failure decay, latency recency, intraday Tencent demotion & index guard', () => {
  sourceRouter.resetProviderHealth();
  try {
    // 1. Symbol-level not-found misses must not penalize provider health or trigger cooldown
    assert.equal(
      sourceRouter.classifyProviderError(new Error('HTTP 404 Not Found for DELISTED')),
      'not-found'
    );
    assert.equal(
      sourceRouter.classifyProviderError(new Error('Empty Eastmoney klines for 1.600519')),
      'not-found'
    );

    const k1 = sourceRouter.recordProviderFailure(
      'yahoo',
      new Error('HTTP 404 Not Found for FOO'),
      10_000
    );
    const k2 = sourceRouter.recordProviderFailure(
      'yahoo',
      new Error('No data found, symbol may be delisted'),
      10_050
    );
    assert.equal(k1, 'not-found');
    assert.equal(k2, 'not-found');
    assert.equal(sourceRouter.isProviderInCooldown('yahoo', 10_100), false);
    assert.equal(
      sourceRouter.getDataSourceHealthSnapshot(null, 10_100).find((e) => e.provider === 'yahoo')
        ?.consecutiveFailures,
      0
    );

    // 2. Stale transient failures (>10 min apart) must decay instead of accumulating cooldown
    sourceRouter.resetProviderHealth();
    sourceRouter.recordProviderFailure('eastmoney', new Error('ECONNRESET timeout'), 10_000);
    sourceRouter.recordProviderFailure(
      'eastmoney',
      new Error('ECONNRESET timeout'),
      10_000 + 11 * 60 * 1000
    );
    assert.equal(
      sourceRouter.isProviderInCooldown('eastmoney', 10_000 + 11 * 60 * 1000 + 50),
      false
    );

    // Two transient failures closely spaced (50ms apart) still trigger cooldown
    sourceRouter.recordProviderFailure(
      'eastmoney',
      new Error('ECONNRESET timeout'),
      10_000 + 11 * 60 * 1000 + 50
    );
    assert.equal(
      sourceRouter.isProviderInCooldown('eastmoney', 10_000 + 11 * 60 * 1000 + 100),
      true
    );

    // 3. Yahoo latency tie-breaker self-heals after 5 minutes without stalling permanently
    sourceRouter.resetProviderHealth();
    const usStock = {
      id: 'US:AAPL',
      symbol: 'AAPL',
      yahooSymbol: 'AAPL',
      eastmoneySecid: '105.AAPL',
      name: 'Apple Inc.',
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    };
    sourceRouter.recordProviderSuccess('yahoo', 2500, 10_000);
    sourceRouter.recordProviderSuccess('eastmoney', 200, 10_000);

    const demotedPlan = sourceRouter.buildAutoChartPlan(usStock, null, 20_000);
    assert.equal(demotedPlan.chartCandidates[0], 'eastmoney');

    const healedPlan = sourceRouter.buildAutoChartPlan(usStock, null, 370_000);
    assert.equal(healedPlan.chartCandidates[0], 'yahoo');

    // 4. Intraday multi-bar timeframes (5D / 15m / 1H) prioritize Yahoo over daily-only Tencent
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
    const intradayPlan = sourceRouter.buildAutoChartPlan(cnStock, null, 10_000, '15m');
    assert.deepEqual(intradayPlan.chartCandidates, ['eastmoney', 'yahoo', 'tencent']);

    const dailyPlan = sourceRouter.buildAutoChartPlan(cnStock, null, 10_000, '1M');
    assert.deepEqual(dailyPlan.chartCandidates, ['eastmoney', 'tencent', 'yahoo']);

    // 5. Index symbol guard: skips non-REST custom APIs for indices while keeping custom-http
    const spxIndex = {
      id: 'US:SPX',
      symbol: '^GSPC',
      yahooSymbol: '^GSPC',
      eastmoneySecid: '100.SPX',
      name: 'S&P 500',
      market: 'US',
      exchange: 'SNP',
      currency: 'USD',
      assetType: 'INDEX',
    };
    const tdProfile = {
      id: 'capi_td',
      name: 'Twelve Data',
      enabled: true,
      provider: 'twelvedata',
      authMode: 'query',
      fallbackToBuiltin: true,
      hasApiKey: true,
      historyCapability: 'full',
    };
    const customHttpProfile = {
      id: 'capi_http',
      name: 'Custom Index REST',
      enabled: true,
      provider: 'custom-http',
      chartUrlTemplate: 'https://api.example.com/chart?symbol={symbol}',
      authMode: 'none',
      fallbackToBuiltin: true,
      hasApiKey: false,
      historyCapability: 'full',
    };
    const indexPlan = sourceRouter.buildAutoChartPlan(
      spxIndex,
      [tdProfile, customHttpProfile],
      10_000
    );
    assert.deepEqual(
      indexPlan.customChartProfiles.map((p) => p.id),
      ['capi_http']
    );
  } finally {
    sourceRouter.resetProviderHealth();
  }
});

test('security/aiService v1.4: HTTPS enforcement, OS-encrypted BYOK, secret redaction, NL->AST & sanitized payloads', async () => {
  const prevFetch = globalThis.fetch;
  try {
    // 1. Remote plain HTTP URL must be rejected while local Ollama loopback HTTP & remote HTTPS pass
    assert.throws(
      () =>
        aiService.saveAiConfig({
          enabled: true,
          preset: 'custom',
          baseUrl: 'http://api.untrusted-host.com/v1',
          model: 'gpt-4o-mini',
          apiKey: 'sk-test-secret-123456',
        }),
      /https:\/\//i
    );

    const savedRemote = aiService.saveAiConfig({
      enabled: true,
      preset: 'openai',
      baseUrl: 'https://api.openai.com/v1/',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test-secret-abcdef1234',
    });
    assert.equal(savedRemote.enabled, true);
    assert.equal(savedRemote.hasApiKey, true);
    assert.equal(savedRemote.maskedApiKey, '••••1234');
    // Raw API key must never appear on disk in plain text
    const aiFile = path.join(storage.getActiveStoreDir(), 'ai-copilot.json');
    const diskRaw = fs.readFileSync(aiFile, 'utf-8');
    assert.equal(diskRaw.includes('sk-test-secret-abcdef1234'), false);
    assert.match(aiService.redactAiSecret('Bearer sk-test-secret-abcdef1234 failed', 'sk-test-secret-abcdef1234'), /Bearer \*\*\*/);

    // Localhost loopback Ollama HTTP is explicitly allowed without an API key
    const savedOllama = aiService.saveAiConfig({
      enabled: true,
      preset: 'ollama',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5:7b',
      clearApiKey: true,
    });
    assert.equal(savedOllama.baseUrl, 'http://127.0.0.1:11434/v1');
    assert.equal(savedOllama.hasApiKey, false);

    // 2. Mock chat completion returning NL -> AST JSON + verify strict AST validation
    globalThis.fetch = async (url) => {
      if (String(url).endsWith('/models')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: [{ id: 'qwen2.5:7b' }] }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'qwen2.5:7b',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  overlayFormula: 'SMA(C, 20)',
                  entryFormula: 'RSI(14) < 30 && C > SMA(C, 20)',
                  exitFormula: 'RSI(14) > 70',
                  explanation: 'Buy oversold dips above 20-day trend.',
                }),
              },
            },
          ],
        }),
      };
    };

    const testRes = await aiService.testAiConfig({
      enabled: true,
      preset: 'ollama',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5:7b',
    });
    assert.equal(testRes.ok, true);
    assert.equal(testRes.modelFound, true);

    const compiled = await aiService.generateFormulaFromPrompt('RSI < 30 above SMA20', 'en');
    assert.equal(compiled.entryFormula, 'RSI(14) < 30 && C > SMA(C, 20)');
    assert.equal(compiled.exitFormula, 'RSI(14) > 70');

    // Invalid code returned by an adversarial LLM is strictly rejected by AST compiler
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'qwen2.5:7b',
        choices: [
          {
            message: {
              content: JSON.stringify({
                entryFormula: 'process.exit(1)',
                exitFormula: 'C < 0',
                explanation: 'bad',
              }),
            },
          },
        ],
      }),
    });
    await assert.rejects(
      () => aiService.generateFormulaFromPrompt('malicious', 'en'),
      /invalid entry formula/i
    );

    // 3. Portfolio payload sanitizer strips unallowed cash/secret keys
    const sanitizedPort = aiService.sanitizePortfolioDiagnosisPayload({
      baseCurrency: 'USD',
      holdingsCount: 2,
      totalPnlPct: 12.5,
      portfolioReturnPct: 10.2,
      benchmarkLabel: 'S&P 500',
      benchmarkReturnPct: 8.1,
      alphaPct: 2.1,
      annualizedVolPct: 14.3,
      maxDrawdownPct: 6.4,
      hhiIndex: 3500,
      concentrationRating: 'moderate',
      top3WeightPct: 100,
      holdings: [{ symbol: 'AAPL', market: 'US', currency: 'USD', weightPct: 60, pnlPct: 15 }],
      marketWeights: [{ market: 'US', weightPct: 100 }],
      currencyWeights: [{ currency: 'USD', weightPct: 100 }],
      topCorrelations: [],
      // Injected extra sensitive properties must be stripped
      totalCashUsd: 999999,
      apiKey: 'secret_leak',
    });
    assert.equal('totalCashUsd' in sanitizedPort, false);
    assert.equal('apiKey' in sanitizedPort, false);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('data rigor v1.4: Yahoo QFQ adjclose scaling and fast readCachedCandlesBatch', () => {
  // 1. Yahoo forward-adjustment scaling (2:1 split -> adjClose is half of unadjusted close)
  const scaled = stockService.applyYahooForwardAdjustment(
    { open: 200, high: 210, low: 190, close: 200 },
    100,
    false
  );
  assert.equal(scaled.scaled, true);
  assert.equal(scaled.open, 100);
  assert.equal(scaled.high, 105);
  assert.equal(scaled.low, 95);
  assert.equal(scaled.close, 100);

  // Intraday bars must remain raw unadjusted
  const intraday = stockService.applyYahooForwardAdjustment(
    { open: 200, high: 210, low: 190, close: 200 },
    100,
    true
  );
  assert.equal(intraday.scaled, false);
  assert.equal(intraday.close, 200);

  // 2. Batch disk cache reader prefers requested daily timeframe & ignores intraday when daily requested
  const batchTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-batch-cache-'));
  try {
    const sampleBars = Array.from({ length: 25 }, (_, i) => ({
      time: 1700000000 + i * 86400,
      open: 100 + i,
      high: 102 + i,
      low: 99 + i,
      close: 101 + i,
      volume: 1000,
    }));
    const stock = {
      id: 'US:NVDA',
      symbol: 'NVDA',
      yahooSymbol: 'NVDA',
      name: 'NVIDIA',
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    };
    const mkResp = (tf, provider, adjustment) => ({
      stock,
      quote: {
        ...stock,
        price: 125,
        prevClose: 124,
        open: 124,
        high: 126,
        low: 123,
        change: 1,
        changePercent: 0.8,
        volume: 1000,
        timestamp: 1000,
        provider,
      },
      timeframe: tf,
      candles: sampleBars,
      provider,
      isIntraday: tf === '1D',
      adjustment,
    });

    historyCache.writeCachedChart({
      stockId: stock.id,
      timeframe: '1D',
      sourceBucket: 'yahoo',
      response: mkResp('1D', 'yahoo', 'raw'),
      baseDir: batchTmp,
    });
    historyCache.writeCachedChart({
      stockId: stock.id,
      timeframe: '1Y',
      sourceBucket: 'yahoo',
      response: mkResp('1Y', 'yahoo', 'qfq'),
      baseDir: batchTmp,
    });

    const batch = historyCache.readCachedCandlesBatch(['US:NVDA', 'SH:600519'], '1Y', batchTmp);
    assert.ok(batch['US:NVDA']);
    assert.equal(batch['US:NVDA'].timeframe, '1Y');
    assert.equal(batch['US:NVDA'].adjustment, 'qfq');
    assert.equal(batch['US:NVDA'].candles.length, 25);
    assert.equal(batch['SH:600519'], undefined);
  } finally {
    fs.rmSync(batchTmp, { recursive: true, force: true });
  }
});

test('cryptoService: pure Binance & OKX parsers handle micro-cap precision, numeric UTC times, and reverse-order candles', () => {
  const pepe = cryptoUtils.buildCryptoIdentifier('PEPE', 'USDT');

  const binanceQuote = cryptoService.parseBinanceTicker24h(
    {
      symbol: 'PEPEUSDT',
      lastPrice: '0.00001234',
      openPrice: '0.00001100',
      prevClosePrice: '0.00001100',
      highPrice: '0.00001300',
      lowPrice: '0.00001050',
      priceChange: '0.00000134',
      priceChangePercent: '12.18',
      volume: '12.5',
      quoteVolume: '1500000',
      closeTime: 1730000000000,
    },
    pepe
  );
  assert.ok(binanceQuote);
  assert.equal(binanceQuote.price, 0.00001234);
  assert.equal(binanceQuote.prevClose, 0.000011);
  assert.equal(binanceQuote.volume, 12.5);
  assert.equal(binanceQuote.amount, 1500000);
  assert.equal(binanceQuote.provider, 'binance');
  assert.equal(binanceQuote.assetType, 'CRYPTO');
  assert.equal(binanceQuote.exchange, 'CRYPTO');

  const binanceCandles = cryptoService.parseBinanceKlines(
    [
      [1730073600000, '0.00001200', '0.00001280', '0.00001180', '0.00001250', '55.5'],
      [1730000000000, '0.00001100', '0.00001210', '0.00001090', '0.00001200', '25.25'],
    ],
    false
  );
  assert.equal(binanceCandles.length, 2);
  assert.equal(typeof binanceCandles[0].time, 'number');
  assert.ok(binanceCandles[0].time < binanceCandles[1].time);
  assert.equal(binanceCandles[1].close, 0.0000125);
  assert.equal(binanceCandles[0].volume, 25.25);

  const okxQuote = cryptoService.parseOkxTicker(
    {
      instId: 'PEPE-USDT',
      last: '0.00001245',
      open24h: '0.00001150',
      high24h: '0.00001310',
      low24h: '0.00001110',
      vol24h: '88.75',
      volCcy24h: '999999',
      ts: '1730000005000',
    },
    pepe
  );
  assert.ok(okxQuote);
  assert.equal(okxQuote.price, 0.00001245);
  assert.equal(okxQuote.provider, 'okx');
  assert.equal(okxQuote.volume, 88.75);

  // OKX returns newest-first rows; parser must reverse to ascending UTC timestamps
  const okxCandles = cryptoService.parseOkxCandles(
    [
      ['1730073600000', '0.00001210', '0.00001290', '0.00001190', '0.00001245', '42.2'],
      ['1729987200000', '0.00001100', '0.00001220', '0.00001080', '0.00001210', '31.4'],
    ],
    false
  );
  assert.equal(okxCandles.length, 2);
  assert.ok(okxCandles[0].time < okxCandles[1].time);
  assert.equal(okxCandles[0].time % 86400, 0);
  assert.equal(okxCandles[1].close, 0.00001245);
});

test('sourceRouter & customApiService: crypto failover binance -> okx -> yahoo and exchange symbol adapters', () => {
  sourceRouter.resetProviderHealth();
  const btc = cryptoUtils.buildCryptoIdentifier('BTC', 'USD');
  const usdt = cryptoUtils.buildCryptoIdentifier('USDT', 'USD');

  const btcPlan = sourceRouter.buildAutoChartPlan(btc, null, 20000);
  assert.deepEqual(btcPlan.chartCandidates, ['binance', 'okx', 'yahoo']);
  const btcQuotePlan = sourceRouter.buildAutoQuoteProfilePlan(btc, null, 20000);
  assert.deepEqual(
    btcQuotePlan.map((s) => s.provider),
    ['binance', 'okx', 'yahoo']
  );

  // Stablecoin USDT-USD has no spot ticker on Binance/OKX, routes directly to Yahoo
  const usdtPlan = sourceRouter.buildAutoChartPlan(usdt, null, 20000);
  assert.deepEqual(usdtPlan.chartCandidates, ['yahoo']);

  // Binance rate-limit cooldown demotes binance below okx
  sourceRouter.recordProviderFailure('binance', new Error('HTTP 429 rate limit'), 20000);
  sourceRouter.recordProviderFailure('binance', new Error('HTTP 429 rate limit'), 20050);
  assert.equal(sourceRouter.isProviderInCooldown('binance', 20100), true);
  const failover = sourceRouter.buildAutoChartPlan(btc, null, 20100);
  assert.equal(failover.chartCandidates[0], 'okx');

  const snapshot = sourceRouter.getDataSourceHealthSnapshot(null, 20100);
  const binanceHealth = snapshot.find((e) => e.provider === 'binance');
  const okxHealth = snapshot.find((e) => e.provider === 'okx');
  assert.ok(binanceHealth && okxHealth);
  assert.equal(binanceHealth.inCooldown, true);
  sourceRouter.resetProviderHealth();

  // Custom API symbol formatters & GLOBAL crypto support
  assert.equal(customApiService.formatTwelveDataSymbol(btc), 'BTC/USD');
  assert.equal(customApiService.formatFinnhubSymbol(btc), 'BINANCE:BTCUSDT');
  assert.equal(customApiService.formatAlphaVantageSymbol(btc), 'BTC-USD');
  assert.equal(customApiService.formatPolygonSymbol(btc), 'X:BTCUSD');

  for (const p of ['twelvedata', 'finnhub', 'alphavantage', 'polygon']) {
    assert.equal(
      sourceRouter.customProviderSupportsMarket(p, 'GLOBAL', btc),
      true,
      `Expected ${p} to support GLOBAL crypto`
    );
  }
});

test('v1.4.4 kline periods: Yahoo, Eastmoney, Tencent, Binance, OKX, and Custom API support DAY/WEEK/MONTH deep history', () => {
  // Yahoo
  assert.deepEqual(stockService.getYahooRangeAndInterval('DAY'), {
    range: '5y',
    interval: '1d',
    isIntraday: false,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('WEEK'), {
    range: '10y',
    interval: '1wk',
    isIntraday: false,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('MONTH'), {
    range: 'max',
    interval: '1mo',
    isIntraday: false,
  });
  // Legacy preservation
  assert.deepEqual(stockService.getYahooRangeAndInterval('3M'), {
    range: '3mo',
    interval: '1d',
    isIntraday: false,
  });

  // Eastmoney & Tencent
  assert.deepEqual(stockService.getEastmoneyKlineParams('DAY'), {
    klt: '101',
    lmt: 1250,
    isIntraday: false,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('WEEK'), {
    klt: '102',
    lmt: 520,
    isIntraday: false,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('MONTH'), {
    klt: '103',
    lmt: 600,
    isIntraday: false,
  });
  assert.deepEqual(stockService.getTencentKlineParams('DAY'), { unit: 'day', lmt: 1250 });
  assert.deepEqual(stockService.getTencentKlineParams('WEEK'), { unit: 'week', lmt: 520 });
  assert.deepEqual(stockService.getTencentKlineParams('MONTH'), { unit: 'month', lmt: 400 });

  // Binance & OKX
  const bnDay = cryptoService.mapTimeframeToBinance('DAY');
  assert.equal(bnDay.interval, '1d');
  assert.equal(bnDay.isIntraday, false);
  assert.ok((bnDay.targetBars ?? 0) >= 1500);
  assert.equal(cryptoService.mapTimeframeToBinance('WEEK').interval, '1w');
  assert.equal(cryptoService.mapTimeframeToBinance('MONTH').interval, '1M');

  const okxDay = cryptoService.mapTimeframeToOkx('DAY');
  assert.equal(okxDay.bar, '1Dutc');
  assert.ok((okxDay.needsHistoryExtra ?? 0) >= 600);
  assert.equal(cryptoService.mapTimeframeToOkx('WEEK').bar, '1Wutc');
  assert.equal(cryptoService.mapTimeframeToOkx('MONTH').bar, '1Mutc');

  // Custom API
  const tdDay = customApiService.timeframeToSpec('DAY');
  assert.equal(tdDay.tdInterval, '1day');
  assert.ok(tdDay.tdOutputSize >= 1000);
  assert.equal(customApiService.timeframeToSpec('WEEK').tdInterval, '1week');
  assert.equal(customApiService.timeframeToSpec('MONTH').tdInterval, '1month');
});

test('v1.4.4 storage/drawings: backward compatible with legacy v1.4.3 horizontal drawings.json and persists trendlines', () => {
  const isolatedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-drawings-v144-'));
  try {
    storage.changeStorageDirectory(isolatedDir);
    const activeDir = storage.getActiveStoreDir();
    const drawingsPath = path.join(activeDir, 'drawings.json');
    fs.mkdirSync(activeDir, { recursive: true });

    // Seed mixed v1.4.3 legacy horizontal lines (no `type` field), new trendline, and malformed items
    fs.writeFileSync(
      drawingsPath,
      JSON.stringify({
        'US:AAPL': [
          {
            id: 'legacy_ln_1',
            stockId: 'US:AAPL',
            price: 195.5,
            color: '#8b5cf6',
            label: 'Support',
            createdAt: 1700000000000,
          },
          {
            id: 'tl_1',
            stockId: 'US:AAPL',
            type: 'trendline',
            start: { time: 1700000000, price: 182.25 },
            end: { time: 1702592000, price: 204.8 },
            color: '#0ea5e9',
            createdAt: 1700000005000,
          },
          {
            id: 'corrupted_ln',
            stockId: 'US:AAPL',
            price: -10,
          },
          {
            id: 'corrupted_tl',
            stockId: 'US:AAPL',
            type: 'trendline',
            start: { time: 1700000000, price: 0 },
            end: { time: 1702592000, price: 200 },
          },
        ],
        'GLOBAL:PEPE-USD': [
          {
            id: 'tl_pepe',
            stockId: 'GLOBAL:PEPE-USD',
            type: 'trendline',
            start: { time: 1730000000, price: 0.0000105 },
            end: { time: 1731000000, price: 0.0000189 },
            color: '#0ea5e9',
            createdAt: 1731000001000,
          },
        ],
      }),
      'utf-8'
    );

    const loaded = storage.readDrawings();
    assert.equal(loaded['US:AAPL']?.length, 2);
    assert.equal(loaded['US:AAPL'][0].id, 'legacy_ln_1');
    assert.equal(loaded['US:AAPL'][0].price, 195.5);
    assert.equal(loaded['US:AAPL'][0].label, 'Support');
    assert.equal(loaded['US:AAPL'][1].type, 'trendline');
    assert.deepEqual(loaded['US:AAPL'][1].start, { time: 1700000000, price: 182.25 });

    // Re-write and confirm PEPE micro-cap precision survives round-trip
    storage.writeDrawings(loaded);
    const reloaded = storage.readDrawings();
    assert.equal(reloaded['GLOBAL:PEPE-USD']?.length, 1);
    assert.equal(reloaded['GLOBAL:PEPE-USD'][0].start.price, 0.0000105);
    assert.equal(reloaded['GLOBAL:PEPE-USD'][0].end.price, 0.0000189);
  } finally {
    storage.resetStorageDirectory();
    fs.rmSync(isolatedDir, { recursive: true, force: true });
  }
});

test('intradayDepth provider mappings: Yahoo, Eastmoney, Binance, OKX, and Custom API respect presets and API limits', () => {
  // Yahoo: default omitted === 'standard'
  assert.deepEqual(stockService.getYahooRangeAndInterval('15m'), {
    range: '5d',
    interval: '15m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('15m', 'standard'), {
    range: '5d',
    interval: '15m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('15m', 'extended'), {
    range: '1mo',
    interval: '15m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('15m', 'max'), {
    range: '60d',
    interval: '15m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('1H', 'standard'), {
    range: '1mo',
    interval: '60m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('1H', 'extended'), {
    range: '3mo',
    interval: '60m',
    isIntraday: true,
  });
  assert.deepEqual(stockService.getYahooRangeAndInterval('1H', 'max'), {
    range: '1y',
    interval: '60m',
    isIntraday: true,
  });

  // Eastmoney
  assert.deepEqual(stockService.getEastmoneyKlineParams('15m', 'standard'), {
    klt: '15',
    lmt: 180,
    isIntraday: true,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('15m', 'extended'), {
    klt: '15',
    lmt: 480,
    isIntraday: true,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('15m', 'max'), {
    klt: '15',
    lmt: 800,
    isIntraday: true,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('1H', 'standard'), {
    klt: '60',
    lmt: 180,
    isIntraday: true,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('1H', 'extended'), {
    klt: '60',
    lmt: 400,
    isIntraday: true,
  });
  assert.deepEqual(stockService.getEastmoneyKlineParams('1H', 'max'), {
    klt: '60',
    lmt: 800,
    isIntraday: true,
  });

  // Binance (strictly <= 1000 per request)
  for (const depth of ['standard', 'extended', 'max']) {
    for (const tf of ['15m', '1H']) {
      const spec = cryptoService.mapTimeframeToBinance(tf, depth);
      assert.ok(spec.limit <= 1000, `Binance limit exceeded for ${tf}/${depth}: ${spec.limit}`);
    }
  }
  assert.equal(cryptoService.mapTimeframeToBinance('15m', 'standard').limit, 288);
  assert.equal(cryptoService.mapTimeframeToBinance('15m', 'extended').limit, 1000);
  const bn15Max = cryptoService.mapTimeframeToBinance('15m', 'max');
  assert.equal(bn15Max.limit, 1000);
  assert.equal(bn15Max.targetBars, 2000);
  assert.equal(cryptoService.mapTimeframeToBinance('1H', 'standard').limit, 336);
  assert.equal(cryptoService.mapTimeframeToBinance('1H', 'extended').limit, 720);
  assert.equal(cryptoService.mapTimeframeToBinance('1H', 'max').limit, 1000);

  // OKX (strictly <= 300 per primary request + paginated extras)
  for (const depth of ['standard', 'extended', 'max']) {
    for (const tf of ['15m', '1H']) {
      const spec = cryptoService.mapTimeframeToOkx(tf, depth);
      assert.ok(spec.limit <= 300, `OKX primary limit exceeded for ${tf}/${depth}: ${spec.limit}`);
    }
  }
  assert.deepEqual(cryptoService.mapTimeframeToOkx('15m', 'standard'), {
    bar: '15m',
    limit: 288,
    isIntraday: true,
  });
  assert.deepEqual(cryptoService.mapTimeframeToOkx('15m', 'extended'), {
    bar: '15m',
    limit: 300,
    isIntraday: true,
    needsHistoryExtra: 700,
  });
  assert.deepEqual(cryptoService.mapTimeframeToOkx('15m', 'max'), {
    bar: '15m',
    limit: 300,
    isIntraday: true,
    needsHistoryExtra: 1700,
  });
  assert.deepEqual(cryptoService.mapTimeframeToOkx('1H', 'standard'), {
    bar: '1H',
    limit: 300,
    isIntraday: true,
  });
  assert.deepEqual(cryptoService.mapTimeframeToOkx('1H', 'extended'), {
    bar: '1H',
    limit: 300,
    isIntraday: true,
    needsHistoryExtra: 420,
  });
  assert.deepEqual(cryptoService.mapTimeframeToOkx('1H', 'max'), {
    bar: '1H',
    limit: 300,
    isIntraday: true,
    needsHistoryExtra: 700,
  });

  // Custom API specs
  const c15Std = customApiService.timeframeToSpec('15m', 'standard');
  const c15Ext = customApiService.timeframeToSpec('15m', 'extended');
  const c15Max = customApiService.timeframeToSpec('15m', 'max');
  assert.equal(c15Std.tdOutputSize, 180);
  assert.equal(c15Std.lookbackDays, 8);
  assert.equal(c15Ext.tdOutputSize, 900);
  assert.equal(c15Ext.lookbackDays, 32);
  assert.equal(c15Max.tdOutputSize, 1800);
  assert.equal(c15Max.lookbackDays, 62);

  const c1hStd = customApiService.timeframeToSpec('1H', 'standard');
  const c1hExt = customApiService.timeframeToSpec('1H', 'extended');
  const c1hMax = customApiService.timeframeToSpec('1H', 'max');
  assert.equal(c1hStd.tdOutputSize, 180);
  assert.equal(c1hStd.lookbackDays, 32);
  assert.equal(c1hExt.tdOutputSize, 720);
  assert.equal(c1hExt.lookbackDays, 92);
  assert.equal(c1hMax.tdOutputSize, 2000);
  assert.equal(c1hMax.lookbackDays, 365);
});

test('intradayDepth cache isolation & settings persistence: prevents stale shallow hits while preserving DAY cache', () => {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-depth-cache-'));
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-depth-settings-'));
  try {
    // Bucket naming contract
    assert.equal(historyCache.resolveHistoryCacheBucket('builtin-yahoo', '15m', 'standard'), 'builtin-yahoo');
    assert.equal(historyCache.resolveHistoryCacheBucket('builtin-yahoo', '15m', 'extended'), 'builtin-yahoo--depth-extended');
    assert.equal(historyCache.resolveHistoryCacheBucket('builtin-yahoo', '1H', 'max'), 'builtin-yahoo--depth-max');
    assert.equal(historyCache.resolveHistoryCacheBucket('builtin-yahoo', 'DAY', 'max'), 'builtin-yahoo');

    const aapl = {
      id: 'US:AAPL',
      symbol: 'AAPL',
      yahooSymbol: 'AAPL',
      name: 'Apple Inc.',
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    };
    const mkBars = (count, baseTs = 1730000000) =>
      Array.from({ length: count }, (_, i) => ({
        time: baseTs + i * 900,
        open: 220 + i * 0.1,
        high: 221 + i * 0.1,
        low: 219 + i * 0.1,
        close: 220.5 + i * 0.1,
        volume: 10000,
      }));
    const mkResp = (tf, count) => ({
      stock: aapl,
      quote: { ...aapl, price: 225, prevClose: 220, open: 221, high: 226, low: 219, change: 5, changePercent: 2.27, volume: 1000000, timestamp: Date.now(), provider: 'yahoo' },
      timeframe: tf,
      provider: 'yahoo',
      isIntraday: tf === '15m' || tf === '1H',
      candles: mkBars(count),
    });

    // Write shallow 15m standard cache
    historyCache.writeCachedChart({
      stockId: aapl.id,
      timeframe: '15m',
      sourceBucket: 'builtin-yahoo',
      intradayDepth: 'standard',
      response: mkResp('15m', 120),
      baseDir,
    });
    assert.equal(
      historyCache.readCachedChart({
        stockId: aapl.id,
        timeframe: '15m',
        sourceBucket: 'builtin-yahoo',
        intradayDepth: 'standard',
        baseDir,
      })?.response.candles.length,
      120
    );
    // Larger depths MUST NOT hit the shallow 5d cache
    assert.equal(
      historyCache.readCachedChart({
        stockId: aapl.id,
        timeframe: '15m',
        sourceBucket: 'builtin-yahoo',
        intradayDepth: 'extended',
        baseDir,
      }),
      null
    );
    assert.equal(
      historyCache.readCachedChart({
        stockId: aapl.id,
        timeframe: '15m',
        sourceBucket: 'builtin-yahoo',
        intradayDepth: 'max',
        baseDir,
      }),
      null
    );

    // Write extended and max 15m caches and confirm strict per-depth retrieval
    historyCache.writeCachedChart({
      stockId: aapl.id,
      timeframe: '15m',
      sourceBucket: 'builtin-yahoo',
      intradayDepth: 'extended',
      response: mkResp('15m', 650),
      baseDir,
    });
    historyCache.writeCachedChart({
      stockId: aapl.id,
      timeframe: '15m',
      sourceBucket: 'builtin-yahoo',
      intradayDepth: 'max',
      response: mkResp('15m', 1400),
      baseDir,
    });
    assert.equal(
      historyCache.readCachedChart({ stockId: aapl.id, timeframe: '15m', sourceBucket: 'builtin-yahoo', intradayDepth: 'standard', baseDir })?.response.candles.length,
      120
    );
    assert.equal(
      historyCache.readCachedChart({ stockId: aapl.id, timeframe: '15m', sourceBucket: 'builtin-yahoo', intradayDepth: 'extended', baseDir })?.response.candles.length,
      650
    );
    assert.equal(
      historyCache.readCachedChart({ stockId: aapl.id, timeframe: '15m', sourceBucket: 'builtin-yahoo', intradayDepth: 'max', baseDir })?.response.candles.length,
      1400
    );

    // Same isolation check for 1H
    historyCache.writeCachedChart({
      stockId: aapl.id,
      timeframe: '1H',
      sourceBucket: 'builtin-yahoo',
      intradayDepth: 'standard',
      response: mkResp('1H', 160),
      baseDir,
    });
    assert.equal(
      historyCache.readCachedChart({ stockId: aapl.id, timeframe: '1H', sourceBucket: 'builtin-yahoo', intradayDepth: 'max', baseDir }),
      null
    );

    // Non-intraday DAY cache remains shared across intradayDepth settings
    historyCache.writeCachedChart({
      stockId: aapl.id,
      timeframe: 'DAY',
      sourceBucket: 'builtin-yahoo',
      intradayDepth: 'standard',
      response: mkResp('DAY', 1200),
      baseDir,
    });
    assert.equal(
      historyCache.readCachedChart({ stockId: aapl.id, timeframe: 'DAY', sourceBucket: 'builtin-yahoo', intradayDepth: 'max', baseDir })?.response.candles.length,
      1200
    );

    // Settings persistence & corruption fallback
    storage.changeStorageDirectory(storeDir);
    assert.equal(storage.readSettings().intradayDepth, 'standard');
    const cur = storage.readSettings();
    storage.writeSettings({ ...cur, intradayDepth: 'extended' });
    assert.equal(storage.readSettings().intradayDepth, 'extended');
    storage.writeSettings({ ...cur, intradayDepth: 'max' });
    assert.equal(storage.readSettings().intradayDepth, 'max');
    fs.writeFileSync(
      path.join(storage.getActiveStoreDir(), 'settings.json'),
      JSON.stringify({ ...cur, intradayDepth: 'invalid-value' }),
      'utf-8'
    );
    assert.equal(storage.readSettings().intradayDepth, 'standard');
  } finally {
    storage.resetStorageDirectory();
    fs.rmSync(baseDir, { recursive: true, force: true });
    fs.rmSync(storeDir, { recursive: true, force: true });
  }
});


