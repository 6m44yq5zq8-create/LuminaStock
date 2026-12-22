import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

// Isolated userData dir so parallel test files never collide on news-provider.json
const ISOLATED_USERDATA = fs.mkdtempSync(path.join(os.tmpdir(), 'luminastock-news-userdata-'));
process.env.LUMINASTOCK_TEST_USERDATA = ISOLATED_USERDATA;

const require = createRequire(import.meta.url);
const BUILD_DIR = process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build');
const ELEC_DIR = path.join(BUILD_DIR, 'electron');
const UTIL_DIR = path.join(BUILD_DIR, 'utils');

const storage = require(path.join(ELEC_DIR, 'storage.cjs'));
const newsUtils = require(path.join(UTIL_DIR, 'newsUtils.cjs'));
const newsProvider = require(path.join(ELEC_DIR, 'newsProviderService.cjs'));

const ON_STOCK = {
  id: 'US:ON',
  symbol: 'ON',
  yahooSymbol: 'ON',
  name: 'ON Semiconductor Corporation',
  market: 'US',
  exchange: 'NASDAQ',
  currency: 'USD',
  assetType: 'EQUITY',
};

const AAPL_STOCK = {
  id: 'US:AAPL',
  symbol: 'AAPL',
  yahooSymbol: 'AAPL',
  name: 'Apple Inc.',
  market: 'US',
  exchange: 'NASDAQ',
  currency: 'USD',
  assetType: 'EQUITY',
};

const MOUTAI_STOCK = {
  id: 'SH:600519',
  symbol: '600519',
  yahooSymbol: '600519.SS',
  eastmoneySecid: '1.600519',
  name: '贵州茅台',
  market: 'SH',
  exchange: 'SSE',
  currency: 'CNY',
  assetType: 'EQUITY',
};

const BTC_STOCK = {
  id: 'GLOBAL:BTC-USD',
  symbol: 'BTC-USD',
  yahooSymbol: 'BTC-USD',
  name: 'Bitcoin USD',
  market: 'GLOBAL',
  exchange: 'CRYPTO',
  currency: 'USD',
  assetType: 'CRYPTO',
};

function newsConfigPath() {
  return path.join(storage.getActiveStoreDir(), 'news-provider.json');
}

function resetNewsState() {
  newsProvider.clearNewsProviderCache();
  fs.rmSync(newsConfigPath(), { force: true });
}

test.after(() => {
  fs.rmSync(ISOLATED_USERDATA, { recursive: true, force: true });
});

test('newsUtils: URL normalization and headline suffix cleaning', () => {
  assert.equal(
    newsUtils.normalizeNewsUrl(
      'https://www.reuters.com/tech/onsemi-savings/?utm_source=yahoo&utm_medium=rss&id=42&fbclid=abc#section'
    ),
    'https://reuters.com/tech/onsemi-savings?id=42'
  );
  assert.equal(
    newsUtils.cleanNewsHeadline('UPDATE 1-onsemi sets $500M annual savings target - Reuters'),
    'onsemi sets $500M annual savings target'
  );
  assert.equal(
    newsUtils.cleanNewsHeadline('onsemi sets $500M annual savings target | Bloomberg'),
    'onsemi sets $500M annual savings target'
  );
  assert.equal(
    newsUtils.cleanNewsHeadline('[快讯] 贵州茅台发布2026年三季度业绩报告 — 财联社'),
    '贵州茅台发布2026年三季度业绩报告'
  );
});

test('newsUtils: English duplicate coverage collapses into one story card preferring authoritative outlet', () => {
  const baseTs = Date.UTC(2026, 11, 20, 14, 0, 0);
  const items = [
    {
      id: 'blog-1',
      title: 'onsemi sets $500M annual savings target - Seeking Alpha',
      publisher: 'Seeking Alpha',
      link: 'https://seekingalpha.com/article/1001?utm_source=rss',
      publishedAt: baseTs + 30 * 60_000,
    },
    {
      id: 'reuters-1',
      title: 'UPDATE 1-onsemi sets $500M annual savings target - Reuters',
      publisher: 'Reuters',
      link: 'https://www.reuters.com/business/onsemi-savings-target/?utm_campaign=feed',
      publishedAt: baseTs + 15 * 60_000,
      summary: 'onsemi announced a restructuring plan targeting $500M in annual savings.',
    },
    {
      id: 'bloomberg-1',
      title: 'onsemi sets $500M annual savings target | Bloomberg',
      publisher: 'Bloomberg',
      link: 'https://www.bloomberg.com/news/articles/onsemi-savings',
      publishedAt: baseTs,
    },
    {
      id: 'reuters-dup-url',
      title: 'onsemi sets $500M annual savings target',
      publisher: 'Reuters',
      link: 'https://reuters.com/business/onsemi-savings-target?utm_medium=social',
      publishedAt: baseTs + 15 * 60_000,
    },
    {
      id: 'separate-event',
      title: 'Apple unveils new MacBook Pro chip lineup with faster neural engine',
      publisher: 'CNBC',
      link: 'https://www.cnbc.com/2026/12/20/apple-macbook-chip.html',
      publishedAt: baseTs - 2 * 3600_000,
    },
  ];

  const grouped = newsUtils.dedupeAndGroupNews(items);
  assert.equal(grouped.length, 2);

  const onsemiCard = grouped[0];
  assert.equal(onsemiCard.publisher, 'Reuters'); // higher authority within 6h window
  assert.equal(onsemiCard.relatedCount, 3);
  assert.deepEqual(onsemiCard.relatedSources, ['Reuters', 'Bloomberg', 'Seeking Alpha']);
  assert.equal(onsemiCard.relatedItems?.length, 2);
  assert.ok(onsemiCard.summary?.includes('$500M'));

  const appleCard = grouped[1];
  assert.equal(appleCard.publisher, 'CNBC');
  assert.equal(appleCard.relatedCount, undefined);
  assert.equal(appleCard.relatedItems, undefined);
});

test('newsUtils: Chinese duplicate headlines collapse via CJK bigram Jaccard similarity', () => {
  const baseTs = Date.UTC(2026, 11, 20, 8, 0, 0);
  const items = [
    {
      id: 'cn-1',
      title: '贵州茅台发布2026年三季度业绩报告 净利润同比增长超12% — 财联社',
      publisher: '财联社',
      link: 'https://www.cls.cn/detail/10001?utm_source=app',
      publishedAt: baseTs + 20 * 60_000,
    },
    {
      id: 'cn-2',
      title: '贵州茅台发布2026年三季度业绩报告净利润同比增长超12% | 证券时报',
      publisher: '证券时报',
      link: 'https://www.stcn.com/article/20002.html',
      publishedAt: baseTs + 10 * 60_000,
    },
    {
      id: 'cn-3',
      title: '东方财富：贵州茅台发布2026年三季度业绩报告，净利润同比增长超12%',
      publisher: '东方财富网',
      link: 'https://finance.eastmoney.com/a/30003.html',
      publishedAt: baseTs,
    },
    {
      id: 'cn-other',
      title: '茅台集团举行年度渠道经销商座谈会并部署春节备货计划',
      publisher: '证券日报',
      link: 'https://www.zqrb.cn/article/40004.html',
      publishedAt: baseTs - 3600_000,
    },
  ];

  const grouped = newsUtils.dedupeAndGroupNews(items);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].relatedCount, 3);
  assert.equal(grouped[0].relatedItems?.length, 2);
  assert.ok(grouped[0].relatedSources?.includes('财联社'));
  assert.ok(grouped[0].relatedSources?.includes('证券时报'));
  assert.ok(grouped[0].relatedSources?.includes('东方财富网'));
  assert.equal(grouped[1].id, 'cn-other');
  assert.equal(grouped[1].relatedCount, undefined);
});

test('newsUtils: short US ticker ON prioritizes company queries and filters unrelated false positives', () => {
  assert.equal(newsUtils.isShortUsTicker(ON_STOCK), true);
  assert.equal(newsUtils.isShortUsTicker(AAPL_STOCK), false);
  assert.equal(newsUtils.isShortUsTicker(MOUTAI_STOCK), false);
  assert.equal(newsUtils.isShortUsTicker(BTC_STOCK), false);

  const queries = newsUtils.buildYahooNewsQueries(ON_STOCK);
  assert.ok(queries[0].toLowerCase().includes('onsemi') || queries[0].toLowerCase().includes('semiconductor'));
  assert.equal(queries[queries.length - 1], 'ON'); // bare short ticker only last

  const rawItems = [
    {
      id: 'fp-1',
      title: 'Focus on Fed Rate Cut Outlook as Bonds Rally on Thursday',
      publisher: 'MarketWatch',
      link: 'https://example.com/fed-1',
      publishedAt: 1000,
    },
    {
      id: 'fp-2',
      title: 'Oil Prices Slip on Demand Worries Ahead of OPEC Meeting',
      publisher: 'Reuters',
      link: 'https://example.com/oil-2',
      publishedAt: 2000,
    },
    {
      id: 'tp-alias',
      title: 'onsemi announces annual savings target of $500M',
      publisher: 'Reuters',
      link: 'https://example.com/onsemi-1',
      publishedAt: 3000,
    },
    {
      id: 'tp-name',
      title: 'ON Semiconductor expands silicon carbide wafer facility',
      publisher: 'Bloomberg',
      link: 'https://example.com/onsemi-2',
      publishedAt: 4000,
    },
    {
      id: 'tp-related',
      title: 'Chip sector rally lifts automotive suppliers',
      publisher: 'CNBC',
      link: 'https://example.com/chips-3',
      publishedAt: 5000,
      relatedTickers: ['NXPI', 'ON'],
    },
    {
      id: 'tp-cashtag',
      title: 'Traders watch $ON ahead of quarterly earnings release',
      publisher: 'Benzinga',
      link: 'https://example.com/onsemi-4',
      publishedAt: 6000,
    },
  ];

  const filtered = newsUtils.filterRelevantNews(rawItems, ON_STOCK);
  assert.deepEqual(
    filtered.map((x) => x.id),
    ['tp-alias', 'tp-name', 'tp-related', 'tp-cashtag']
  );

  // Normal tickers and non-US markets must NOT be over-filtered
  assert.equal(newsUtils.filterRelevantNews([rawItems[0]], AAPL_STOCK).length, 1);
  assert.equal(newsUtils.filterRelevantNews([rawItems[0]], MOUTAI_STOCK).length, 1);
  assert.equal(newsUtils.filterRelevantNews([rawItems[0]], BTC_STOCK).length, 1);
});

test('newsProviderService: builds HTTPS requests and parses all 5 provider payloads', () => {
  const nowMs = Date.UTC(2026, 11, 20, 12, 0, 0);

  // Reject plaintext HTTP custom endpoint
  assert.throws(
    () =>
      newsProvider.buildNewsProviderRequest(
        'custom-http',
        ON_STOCK,
        'secret1234',
        'http://insecure.example.com/news?symbol={symbol}'
      ),
    /HTTPS/i
  );

  // 1. Finnhub
  const fhReq = newsProvider.buildNewsProviderRequest('finnhub', ON_STOCK, 'fh_key_123', undefined, 'en', nowMs);
  assert.match(fhReq.url, /^https:\/\/finnhub\.io\/api\/v1\/company-news\?symbol=ON&from=2026-12-13&to=2026-12-20$/);
  assert.equal(fhReq.headers['X-Finnhub-Token'], 'fh_key_123');
  const fhParsed = newsProvider.parseNewsProviderPayload('finnhub', [
    { id: 11, headline: 'onsemi beats Q4 estimates', source: 'Reuters', url: 'https://r.example/1', datetime: 1766232000, summary: 'Strong auto chips' },
  ]);
  assert.equal(fhParsed.items.length, 1);
  assert.equal(fhParsed.items[0].publishedAt, 1766232000 * 1000);

  // 2. Marketaux
  const mxReq = newsProvider.buildNewsProviderRequest('marketaux', ON_STOCK, 'mx_key_123');
  assert.match(mxReq.url, /^https:\/\/api\.marketaux\.com\/v1\/news\/all\?symbols=ON/);
  const mxParsed = newsProvider.parseNewsProviderPayload('marketaux', {
    data: [
      { uuid: 'mx-1', title: 'onsemi silicon carbide update', source: 'Bloomberg', url: 'https://b.example/2', published_at: '2026-12-20T10:00:00Z', description: 'Capex plan', entities: [{ symbol: 'ON' }] },
    ],
  });
  assert.equal(mxParsed.items.length, 1);
  assert.deepEqual(mxParsed.items[0].relatedTickers, ['ON']);

  // 3. Alpha Vantage (compact UTC date + Note rate limit detection)
  const avReq = newsProvider.buildNewsProviderRequest('alphavantage', BTC_STOCK, 'av_key_123');
  assert.match(avReq.url, /^https:\/\/www\.alphavantage\.co\/query\?function=NEWS_SENTIMENT&tickers=CRYPTO%3ABTC/);
  const avParsed = newsProvider.parseNewsProviderPayload('alphavantage', {
    feed: [
      { title: 'Bitcoin breaks resistance', source: 'CoinDesk', url: 'https://cd.example/btc', time_published: '20261220T103000', summary: 'BTC rallies' },
    ],
  });
  assert.equal(avParsed.items.length, 1);
  assert.equal(avParsed.items[0].publishedAt, Date.UTC(2026, 11, 20, 10, 30, 0));
  const avLimit = newsProvider.parseNewsProviderPayload('alphavantage', {
    Note: 'Thank you for using Alpha Vantage! Our standard API rate limit is 25 requests per day.',
  });
  assert.equal(avLimit.rateLimited, true);

  // 4. AlphAI (collapse=story + Bearer header + related metadata)
  const aiReq = newsProvider.buildNewsProviderRequest('alphai', ON_STOCK, 'ai_key_123');
  assert.equal(aiReq.url, 'https://api.alphai.io/api/news/?symbol=ON&collapse=story');
  assert.equal(aiReq.headers.Authorization, 'Bearer ai_key_123');
  const aiParsed = newsProvider.parseNewsProviderPayload('alphai', {
    results: [
      {
        story_id: 'story-on-1',
        title: 'onsemi targets annual savings',
        publisher: 'Reuters',
        url: 'https://reuters.com/on-story',
        published_at: '2026-12-20T09:00:00Z',
        related_count: 4,
        sources: ['Reuters', 'Bloomberg'],
        related: [
          { title: 'onsemi savings plan', source: 'Bloomberg', url: 'https://bloomberg.com/on-story', published_at: '2026-12-20T08:45:00Z' },
        ],
      },
    ],
  });
  assert.equal(aiParsed.items.length, 1);
  assert.equal(aiParsed.items[0].relatedCount, 4);
  assert.equal(aiParsed.items[0].relatedItems?.length, 1);
  const aiGrouped = newsUtils.dedupeAndGroupNews(aiParsed.items);
  assert.equal(aiGrouped[0].relatedCount, 4);

  // 5. Custom HTTPS
  const cuReq = newsProvider.buildNewsProviderRequest(
    'custom-http',
    ON_STOCK,
    'cu_key_123',
    'https://news.example.com/api?q={symbol}&lang={lang}',
    'zh-CN'
  );
  assert.equal(cuReq.url, 'https://news.example.com/api?q=ON&lang=zh-CN');
  assert.equal(cuReq.headers.Authorization, 'Bearer cu_key_123');
  const cuParsed = newsProvider.parseNewsProviderPayload('custom-http', {
    articles: [{ title: 'Custom feed story', source: 'Wire', url: 'https://wire.example/c1', publishedAt: nowMs }],
  });
  assert.equal(cuParsed.items.length, 1);
});

test('newsProviderService: HTTP 429, 401, and network errors retain previous results without leaking secrets', async () => {
  resetNewsState();
  const secretKey = 'super_secret_news_key_9876';
  newsProvider.saveNewsProviderConfig({
    enabled: true,
    provider: 'alphai',
    apiKey: secretKey,
  });

  // First call succeeds with duplicate coverage collapsed into 1 story
  const firstRes = await newsProvider.fetchThirdPartyNews(ON_STOCK, 'en', {
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          results: [
            { title: 'onsemi targets $500M savings - Reuters', publisher: 'Reuters', url: 'https://r.example/on', published_at: '2026-12-20T10:00:00Z' },
            { title: 'onsemi targets $500M savings | Bloomberg', publisher: 'Bloomberg', url: 'https://b.example/on', published_at: '2026-12-20T09:50:00Z' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      ),
  });
  assert.equal(firstRes.errorCode, undefined);
  assert.equal(firstRes.items.length, 1);
  assert.equal(firstRes.items[0].relatedCount, 2);

  // Subsequent 429 keeps previous list intact
  const rateLimitRes = await newsProvider.fetchThirdPartyNews(ON_STOCK, 'en', {
    fetchImpl: async () => new Response('rate limit', { status: 429 }),
  });
  assert.equal(rateLimitRes.errorCode, 'rate-limited');
  assert.equal(rateLimitRes.preservePrevious, true);
  assert.equal(rateLimitRes.items.length, 1);
  assert.equal(rateLimitRes.items[0].title, firstRes.items[0].title);

  // Subsequent 401 keeps previous list intact
  const authRes = await newsProvider.fetchThirdPartyNews(ON_STOCK, 'en', {
    fetchImpl: async () => new Response('unauthorized', { status: 401 }),
  });
  assert.equal(authRes.errorCode, 'auth');
  assert.equal(authRes.preservePrevious, true);
  assert.equal(authRes.items.length, 1);

  // Network error mentioning secret key must redact the secret and retain items
  const netRes = await newsProvider.fetchThirdPartyNews(ON_STOCK, 'en', {
    fetchImpl: async () => {
      throw new Error(`request failed with token ${secretKey}`);
    },
  });
  assert.equal(netRes.errorCode, 'network');
  assert.equal(netRes.preservePrevious, true);
  assert.equal(netRes.items.length, 1);
  assert.equal(netRes.errorMessage?.includes(secretKey), false);
});

test('newsProviderService/storage: disabled by default creates no file and encrypts keys with 0o600', async () => {
  resetNewsState();
  assert.equal(fs.existsSync(newsConfigPath()), false);

  const initial = newsProvider.getNewsProviderConfig();
  assert.equal(initial.enabled, false);
  assert.equal(initial.hasApiKey, false);
  assert.equal(fs.existsSync(newsConfigPath()), false);

  // Disabled state sends zero requests and writes no file
  let fetchCalled = 0;
  const offRes = await newsProvider.fetchThirdPartyNews(ON_STOCK, 'en', {
    fetchImpl: async () => {
      fetchCalled++;
      throw new Error('must not call fetch when disabled');
    },
  });
  assert.equal(fetchCalled, 0);
  assert.equal(offRes.source, 'builtin');
  assert.equal(fs.existsSync(newsConfigPath()), false);

  // Saving disabled empty config still leaves no file on disk
  newsProvider.saveNewsProviderConfig({ enabled: false, provider: 'finnhub' });
  assert.equal(fs.existsSync(newsConfigPath()), false);

  // Saving an API key encrypts it on disk with POSIX 0o600 and never stores plaintext
  const plainKey = 'live_news_secret_token_4321';
  const saved = newsProvider.saveNewsProviderConfig({
    enabled: true,
    provider: 'finnhub',
    apiKey: plainKey,
  });
  assert.equal(saved.enabled, true);
  assert.equal(saved.hasApiKey, true);
  assert.equal(saved.maskedApiKey.includes(plainKey), false);
  assert.equal(fs.existsSync(newsConfigPath()), true);

  const rawFile = fs.readFileSync(newsConfigPath(), 'utf-8');
  assert.equal(rawFile.includes(plainKey), false);
  assert.ok(rawFile.includes('encryptedApiKeyBase64'));
  if (process.platform !== 'win32') {
    const mode = fs.statSync(newsConfigPath()).mode & 0o777;
    assert.equal(mode, 0o600);
  }

  // Decrypted key round-trips cleanly
  const rec = storage.readNewsProviderRecord();
  assert.equal(storage.readNewsProviderApiKey(rec), plainKey);

  // Clearing key removes secret cleanly
  const cleared = newsProvider.saveNewsProviderConfig({
    enabled: false,
    provider: 'finnhub',
    clearApiKey: true,
  });
  assert.equal(cleared.hasApiKey, false);
  assert.equal(storage.readNewsProviderApiKey(storage.readNewsProviderRecord()), '');
});
