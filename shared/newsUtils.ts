import type { StockIdentifier, StockNewsItem, StockNewsRelatedItem } from './types';
import { CRYPTO_CATALOG_MAP, isCryptoAsset, parseCryptoPair } from './cryptoUtils';

export interface RawNewsCandidate extends StockNewsItem {
  relatedTickers?: string[];
  storyId?: string;
}

const TRACKING_PARAM_NAMES = new Set([
  'fbclid',
  'gclid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'guccounter',
  'guce_referrer',
  'guce_referrer_sig',
  'ncid',
  'ocid',
  'ref',
  'ref_src',
  'src',
  'partner',
  'cmpid',
  'mod',
  'tsrc',
  '.tsrc',
]);

const KNOWN_PUBLISHERS: ReadonlyArray<string> = [
  'reuters',
  'bloomberg',
  'yahoo finance',
  'cnbc',
  'marketwatch',
  'seeking alpha',
  'investing.com',
  'tipranks',
  'zacks',
  "barron's",
  'barrons',
  'wsj',
  'the wall street journal',
  'wall street journal',
  'financial times',
  'the motley fool',
  'motley fool',
  'benzinga',
  'globenewswire',
  'pr newswire',
  'business wire',
  'accesswire',
  'coindesk',
  'cointelegraph',
  'the block',
  'decrypt',
  '东方财富网',
  '东方财富',
  '财联社',
  '证券时报',
  '证券时报网',
  '中国证券报',
  '上海证券报',
  '证券日报',
  '第一财经',
  '每日经济新闻',
  '界面新闻',
  '同花顺财经',
  '新浪财经',
  '格隆汇',
  '智通财经',
  '华尔街见闻',
  '金十数据',
  '彭博',
  '路透',
];

const KNOWN_PUBLISHER_SET = new Set(KNOWN_PUBLISHERS);

const ENGLISH_STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'by',
  'with',
  'from',
  'as',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'and',
  'or',
  'but',
  'its',
  'it',
  'that',
  'this',
  'these',
  'those',
  'says',
  'said',
  'report',
  'reports',
  'news',
  'stock',
  'stocks',
  'shares',
  'inc',
  'corp',
  'ltd',
  'amid',
  'after',
  'over',
  'into',
  'about',
  'will',
  'has',
  'have',
  'had',
]);

const SHORT_US_TICKER_ALIASES: Readonly<Record<string, readonly string[]>> = {
  ON: ['onsemi', 'on semiconductor'],
  C: ['citigroup', 'citi'],
  F: ['ford', 'ford motor'],
  T: ['at&t', 'att'],
  V: ['visa'],
  GE: ['general electric', 'ge aerospace', 'ge vernova'],
  GM: ['general motors'],
  BA: ['boeing'],
  KO: ['coca-cola', 'coca cola'],
  MA: ['mastercard'],
  GS: ['goldman sachs'],
  MS: ['morgan stanley'],
  HD: ['home depot'],
  PG: ['procter & gamble', 'procter gamble'],
  PM: ['philip morris'],
  MO: ['altria'],
  MU: ['micron'],
  AI: ['c3.ai', 'c3 ai'],
};

const GENERIC_COMPANY_WORDS = new Set([
  'the',
  'and',
  'for',
  'new',
  'holding',
  'holdings',
  'group',
  'international',
  'global',
  'financial',
  'services',
  'systems',
  'capital',
  'partners',
  'enterprises',
  'technologies',
  'technology',
  'corporation',
  'company',
  'limited',
  'common',
  'stock',
  'class',
  'adr',
  'ads',
  'plc',
  'inc',
  'corp',
  'ltd',
]);

const STORY_GROUP_WINDOW_MS = 72 * 3600 * 1000;
const AUTHORITY_PREFERENCE_WINDOW_MS = 6 * 3600 * 1000;

/**
 * Normalizes a news URL for deduplication: strips www., tracking params (utm_*, fbclid, etc.),
 * hash fragments, and trailing slashes while sorting remaining query params.
 */
export function normalizeNewsUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathName =
      parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname;

    const keptParams: Array<[string, string]> = [];
    parsed.searchParams.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (lowerKey.startsWith('utm_') || TRACKING_PARAM_NAMES.has(lowerKey)) {
        return;
      }
      keptParams.push([lowerKey, value]);
    });
    keptParams.sort(([ka, va], [kb, vb]) => ka.localeCompare(kb) || va.localeCompare(vb));

    const query =
      keptParams.length > 0
        ? `?${keptParams.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`
        : '';
    return `${protocol}//${host}${pathName}${query}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

function hasMeaningfulPrefix(prefix: string): boolean {
  const p = prefix.trim();
  if (!p) return false;
  const cjkCount = (p.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  if (cjkCount >= 4) return true;
  return p.length >= 12;
}

/**
 * Removes leading wire prefixes (e.g. "UPDATE 1-", "[快讯]") and trailing publisher suffixes
 * (e.g. "- Reuters", "| Bloomberg", "— 财联社").
 */
export function cleanNewsHeadline(rawTitle: string): string {
  let title = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!title) return '';

  title = title.replace(
    /^(?:(?:\[[^\]]{1,12}\]|【[^】]{1,12}】)\s*|(?:UPDATE\s*\d*\s*[-:]|BRIEF\s*[-:]|CORRECTED\s*[-:]|EXCLUSIVE\s*[-:]|BREAKING\s*[-:]|RPT\s*[-:])\s*)+/i,
    ''
  ).trim();

  for (let pass = 0; pass < 2; pass++) {
    const match = title.match(/^(.*)\s+(?:[-—–|·]|::)\s+([^|]+)$/);
    if (!match) break;
    const prefix = match[1].trim();
    const suffix = match[2].trim();
    if (!hasMeaningfulPrefix(prefix) || !suffix) break;

    const lowerSuffix = suffix.toLowerCase();
    const words = suffix.split(/\s+/).filter(Boolean);
    const isKnown = KNOWN_PUBLISHER_SET.has(lowerSuffix);
    const isGenericSource =
      suffix.length <= 28 && words.length <= 4 && !/[\d%]/.test(suffix);
    if (isKnown || isGenericSource) {
      title = prefix;
    } else {
      break;
    }
  }

  return title.trim();
}

function normalizeAsciiToken(raw: string): string {
  let tok = raw.replace(/'s$/i, '').toLowerCase();
  if (
    tok.length >= 5 &&
    tok.endsWith('s') &&
    !tok.endsWith('ss') &&
    !tok.endsWith('us') &&
    !tok.endsWith('is')
  ) {
    tok = tok.slice(0, -1);
  }
  return tok;
}

/**
 * Produces mixed English word tokens and CJK/Kana/Hangul 2-gram tokens for title similarity.
 */
export function tokenizeNewsTitle(title: string): Set<string> {
  const cleaned = cleanNewsHeadline(title).toLowerCase();
  const tokens = new Set<string>();
  if (!cleaned) return tokens;

  const cjkRuns = cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g) || [];
  for (const run of cjkRuns) {
    if (run.length === 1) {
      tokens.add(run);
    } else {
      for (let i = 0; i < run.length - 1; i++) {
        tokens.add(run.slice(i, i + 2));
      }
    }
  }

  const asciiMatches = cleaned.match(/[a-z0-9]+(?:'[a-z]+)?(?:\.[a-z0-9]+)?/g) || [];
  for (const raw of asciiMatches) {
    const tok = normalizeAsciiToken(raw);
    if (!tok) continue;
    if (ENGLISH_STOP_WORDS.has(tok)) continue;
    if (tok.length === 1 && !/\d/.test(tok)) continue;
    tokens.add(tok);
  }

  return tokens;
}

export function computeTitleSimilarity(
  titleA: string,
  titleB: string
): { jaccard: number; overlap: number; minSize: number } {
  const setA = tokenizeNewsTitle(titleA);
  const setB = tokenizeNewsTitle(titleB);
  const minSize = Math.min(setA.size, setB.size);
  if (minSize === 0) {
    return { jaccard: 0, overlap: 0, minSize: 0 };
  }

  let intersection = 0;
  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const tok of smaller) {
    if (larger.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return {
    jaccard: union > 0 ? intersection / union : 0,
    overlap: intersection / minSize,
    minSize,
  };
}

export function getNewsPublisherAuthority(publisher: string): number {
  const p = String(publisher || '').trim().toLowerCase();
  if (!p) return 1;
  if (
    /\b(reuters|bloomberg|financial times|wsj|wall street journal|associated press|dow jones)\b/.test(
      p
    ) ||
    /(财联社|证券时报|中国证券报|上海证券报|证券日报|第一财经|新华社)/.test(p)
  ) {
    return 3;
  }
  if (
    /\b(cnbc|barron'?s|marketwatch|yahoo finance|coindesk|the block|cointelegraph)\b/.test(p) ||
    /(界面新闻|每日经济新闻|华尔街见闻|格隆汇|智通财经|东方财富)/.test(p)
  ) {
    return 2;
  }
  return 1;
}

function getCleanUsSymbol(stock: StockIdentifier): string {
  return String(stock.symbol || '')
    .trim()
    .replace(/\.US$/i, '')
    .toUpperCase();
}

export function isShortUsTicker(stock: StockIdentifier): boolean {
  if (!stock || stock.market !== 'US') return false;
  if (String(stock.symbol || '').startsWith('^')) return false;
  if (isCryptoAsset(stock)) return false;
  const compact = getCleanUsSymbol(stock).replace(/[^A-Z0-9]/g, '');
  return compact.length >= 1 && compact.length <= 2;
}

function stripCorporateSuffixes(name: string): string {
  return String(name || '')
    .replace(
      /\b(Inc\.?|Corp\.?|Corporation|Company|Co\.?|Ltd\.?|Limited|PLC|N\.?V\.?|S\.?E\.?|S\.?A\.?|A\.?G\.?|Holding|Holdings|Group|Class\s+[ABC]|Common\s+Stock|ADR|ADS)\b/gi,
      ' '
    )
    .replace(/[(),.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractCompanyKeywords(stock: StockIdentifier): string[] {
  const keywords: string[] = [];
  const seen = new Set<string>();
  const add = (raw?: string) => {
    const val = String(raw || '').trim().toLowerCase();
    if (!val || val.length < 3 || seen.has(val)) return;
    seen.add(val);
    keywords.push(val);
  };

  const cleanSym = getCleanUsSymbol(stock);
  const aliases = SHORT_US_TICKER_ALIASES[cleanSym];
  if (aliases) {
    for (const a of aliases) add(a);
  }

  const cleanedName = stripCorporateSuffixes(stock.name || '');
  if (cleanedName.length >= 3) {
    add(cleanedName);
  }
  for (const part of cleanedName.split(/\s+/)) {
    const lower = part.toLowerCase();
    if (lower.length >= 3 && !GENERIC_COMPANY_WORDS.has(lower)) {
      add(lower);
    }
  }

  return keywords;
}

/**
 * Builds prioritized Yahoo News search queries.
 * For short US tickers (len <= 2 like ON, C, F), prefers company name/aliases before the bare symbol.
 */
export function buildYahooNewsQueries(stock: StockIdentifier): string[] {
  const candidates: string[] = [];
  const addUnique = (raw?: string) => {
    const q = String(raw || '').trim();
    if (q && !candidates.includes(q)) candidates.push(q);
  };

  const isCrypto = isCryptoAsset(stock);
  const cleanName = stripCorporateSuffixes(stock.name || '');
  const baseTicker = String(stock.symbol || '').split('.')[0].replace(/^\^/, '');

  if (isShortUsTicker(stock)) {
    const sym = getCleanUsSymbol(stock);
    const aliases = SHORT_US_TICKER_ALIASES[sym] || [];
    if (aliases[0]) addUnique(aliases[0]);
    if (cleanName) addUnique(cleanName);
    const primaryKeyword = aliases[0] || cleanName;
    if (sym && primaryKeyword) {
      addUnique(`${sym} ${primaryKeyword}`);
    }
    for (const alias of aliases.slice(1)) {
      addUnique(alias);
    }
    addUnique(sym);
    return candidates;
  }

  if (isCrypto) {
    const parsedCrypto = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', {
      allowBareCatalog: true,
    });
    const baseCoin = parsedCrypto?.base || String(stock.symbol || '').split('-')[0];
    const entry = CRYPTO_CATALOG_MAP.get(baseCoin);
    if (entry?.name) addUnique(entry.name.replace(/\s+USD$/, ''));
    if (baseCoin) addUnique(baseCoin);
  }

  if (stock.market === 'US' && !String(stock.symbol || '').startsWith('^')) {
    addUnique(stock.symbol);
  }
  if (cleanName) addUnique(cleanName);
  if (baseTicker) addUnique(baseTicker);

  return candidates;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatchesText(lowerText: string, keyword: string): boolean {
  if (!keyword) return false;
  if (/^[a-z0-9]+$/.test(keyword)) {
    return new RegExp(`\\b${escapeRegExp(keyword)}\\b`, 'i').test(lowerText);
  }
  return lowerText.includes(keyword);
}

/**
 * Filters out obvious false-positive news matches for 1–2 character US tickers (e.g. "ON", "C", "F").
 * Normal tickers and non-US markets always pass through untouched.
 */
export function isNewsItemRelevantToStock(
  item: RawNewsCandidate,
  stock: StockIdentifier
): boolean {
  if (!isShortUsTicker(stock)) return true;

  const cleanSym = getCleanUsSymbol(stock);
  const yahooSym = String(stock.yahooSymbol || '').trim().toUpperCase();

  if (Array.isArray(item.relatedTickers) && item.relatedTickers.length > 0) {
    const matchedTicker = item.relatedTickers.some((rt) => {
      const upper = String(rt || '').trim().toUpperCase();
      return upper === cleanSym || (yahooSym !== '' && upper === yahooSym);
    });
    if (matchedTicker) return true;
  }

  const rawText = `${item.title || ''} ${item.summary || ''}`;
  const symRe = escapeRegExp(cleanSym);
  if (
    new RegExp(`\\$${symRe}\\b`).test(rawText) ||
    new RegExp(`\\b(?:NYSE|NASDAQ|AMEX|CBOE|ARCA):\\s*${symRe}\\b`).test(rawText) ||
    new RegExp(`\\(\\s*${symRe}\\s*\\)`).test(rawText)
  ) {
    return true;
  }

  const lowerText = rawText.toLowerCase();
  const keywords = extractCompanyKeywords(stock);
  if (keywords.some((kw) => keywordMatchesText(lowerText, kw))) {
    return true;
  }

  return false;
}

export function filterRelevantNews<T extends RawNewsCandidate>(
  items: T[],
  stock: StockIdentifier
): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  if (!isShortUsTicker(stock)) return items;
  return items.filter((item) => isNewsItemRelevantToStock(item, stock));
}

function areStoriesSimilar(a: RawNewsCandidate, b: RawNewsCandidate): boolean {
  const urlA = normalizeNewsUrl(a.link);
  const urlB = normalizeNewsUrl(b.link);
  if (urlA && urlB && urlA === urlB) return true;

  if (a.storyId && b.storyId && a.storyId.trim() && a.storyId.trim() === b.storyId.trim()) {
    return true;
  }

  const cleanA = cleanNewsHeadline(a.title).toLowerCase();
  const cleanB = cleanNewsHeadline(b.title).toLowerCase();
  if (cleanA && cleanB && cleanA === cleanB) return true;

  if (Math.abs(a.publishedAt - b.publishedAt) > STORY_GROUP_WINDOW_MS) {
    return false;
  }

  const { jaccard, overlap, minSize } = computeTitleSimilarity(cleanA, cleanB);
  if (minSize >= 3 && jaccard >= 0.45) return true;
  if (minSize >= 4 && overlap >= 0.72 && jaccard >= 0.35) return true;
  if (minSize > 0 && minSize < 3 && jaccard >= 0.75) return true;
  return false;
}

function comparePrimaryCandidates(
  a: RawNewsCandidate,
  b: RawNewsCandidate,
  newestTs: number
): number {
  const aRecent = newestTs - a.publishedAt <= AUTHORITY_PREFERENCE_WINDOW_MS ? 1 : 0;
  const bRecent = newestTs - b.publishedAt <= AUTHORITY_PREFERENCE_WINDOW_MS ? 1 : 0;
  if (aRecent !== bRecent) return bRecent - aRecent;

  const authDiff = getNewsPublisherAuthority(b.publisher) - getNewsPublisherAuthority(a.publisher);
  if (authDiff !== 0) return authDiff;

  if (b.publishedAt !== a.publishedAt) return b.publishedAt - a.publishedAt;

  const aSum = a.summary && a.summary.trim() ? 1 : 0;
  const bSum = b.summary && b.summary.trim() ? 1 : 0;
  return bSum - aSum;
}

/**
 * Deduplicates news items by normalized URL and groups duplicate coverage of the same story
 * into a single primary card using cleaned-title token/CJK-bigram Jaccard similarity.
 */
export function dedupeAndGroupNews(rawItems: RawNewsCandidate[]): StockNewsItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];

  const valid = rawItems
    .filter((item) => item && typeof item.title === 'string' && item.title.trim() && item.link && item.link.trim())
    .map((item) => ({
      ...item,
      title: String(item.title).trim(),
      publisher: String(item.publisher || 'News').trim(),
      link: String(item.link).trim(),
      publishedAt:
        typeof item.publishedAt === 'number' && Number.isFinite(item.publishedAt)
          ? item.publishedAt
          : Date.now(),
    }));

  if (valid.length === 0) return [];

  // Step 1: exact normalized URL deduplication keeping richer/higher-authority copy
  const byUrl = new Map<string, RawNewsCandidate>();
  for (const item of valid) {
    const key = normalizeNewsUrl(item.link);
    const existing = byUrl.get(key);
    if (!existing) {
      byUrl.set(key, item);
    } else {
      const newest = Math.max(existing.publishedAt, item.publishedAt);
      const winner = comparePrimaryCandidates(existing, item, newest) <= 0 ? existing : item;
      const loser = winner === existing ? item : existing;
      byUrl.set(key, {
        ...winner,
        summary: winner.summary || loser.summary,
        relatedTickers:
          winner.relatedTickers || loser.relatedTickers
            ? Array.from(new Set([...(winner.relatedTickers || []), ...(loser.relatedTickers || [])]))
            : undefined,
        storyId: winner.storyId || loser.storyId,
        relatedCount: Math.max(winner.relatedCount ?? 1, loser.relatedCount ?? 1),
        relatedSources: Array.from(
          new Set([...(winner.relatedSources || []), ...(loser.relatedSources || [])])
        ),
        relatedItems: [...(winner.relatedItems || []), ...(loser.relatedItems || [])],
      });
    }
  }

  const deduped = Array.from(byUrl.values()).sort((a, b) => b.publishedAt - a.publishedAt);

  // Step 2: cluster by storyId / cleaned title / Jaccard similarity
  const clusters: RawNewsCandidate[][] = [];
  for (const item of deduped) {
    let matchedCluster: RawNewsCandidate[] | null = null;
    for (const cluster of clusters) {
      if (cluster.some((member) => areStoriesSimilar(member, item))) {
        matchedCluster = cluster;
        break;
      }
    }
    if (matchedCluster) {
      matchedCluster.push(item);
    } else {
      clusters.push([item]);
    }
  }

  // Step 3: pick primary item per cluster and collect collapsed related reports
  const results: StockNewsItem[] = clusters.map((cluster) => {
    const newestTs = cluster.reduce((max, item) => Math.max(max, item.publishedAt), 0);
    const ordered = [...cluster].sort((a, b) => comparePrimaryCandidates(a, b, newestTs));
    const primary = ordered[0];
    const primaryNormUrl = normalizeNewsUrl(primary.link);

    const relatedByUrl = new Map<string, StockNewsRelatedItem>();
    const addRelated = (rel: StockNewsRelatedItem) => {
      const norm = normalizeNewsUrl(rel.url);
      if (!norm || norm === primaryNormUrl || relatedByUrl.has(norm)) return;
      relatedByUrl.set(norm, rel);
    };

    const sourceSet = new Set<string>();
    if (primary.publisher) sourceSet.add(primary.publisher);
    for (const s of primary.relatedSources || []) {
      if (s && s.trim()) sourceSet.add(s.trim());
    }
    for (const rel of primary.relatedItems || []) {
      if (rel && rel.url) {
        addRelated({
          title: String(rel.title || '').trim(),
          source: String(rel.source || 'News').trim(),
          url: String(rel.url).trim(),
          publishedAt:
            typeof rel.publishedAt === 'number' && Number.isFinite(rel.publishedAt)
              ? rel.publishedAt
              : primary.publishedAt,
        });
        if (rel.source && rel.source.trim()) sourceSet.add(rel.source.trim());
      }
    }

    let maxUpstreamCount = primary.relatedCount ?? 1;
    for (const item of ordered.slice(1)) {
      maxUpstreamCount = Math.max(maxUpstreamCount, item.relatedCount ?? 1);
      addRelated({
        title: item.title,
        source: item.publisher,
        url: item.link,
        publishedAt: item.publishedAt,
      });
      if (item.publisher) sourceSet.add(item.publisher);
      for (const s of item.relatedSources || []) {
        if (s && s.trim()) sourceSet.add(s.trim());
      }
      for (const rel of item.relatedItems || []) {
        if (rel && rel.url) {
          addRelated({
            title: String(rel.title || '').trim(),
            source: String(rel.source || 'News').trim(),
            url: String(rel.url).trim(),
            publishedAt:
              typeof rel.publishedAt === 'number' && Number.isFinite(rel.publishedAt)
                ? rel.publishedAt
                : item.publishedAt,
          });
          if (rel.source && rel.source.trim()) sourceSet.add(rel.source.trim());
        }
      }
    }

    const relatedItems = Array.from(relatedByUrl.values()).sort(
      (a, b) => b.publishedAt - a.publishedAt
    );
    const relatedSources = Array.from(sourceSet);
    const relatedCount = Math.max(1 + relatedItems.length, maxUpstreamCount, relatedSources.length);

    const summary =
      primary.summary || ordered.find((m) => m.summary && m.summary.trim())?.summary;

    const card: StockNewsItem = {
      id: primary.id,
      title: primary.title,
      publisher: primary.publisher,
      link: primary.link,
      publishedAt: primary.publishedAt,
      ...(summary ? { summary } : {}),
    };

    if (relatedCount > 1) {
      card.relatedCount = relatedCount;
      card.relatedSources = relatedSources;
      card.relatedItems = relatedItems;
    }

    return card;
  });

  return results.sort((a, b) => b.publishedAt - a.publishedAt);
}
