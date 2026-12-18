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

/** What an N-day window returns: the last N days up to and including the latest complete day. */
function inWindow(points, days) {
  const first = spike.addUtcDays(LATEST_DAY, -(days - 1));
  return points.filter((p) => p.date >= first);
}

const TIER = { status: 403, body: { success: false, error: { code: 'tier_restricted', message: 'window too long' } } };
const DAY = 24 * 60 * 60 * 1000;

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

test('mention spike: crypto goes out as a slug when known, else as the ticker; unknown coins are skipped', async () => {
  resetState();
  enable();
  const net = installFetch(() => ({ series: series({ latest: 90, baseline: flat(10) }) }));
  try {
    const BNB = cryptoUtils.buildCryptoIdentifier('BNB', 'USD'); // in the catalog, no slug in the map
    const NOT_IN_CATALOG = cryptoUtils.buildCryptoIdentifier('ZZZ', 'USD');

    // Only a coin the app does not know: nothing to check, no request, no error
    const none = await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [NOT_IN_CATALOG], now: NOW });
    assert.equal(none.status, 'no-tickers');
    assert.equal(net.calls.length, 0);

    // A coin without a slug is still checked, by its ticker
    const only = await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [BNB], now: NOW });
    assert.equal(only.status, 'ok');
    assert.equal(net.calls.length, 1);
    assert.equal(net.calls[0].assetClass, 'crypto');
    assert.equal(net.calls[0].identifier, 'BNB');

    // Mixed: slug for BTC (BTC-EUR is the same coin: one request), ticker for BNB, ZZZ skipped
    net.calls.length = 0;
    const BTC_EUR = cryptoUtils.buildCryptoIdentifier('BTC', 'EUR');
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'manual',
      favorites: [BNB, BTC, BTC_EUR, NOT_IN_CATALOG],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.status, 'ok');
    assert.equal(res.tickers, 2);
    assert.deepEqual(net.calls.map((c) => c.identifier), ['BNB', 'bitcoin']);
    assert.equal(net.calls[1].url.includes('BTC'), false);
    // The user still sees tickers, not slugs
    assert.deepEqual(res.spikes.map((h) => h.symbol), ['BNB', 'BTC']);
    // BNB was already announced by the previous run today, so only BTC is new
    assert.deepEqual(announced.map((h) => h.symbol), ['BTC']);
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
  assert.equal(spike.MENTION_SPIKE_MIN_BASELINE_POINTS, 2);

  assert.equal(at(20, flat(10)).status, 'spike'); // both limits are inclusive
  assert.equal(at(19, flat(2)).status, 'none'); // big ratio, but below the minimum count
  assert.equal(at(39, flat(20)).status, 'none'); // enough mentions, below 2x
  assert.equal(at(40, flat(20)).status, 'spike');
  assert.equal(at(25, flat(20)).status, 'none');
  assert.equal(at(0, flat(0)).status, 'none');
});

test('mention spike: null days are unknown, never zero; a missing newest day is neither alert nor error', async () => {
  const at = (latest, baseline, extra = {}) => spike.evaluateMentionSpike(series({ latest, baseline, ...extra }), NOW);

  // null latest day -> unknown
  assert.equal(at(null, flat(5)).status, 'unknown');
  // yesterday not delivered (delayed data): the newest earlier day is the latest day, here 5 vs a flat 5 -> none
  assert.equal(at(undefined, flat(5)).status, 'none');
  assert.equal(at(undefined, flat(5)).day, '2026-12-16');
  // null baseline days are skipped, not averaged in as 0: avg(30,30,30,30)=30, so 50 is not 2x.
  // Counting the nulls as 0 would give an average of ~17 and a false alert.
  assert.equal(at(50, [30, 30, 30, 30, null, null, null]).status, 'none');
  assert.equal(at(60, [30, 30, 30, 30, null, null, null]).status, 'spike');
  // fewer than 2 known baseline days -> unknown; 2 known days are enough
  assert.equal(at(500, [null, null, null, null, null, null, 5]).status, 'unknown');
  assert.equal(at(500, [null, null, null, null, null, null, null]).status, 'unknown');
  assert.equal(at(500, [null, null, null, null, null, 5, 5]).status, 'spike');
  assert.equal(at(30, [null, null, null, null, null, 20, 20]).status, 'none'); // 30 < 2 x 20
  // the baseline is the known days before the latest one, nearest first, at most 7:
  // null days are skipped (older known days fill in) and days beyond the 7th known day are ignored
  const longSeries = (values) =>
    values.map((value, i) => ({ date: spike.addUtcDays(LATEST_DAY, -(values.length - i)), value })).concat([{ date: LATEST_DAY, value: 60 }]);
  assert.equal(spike.evaluateMentionSpike(longSeries([1000, 1000, 10, 10, 10, 10, 10, 10, 10]), NOW).status, 'spike');
  assert.equal(spike.evaluateMentionSpike(longSeries([10, 10, 10, null, null, 10, 10, 10, 10]), NOW).average, 10);
  // today's partial value is ignored, even a huge one
  assert.equal(at(undefined, flat(5), { today: 999 }).status, 'none');
  assert.equal(at(undefined, flat(5), { today: 999 }).day, '2026-12-16');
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

  // Through the runner: a series without a spike on its newest day gives status ok, no spikes, nothing announced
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

test('mention spike: at most 10 tickers per run, and only windows from the 30, 7, 3 chain are requested', async () => {
  assert.equal(spike.MENTION_SPIKE_MAX_TICKERS, 10);
  assert.equal(spike.MENTION_SPIKE_HISTORY_DAYS, 30);
  assert.equal(spike.MENTION_SPIKE_FALLBACK_HISTORY_DAYS, 7);
  assert.equal(spike.MENTION_SPIKE_SHORTEST_HISTORY_DAYS, 3);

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

    // A stored window outside the chain (e.g. edited by hand) is ignored; 7 and 3 are used while fresh
    const file = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    const tryStored = async (historyDays, historyDaysAt) => {
      fs.writeFileSync(stateFile(), JSON.stringify({ ...file, historyDays, historyDaysAt, lastCheckDay: undefined }));
      net.calls.length = 0;
      await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [AAPL], now: NOW });
      return net.calls.map((c) => c.days);
    };
    for (const odd of [365, 90, 14, 180]) assert.deepEqual(await tryStored(odd, NOW), [30], `stored ${odd}`);
    assert.deepEqual(await tryStored(7, NOW - HOUR), [7]);
    assert.deepEqual(await tryStored(3, NOW - HOUR), [3]);
    assert.deepEqual(await tryStored(7, undefined), [30]); // no timestamp: forgotten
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
  assert.deepEqual([...spike.MENTION_SPIKE_ALLOWED_HISTORY_DAYS], [3, 7, 30, 90, 365]);
  assert.deepEqual([...spike.MENTION_SPIKE_HISTORY_CHAIN], [30, 7, 3]);
  assert.equal(spike.MENTION_SPIKE_WINDOW_MEMORY_DAYS, 7);
  for (const days of spike.MENTION_SPIKE_ALLOWED_HISTORY_DAYS) {
    assert.equal(new URL(spike.buildChartDataUrl(target, days)).searchParams.get('days'), String(days));
  }
});

test('mention spike: bad key, spent quota and network failures stop the run', async () => {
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

});

test('mention spike: a key limited to 3 days gets 403 for 30 and 7, works for 3, and the window is remembered for a week', async () => {
  resetState();
  enable();
  const net = installFetch((call) =>
    call.days > 3 ? TIER : { series: inWindow(series({ latest: 50, baseline: flat(10) }), call.days) }
  );
  try {
    const run = (now, favorites = [AAPL, BTC]) => spike.runMentionSpikeCheck({ trigger: 'auto', favorites, now });
    const daysOf = () => net.calls.map((c) => c.days);

    const first = await run(NOW);
    assert.equal(first.status, 'ok'); // a tier limit is never reported as a bad key
    assert.equal(first.spikes.length, 2); // the 3-day window still has the latest day and 2 baseline days
    assert.deepEqual(daysOf(), [30, 7, 3, 3]); // steps down once, then the second ticker goes straight to 3
    const stored = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    assert.equal(stored.historyDays, 3);
    assert.equal(stored.historyDaysAt, NOW);

    net.calls.length = 0;
    await run(NOW + DAY, [AAPL]);
    assert.deepEqual(daysOf(), [3]);

    net.calls.length = 0;
    await run(NOW + 6 * DAY, [AAPL]);
    assert.deepEqual(daysOf(), [3]); // still remembered after 6 days

    // After 7 days the memory is dropped, so a tier change is noticed
    net.calls.length = 0;
    await run(NOW + 7 * DAY, [AAPL]);
    assert.deepEqual(daysOf(), [30, 7, 3]);
  } finally {
    net.restore();
  }

  // A key that has 7 days: 30 refused, 7 works, and 7 is remembered
  resetState();
  enable();
  const net7 = installFetch((call) =>
    call.days > 7 ? TIER : { series: inWindow(series({ latest: 50, baseline: flat(10) }), call.days) }
  );
  try {
    await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL], now: NOW });
    assert.deepEqual(net7.calls.map((c) => c.days), [30, 7]);
    assert.equal(JSON.parse(fs.readFileSync(stateFile(), 'utf-8')).historyDays, 7);
  } finally {
    net7.restore();
  }

  // Not even 3 days allowed: the ticker is skipped, the run does not fail or report a bad key
  resetState();
  enable();
  const netNone = installFetch(() => TIER);
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'ok');
    assert.equal(res.spikes.length, 0);
    assert.deepEqual(netNone.calls.map((c) => c.days), [30, 7, 3, 3]);
  } finally {
    netNone.restore();
  }
});

test('mention spike: a key that works for 30 days stays on 30 and clears an expired shorter window', async () => {
  resetState();
  enable();
  const net = installFetch((call) => ({ series: inWindow(series({ latest: 50, baseline: flat(10) }), call.days) }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'ok');
    assert.equal(res.spikes.length, 2);
    assert.deepEqual(net.calls.map((c) => c.days), [30, 30]);
    assert.equal('historyDays' in JSON.parse(fs.readFileSync(stateFile(), 'utf-8')), false);

    // A 7-day window remembered 8 days ago has expired: 30 is tried again, works, and the memory is cleared
    const file = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    fs.writeFileSync(stateFile(), JSON.stringify({ ...file, historyDays: 7, historyDaysAt: NOW - 8 * DAY, lastCheckDay: undefined }));
    net.calls.length = 0;
    await spike.runMentionSpikeCheck({ trigger: 'manual', favorites: [AAPL], now: NOW });
    assert.deepEqual(net.calls.map((c) => c.days), [30]);
    const after = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    assert.equal(after.historyDays, undefined);
    assert.equal(after.historyDaysAt, undefined);
  } finally {
    net.restore();
  }
});

test('mention spike: a 403 with another code is not a bad key and does not stop the run; only 401 does', async () => {
  resetState();
  enable();
  const forbidden = { status: 403, body: { success: false, error: { code: 'forbidden' } } };
  let net = installFetch((call) =>
    call.identifier === 'AAPL' ? forbidden : { series: series({ latest: 50, baseline: flat(10) }) }
  );
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.equal(res.status, 'ok');
    assert.deepEqual(res.spikes.map((h) => h.symbol), ['BTC']);
    assert.deepEqual(net.calls.map((c) => c.days), [30, 30]); // no window step-down for an unrelated 403
  } finally {
    net.restore();
  }

  // 403 without a readable body is treated the same way
  resetState();
  enable();
  net = installFetch(() => ({ status: 403, body: null }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC], now: NOW });
    assert.notEqual(res.status, 'invalid-key');
    assert.equal(net.calls.length, 2);
  } finally {
    net.restore();
  }

  // 401 is the bad-key answer and stops the run on the first request
  resetState();
  enable();
  net = installFetch(() => ({ status: 401, body: { success: false, error: { code: 'invalid_token' } } }));
  try {
    const res = await spike.runMentionSpikeCheck({ trigger: 'auto', favorites: [AAPL, BTC, cryptoUtils.buildCryptoIdentifier('BNB', 'USD')], now: NOW });
    assert.equal(res.status, 'invalid-key');
    assert.equal(net.calls.length, 1);
  } finally {
    net.restore();
  }
});

test('mention spike: one known baseline day gives unknown (no alert, no error); two are enough', async () => {
  resetState();
  enable();
  const oneDay = [{ date: '2026-12-16', value: 5 }, { date: LATEST_DAY, value: 500 }];
  const twoDays = [{ date: '2026-12-15', value: 5 }, ...oneDay];
  let points = oneDay;
  const net = installFetch(() => ({ series: points }));
  try {
    const announced = [];
    const run = (trigger) =>
      spike.runMentionSpikeCheck({ trigger, favorites: [AAPL], now: NOW, onSpikes: (h) => announced.push(...h) });

    const unknown = await run('manual');
    assert.equal(unknown.status, 'ok');
    assert.equal(unknown.spikes.length, 0);
    assert.equal(announced.length, 0);

    points = twoDays;
    const known = await run('manual');
    assert.equal(known.status, 'ok');
    assert.equal(known.spikes.length, 1);
    assert.equal(announced.length, 1);
  } finally {
    net.restore();
  }
});

test('mention spike: latest day is the newest point before today, so a delayed key (newest point two days ago) is detected', async () => {
  // Key with a 24-hour delay: the series ends two days ago (2026-12-16 at NOW = 2026-12-18)
  const points = BASELINE_DAYS.slice(0, 6).map((date) => ({ date, value: 10 })).concat([{ date: '2026-12-16', value: 80 }]);

  const direct = spike.evaluateMentionSpike(points, NOW);
  assert.equal(direct.status, 'spike');
  assert.equal(direct.day, '2026-12-16');
  assert.equal(direct.mentions, 80);
  assert.equal(direct.average, 10);

  // Through the runner: the hit and the notification carry the date of that latest day, not "yesterday"
  resetState();
  enable();
  const net = installFetch(() => ({ series: points }));
  try {
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'auto',
      favorites: [AAPL],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.status, 'ok');
    assert.equal(res.spikes.length, 1);
    assert.equal(res.spikes[0].day, '2026-12-16');
    assert.equal(announced.length, 1);
    assert.equal(announced[0].day, '2026-12-16');
    assert.equal(announced[0].mentions, 80);
  } finally {
    net.restore();
  }
});

test('mention spike: points dated today or later are ignored; yesterday is used when it is the newest earlier point', async () => {
  // Key without delay: the last point is today, a partial day
  const noDelay = (yesterday, partialToday) =>
    series({ latest: yesterday, baseline: flat(10), today: partialToday }).concat([{ date: '2026-12-19', value: 5000 }]);

  // A huge partial today does not turn an ordinary yesterday into a spike
  const ordinary = spike.evaluateMentionSpike(noDelay(12, 5000), NOW);
  assert.equal(ordinary.status, 'none');
  assert.equal(ordinary.day, LATEST_DAY);

  // A tiny partial today does not hide a real spike yesterday
  const real = spike.evaluateMentionSpike(noDelay(60, 1), NOW);
  assert.equal(real.status, 'spike');
  assert.equal(real.day, LATEST_DAY);
  assert.equal(real.mentions, 60);
  assert.equal(real.average, 10);

  // A series that only has today (and later) has no eligible point
  const onlyToday = spike.evaluateMentionSpike([{ date: '2026-12-18', value: 500 }, { date: '2026-12-19', value: 500 }], NOW);
  assert.equal(onlyToday.status, 'unknown');
  assert.equal(onlyToday.day, null);
  assert.equal(spike.evaluateMentionSpike([], NOW).status, 'unknown');

  // The partial today point is not part of the baseline either: a spike yesterday is judged against older days
  const base = spike.evaluateMentionSpike(noDelay(60, 900), NOW);
  assert.equal(base.average, 10);

  resetState();
  enable();
  const net = installFetch(() => ({ series: noDelay(60, 1) }));
  try {
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'auto',
      favorites: [AAPL],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.spikes.length, 1);
    assert.equal(announced[0].day, LATEST_DAY);
  } finally {
    net.restore();
  }
});

test('mention spike: a newest eligible point more than 3 days old is unknown (no alert, no error); 3 days is still fine', async () => {
  assert.equal(spike.MENTION_SPIKE_MAX_AGE_DAYS, 3);
  const spiky = (shift) => series({ latest: 80, baseline: flat(10), shift });

  // shift -1: newest point 2026-12-16, 2 days old; shift -2: 2026-12-15, 3 days old -> still evaluated
  assert.equal(spike.evaluateMentionSpike(spiky(-1), NOW).status, 'spike');
  const threeDays = spike.evaluateMentionSpike(spiky(-2), NOW);
  assert.equal(threeDays.status, 'spike');
  assert.equal(threeDays.day, '2026-12-15');
  // shift -3: newest point 2026-12-14, 4 days old -> unknown, but the date of that point is reported
  const fourDays = spike.evaluateMentionSpike(spiky(-3), NOW);
  assert.equal(fourDays.status, 'unknown');
  assert.equal(fourDays.day, '2026-12-14');
  assert.equal(spike.evaluateMentionSpike(spiky(-10), NOW).status, 'unknown');

  resetState();
  enable();
  const net = installFetch(() => ({ series: spiky(-3) }));
  try {
    const announced = [];
    const res = await spike.runMentionSpikeCheck({
      trigger: 'auto',
      favorites: [AAPL],
      now: NOW,
      onSpikes: (h) => announced.push(...h),
    });
    assert.equal(res.status, 'ok'); // not an error
    assert.equal(res.spikes.length, 0);
    assert.equal(announced.length, 0);
  } finally {
    net.restore();
  }
});

test('mention spike: the same latest day is never announced twice, a new latest day is', async () => {
  resetState();
  enable();
  // A delayed key: the newest point is always two days before the day of the check
  let shift = -1;
  const net = installFetch(() => ({ series: series({ latest: 80, baseline: flat(10), shift }) }));
  try {
    const announced = [];
    const run = (trigger, now) =>
      spike.runMentionSpikeCheck({ trigger, favorites: [AAPL], now, onSpikes: (h) => announced.push(...h) });

    const first = await run('auto', NOW);
    assert.equal(first.spikes.length, 1);
    assert.equal(announced.length, 1);
    assert.equal(announced[0].day, '2026-12-16');

    // Next UTC day, the API has not moved on: the newest point is still 2026-12-16 -> reported, not announced again
    const stale = await run('auto', NOW + 24 * HOUR);
    assert.equal(stale.status, 'ok');
    assert.equal(stale.spikes.length, 1);
    assert.equal(announced.length, 1);

    // Manual checks on the same data stay quiet too
    await run('manual', NOW + 25 * HOUR);
    assert.equal(announced.length, 1);

    // The API moves on: a new latest day is announced once
    shift = 0;
    await run('auto', NOW + 48 * HOUR);
    assert.equal(announced.length, 2);
    assert.equal(announced[1].day, '2026-12-17');
    await run('manual', NOW + 49 * HOUR);
    assert.equal(announced.length, 2);
  } finally {
    net.restore();
  }
});
