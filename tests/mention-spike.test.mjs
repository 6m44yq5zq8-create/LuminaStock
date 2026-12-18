import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

// Own user-data dir: other test files run in parallel and may relocate the shared one.
const ISOLATED_USERDATA = fs.mkdtempSync(path.join(os.tmpdir(), 'luminastock-mention-userdata-'));
process.env.LUMINASTOCK_TEST_USERDATA = ISOLATED_USERDATA;

const require = createRequire(import.meta.url);
const BUILD_DIR = process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build');
const ELEC_DIR = path.join(BUILD_DIR, 'electron');
const UTIL_DIR = path.join(BUILD_DIR, 'utils');

const storage = require(path.join(ELEC_DIR, 'storage.cjs'));
const spike = require(path.join(ELEC_DIR, 'mentionSpikeService.cjs'));
const cryptoUtils = require(path.join(UTIL_DIR, 'cryptoUtils.cjs'));

const API_KEY = 'af_test_key_1234567890';
// 2026-12-18 10:00 UTC -> last complete day is 2026-12-17, baseline is 2026-12-10 .. 2026-12-16
const NOW = Date.UTC(2026, 11, 18, 10, 0, 0);
const LATEST_DAY = '2026-12-17';
const BASELINE_DAYS = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
const HOUR = 60 * 60 * 1000;

const AAPL = {
  id: 'US:AAPL',
  symbol: 'AAPL',
  yahooSymbol: 'AAPL',
  name: 'Apple Inc.',
  market: 'US',
  exchange: 'NASDAQ',
  assetType: 'EQUITY',
};
const BTC = cryptoUtils.buildCryptoIdentifier('BTC', 'USD');
const TOYOTA = {
  id: 'JP:7203.T',
  symbol: '7203.T',
  yahooSymbol: '7203.T',
  name: 'Toyota',
  market: 'JP',
  exchange: 'TSE',
  assetType: 'EQUITY',
};
const GOLD = {
  id: 'GLOBAL:GC=F',
  symbol: 'GC=F',
  yahooSymbol: 'GC=F',
  name: 'Gold',
  market: 'GLOBAL',
  exchange: 'COMEX',
  assetType: 'COMMODITY',
};

function stateFile() {
  return path.join(storage.getActiveStoreDir(), 'mention-spike.json');
}

function resetState() {
  fs.rmSync(stateFile(), { force: true });
}

function series({ latest, baseline, today, shift = 0 }) {
  const day = (date) => spike.addUtcDays(date, shift);
  const points = BASELINE_DAYS.map((date, i) => ({ date: day(date), value: baseline[i] }));
  if (latest !== undefined) points.push({ date: day(LATEST_DAY), value: latest });
  if (today !== undefined) points.push({ date: day('2026-12-18'), value: today });
  return points;
}

/** Installs a fake network. `respond(target)` returns { status, series? }. */
function installFetch(respond) {
  const calls = [];
  const prev = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const parsed = new URL(String(url));
    const call = {
      url: String(url),
      parsed,
      headers: init.headers || {},
      identifier: parsed.searchParams.get('identifier'),
      assetClass: parsed.searchParams.get('class'),
      days: Number(parsed.searchParams.get('days')),
    };
    calls.push(call);
    const res = respond(call);
    const status = res.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () =>
        res.body ?? {
          success: true,
          data: { kind: 'mentions', unit: 'mentions per day', series: res.series ?? [] },
          meta: null,
        },
    };
  };
  return { calls, restore: () => (globalThis.fetch = prev) };
}

function enable(extra = {}) {
  return spike.saveMentionSpikeConfig({ enabled: true, apiKey: API_KEY, ...extra });
}

const flat = (value) => BASELINE_DAYS.map(() => value);

test.after(() => {
  fs.rmSync(ISOLATED_USERDATA, { recursive: true, force: true });
});

test('mention spike: disabled by default, creates no file and sends no request', async () => {
  resetState();
  const net = installFetch(() => ({ series: [] }));
  try {
    const cfg = spike.getMentionSpikeConfig();
    assert.equal(cfg.enabled, false);
    assert.equal(cfg.hasApiKey, false);

    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'disabled');
    assert.equal(net.calls.length, 0);
    assert.equal(fs.existsSync(stateFile()), false);

    // A manual trigger does not bypass the switch either
    const manual = await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [AAPL], now: NOW });
    assert.equal(manual.status, 'disabled');
    assert.equal(net.calls.length, 0);
  } finally {
    net.restore();
  }
});

test('mention spike: no request is made without an API key', async () => {
  resetState();
  const net = installFetch(() => ({ series: [] }));
  try {
    spike.saveMentionSpikeConfig({ enabled: true });
    for (const trigger of ['auto', 'manual']) {
      const res = await spike.runMentionSpikeCheck({ trigger, favorites: [AAPL, BTC], now: NOW });
      assert.equal(res.status, 'no-key');
    }
    assert.equal(net.calls.length, 0);
  } finally {
    net.restore();
  }
});

test('mention spike: API key goes through the safeStorage helpers, never plain config', () => {
  resetState();
  const summary = enable();
  assert.equal(summary.enabled, true);
  assert.equal(summary.hasApiKey, true);
  assert.equal(summary.maskedApiKey, '••••7890');
  assert.equal(JSON.stringify(summary).includes(API_KEY), false);
  assert.equal(JSON.stringify(spike.getMentionSpikeConfig()).includes(API_KEY), false);

  const raw = fs.readFileSync(stateFile(), 'utf-8');
  assert.equal(raw.includes(API_KEY), false);
  const record = JSON.parse(raw);
  assert.ok(record.encryptedApiKeyBase64 && record.encryptedApiKeyBase64.length > 0);
  assert.equal(storage.decryptApiKeyString(record.encryptedApiKeyBase64), API_KEY);

  // The key must not leak into the regular settings file either
  const settingsFile = path.join(storage.getActiveStoreDir(), 'settings.json');
  if (fs.existsSync(settingsFile)) {
    assert.equal(fs.readFileSync(settingsFile, 'utf-8').includes(API_KEY), false);
  }

  // Malformed keys are rejected before anything is stored
  assert.throws(() => spike.saveMentionSpikeConfig({ enabled: true, apiKey: 'has space 123456' }), /invalid/i);

  // Clearing removes it
  const cleared = spike.saveMentionSpikeConfig({ enabled: true, clearApiKey: true });
  assert.equal(cleared.hasApiKey, false);
  assert.equal(fs.readFileSync(stateFile(), 'utf-8').includes('encryptedApiKeyBase64'), false);
});

test('mention spike: spike is detected, request is HTTPS and carries only the ticker', async () => {
  resetState();
  enable();
  const net = installFetch((call) =>
    call.identifier === 'AAPL'
      ? { series: series({ latest: 45, baseline: [10, 12, 8, 11, 9, 10, 10], today: 3 }) }
      : { series: series({ latest: 30, baseline: flat(20) }) }
  );
  try {
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'auto',
      favorites: [AAPL, BTC, TOYOTA, GOLD],
      now: NOW,
      onSpikes: (hits) => announced.push(...hits),
    });

    assert.equal(res.status, 'ok');
    assert.equal(res.tickers, 2); // only US stocks and crypto are covered
    assert.equal(res.spikes.length, 1);
    assert.equal(res.spikes[0].symbol, 'AAPL');
    assert.equal(res.spikes[0].day, LATEST_DAY);
    assert.equal(res.spikes[0].mentions, 45);
    assert.equal(Math.round(res.spikes[0].average * 100) / 100, 10);
    assert.equal(announced.length, 1);

    assert.equal(net.calls.length, 2);
    for (const call of net.calls) {
      assert.equal(call.parsed.protocol, 'https:');
      assert.equal(call.parsed.hostname, 'api.assetfeed.com');
      assert.equal(call.headers['X-Api-Token'], API_KEY);
      assert.equal(call.url.includes(API_KEY), false);
      assert.deepEqual([...call.parsed.searchParams.keys()].sort(), ['class', 'days', 'identifier', 'kind']);
      assert.equal(call.parsed.searchParams.get('kind'), 'mentions');
      assert.equal(call.days, spike.MENTION_SPIKE_HISTORY_DAYS);
    }
    const byId = Object.fromEntries(net.calls.map((c) => [c.identifier, c.assetClass]));
    assert.deepEqual(byId, { AAPL: 'stock', bitcoin: 'crypto' }); // crypto goes out as a coin slug
  } finally {
    net.restore();
  }
});

test('mention spike: crypto is sent as a coin slug, unmapped tickers send no request and are not an error', async () => {
  resetState();
  enable();
  const net = installFetch(() => ({ series: series({ latest: 90, baseline: flat(10) }) }));
  try {
    const BNB = cryptoUtils.buildCryptoIdentifier('BNB', 'USD'); // in the catalog, no slug in the map
    const NOT_IN_CATALOG = cryptoUtils.buildCryptoIdentifier('ZZZ', 'USD');

    // Only unmapped tickers: nothing to check, no request, no error
    const none = await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [BNB, NOT_IN_CATALOG], now: NOW });
    assert.equal(none.status, 'no-tickers');
    assert.equal(net.calls.length, 0);

    // Mixed: only the mapped one goes out, as "bitcoin" (BTC-EUR resolves to the same slug: one request)
    const BTC_EUR = cryptoUtils.buildCryptoIdentifier('BTC', 'EUR');
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'manual',
      favorites: [BNB, BTC, BTC_EUR, NOT_IN_CATALOG],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.status, 'ok');
    assert.equal(res.tickers, 1);
    assert.equal(net.calls.length, 1);
    assert.equal(net.calls[0].assetClass, 'crypto');
    assert.equal(net.calls[0].identifier, 'bitcoin');
    assert.equal(net.calls[0].url.includes('BTC'), false);
    // The user still sees the ticker, not the slug
    assert.equal(res.spikes[0].symbol, 'BTC');
    assert.equal(announced[0].symbol, 'BTC');
  } finally {
    net.restore();
  }

  // The map stays tied to the app's own crypto catalog
  const catalogBases = new Set(cryptoUtils.CRYPTO_CATALOG.map((c) => c.base));
  for (const [ticker, slug] of Object.entries(spike.MENTION_SPIKE_CRYPTO_SLUGS)) {
    assert.ok(catalogBases.has(ticker), `${ticker} is not in the crypto catalog`);
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
  assert.equal(spike.MENTION_SPIKE_CRYPTO_SLUGS.BTC, 'bitcoin');
  assert.equal(spike.MENTION_SPIKE_CRYPTO_SLUGS.BNB, undefined);
});

test('mention spike: thresholds (>= 20 mentions and >= 2x the 7-day average) and no spike cases', () => {
  const at = (latest, baseline) => spike.evaluateMentionSpike(series({ latest, baseline }), NOW);

  assert.equal(spike.MENTION_SPIKE_MIN_MENTIONS, 20);
  assert.equal(spike.MENTION_SPIKE_RATIO, 2);
  assert.equal(spike.MENTION_SPIKE_BASELINE_DAYS, 7);

  assert.equal(at(20, flat(10)).status, 'spike'); // both limits are inclusive
  assert.equal(at(19, flat(2)).status, 'none'); // big ratio, but below the minimum count
  assert.equal(at(39, flat(20)).status, 'none'); // enough mentions, below 2x
  assert.equal(at(40, flat(20)).status, 'spike');
  assert.equal(at(25, flat(20)).status, 'none');
  assert.equal(at(0, flat(0)).status, 'none');
});

test('mention spike: null days are unknown, never zero; missing latest day is neither alert nor error', async () => {
  const at = (latest, baseline, extra = {}) => spike.evaluateMentionSpike(series({ latest, baseline, ...extra }), NOW);

  // null latest day -> unknown
  assert.equal(at(null, flat(5)).status, 'unknown');
  // latest day not delivered yet (e.g. delayed data) -> unknown
  assert.equal(at(undefined, flat(5)).status, 'unknown');
  // null baseline days are skipped, not averaged in as 0: avg(30,30,30,30)=30, so 50 is not 2x.
  // Counting the nulls as 0 would give an average of ~17 and a false alert.
  assert.equal(at(50, [30, 30, 30, 30, null, null, null]).status, 'none');
  assert.equal(at(60, [30, 30, 30, 30, null, null, null]).status, 'spike');
  // too few known baseline days -> unknown
  assert.equal(at(500, [5, 5, 5, null, null, null, null]).status, 'unknown');
  // today's partial value is ignored
  assert.equal(at(undefined, flat(5), { today: 999 }).status, 'unknown');
  // unusable values are parsed as null
  const parsed = spike.parseMentionSeries({
    success: true,
    data: { kind: 'mentions', series: [{ date: LATEST_DAY, value: 'n/a' }, { date: '2026-12-16', value: -4 }, { date: 'x', value: 1 }] },
  });
  assert.deepEqual(parsed, [
    { date: LATEST_DAY, value: null },
    { date: '2026-12-16', value: null },
  ]);
  assert.equal(spike.parseMentionSeries({ success: false }), null);
  assert.equal(spike.parseMentionSeries({ success: true, data: { kind: 'index', series: [] } }), null);

  // Through the runner: a missing latest day gives status ok, no spikes, nothing announced
  resetState();
  enable();
  const net = installFetch(() => ({ series: series({ latest: undefined, baseline: flat(10) }) }));
  try {
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'auto',
      favorites: [AAPL],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.status, 'ok');
    assert.equal(res.spikes.length, 0);
    assert.equal(announced.length, 0);
  } finally {
    net.restore();
  }
});

test('mention spike: at most one automatic check per day, one alert per ticker per day, manual trigger still works', async () => {
  resetState();
  enable();
  let shift = 0;
  const net = installFetch(() => ({ series: series({ latest: 80, baseline: flat(10), shift }) }));
  try {
    const announced = [];
    const run = (trigger, now) =>
      spike.runMentionSpikeCheck({ trigger, favorites: [AAPL], now, onSpikes: (h) => announced.push(...h) });

    const first = await run('auto', NOW);
    assert.equal(first.status, 'ok');
    assert.equal(net.calls.length, 1);
    assert.equal(announced.length, 1);

    // Same UTC day, later: no second automatic check
    const second = await run('auto', NOW + 5 * HOUR);
    assert.equal(second.status, 'already-checked');
    assert.equal(net.calls.length, 1);

    // The manual trigger runs regardless, reports the spike, but does not announce it again
    const manual = await run('manual', NOW + 6 * HOUR);
    assert.equal(manual.status, 'ok');
    assert.equal(manual.trigger, 'manual');
    assert.equal(manual.spikes.length, 1);
    assert.equal(net.calls.length, 2);
    assert.equal(announced.length, 1);

    // Next UTC day: automatic check runs again, and it is a new data day, so it is announced
    shift = 1;
    const nextDay = await run('auto', NOW + 24 * HOUR);
    assert.equal(nextDay.status, 'ok');
    assert.equal(net.calls.length, 3);
    assert.equal(announced.length, 2);
    assert.equal(announced[1].day, '2026-12-18');

    const summary = spike.getMentionSpikeConfig();
    assert.equal(summary.lastSpikeCount, 1);
    assert.ok(summary.lastCheckAt);
  } finally {
    net.restore();
  }
});

test('mention spike: at most 10 tickers per run, and only the 30-day and 7-day windows are ever requested', async () => {
  assert.equal(spike.MENTION_SPIKE_MAX_TICKERS, 10);
  assert.equal(spike.MENTION_SPIKE_HISTORY_DAYS, 30);
  assert.equal(spike.MENTION_SPIKE_FALLBACK_HISTORY_DAYS, 7);

  resetState();
  enable();
  const twelve = Array.from({ length: 12 }, (_, i) => ({ ...AAPL, id: `US:T${i}`, symbol: `T${i}`, yahooSymbol: `T${i}` }));
  const net = installFetch(() => ({ series: series({ latest: 5, baseline: flat(5) }) }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: twelve, now: NOW });
    assert.equal(res.status, 'ok');
    assert.equal(res.tickers, 10);
    assert.equal(net.calls.length, 10);
    // the first ten in watchlist order
    assert.deepEqual(net.calls.map((c) => c.identifier), twelve.slice(0, 10).map((s) => s.symbol));
    assert.deepEqual([...new Set(net.calls.map((c) => c.days))], [30]);

    // A stored window other than the fallback (e.g. edited by hand) is ignored: still 30 days
    const file = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    for (const odd of [365, 90, 14, 3]) {
      fs.writeFileSync(stateFile(), JSON.stringify({ ...file, historyDays: odd, lastCheckDay: undefined }));
      net.calls.length = 0;
      await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [AAPL], now: NOW });
      assert.deepEqual(net.calls.map((c) => c.days), [30], `stored window ${odd}`);
    }
  } finally {
    net.restore();
  }
});

test('mention spike: HTTPS only, allowed history windows only', () => {
  const target = { stockId: 'US:AAPL', identifier: 'AAPL', assetClass: 'stock' };

  const url = spike.buildChartDataUrl(target, 30);
  assert.ok(url.startsWith('https://api.assetfeed.com/'));
  assert.ok(spike.MENTION_SPIKE_API_URL.startsWith('https://'));

  assert.throws(() => spike.buildChartDataUrl(target, 30, 'http://api.assetfeed.com/api/v2/get_chart_data'), /https/i);
  assert.throws(() => spike.buildChartDataUrl(target, 30, 'http://127.0.0.1:8080/get_chart_data'), /https/i);
  assert.throws(() => spike.buildChartDataUrl(target, 14), /window/i);
  assert.deepEqual([...spike.MENTION_SPIKE_ALLOWED_HISTORY_DAYS], [7, 30, 90, 365]);
  for (const days of spike.MENTION_SPIKE_ALLOWED_HISTORY_DAYS) {
    assert.equal(new URL(spike.buildChartDataUrl(target, days)).searchParams.get('days'), String(days));
  }
});

test('mention spike: bad key, spent quota and network failures stop the run; 7-day window fallback is remembered', async () => {
  // Rejected key -> stop on the first request
  resetState();
  enable();
  let net = installFetch(() => ({ status: 401, body: { success: false } }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'invalid-key');
    assert.equal(net.calls.length, 1);
  } finally {
    net.restore();
  }

  // Request limit reached (429) -> stop, and still counts as today's check
  resetState();
  enable();
  net = installFetch(() => ({ status: 429, body: { success: false } }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'quota');
    assert.equal(net.calls.length, 1);
    const again = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW + HOUR });
    assert.equal(again.status, 'already-checked');
    assert.equal(net.calls.length, 1);
  } finally {
    net.restore();
  }

  // Server errors: give up after a few failures in a row, never alert
  resetState();
  enable();
  const many = Array.from({ length: 8 }, (_, i) => ({ ...AAPL, id: `US:T${i}`, symbol: `TT${i}`, yahooSymbol: `TT${i}` }));
  net = installFetch(() => ({ status: 500, body: {} }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: many, now: NOW });
    assert.equal(res.status, 'error');
    assert.equal(res.spikes.length, 0);
    assert.equal(net.calls.length, spike.MENTION_SPIKE_MAX_CONSECUTIVE_FAILURES);
  } finally {
    net.restore();
  }

  // Account refuses the 30-day window: retry once with 7 days and remember it
  resetState();
  enable();
  net = installFetch((call) =>
    call.days === 30 ? { status: 422, body: { success: false } } : { series: series({ latest: 50, baseline: flat(10) }) }
  );
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'ok');
    assert.equal(res.spikes.length, 2);
    assert.deepEqual(net.calls.map((c) => c.days), [30, 7, 7]); // one fallback retry only
    assert.equal(JSON.parse(fs.readFileSync(stateFile(), 'utf-8')).historyDays, 7);

    net.calls.length = 0;
    await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL], now: NOW + 24 * HOUR });
    assert.deepEqual(net.calls.map((c) => c.days), [7]);
  } finally {
    net.restore();
  }
});
