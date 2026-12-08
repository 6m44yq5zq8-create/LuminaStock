import type {
  AiCopilotConfigInput,
  AiCopilotConfigSummary,
  AiDiagnosisResult,
  AiFormulaGenResult,
  AiPortfolioDiagnosisInput,
  AiProviderPreset,
  AiStockDiagnosisInput,
  AiTestResult,
  LanguageCode,
} from '../shared/types';
import { validateFormulaSyntax } from '../src/utils/customScript';
import { isLoopbackHostname, validateHttpUrl } from './customApiService';
import { logInfo, logWarn } from './logger';
import {
  encryptApiKeyString,
  getDefaultAiConfigSummary,
  maskSecretTail,
  readAiConfigDecrypted,
  readAiConfigRecord,
  readAiConfigSummary,
  writeAiConfigRecord,
  type StoredAiCopilotRecord,
} from './storage';

export const AI_PRESET_DEFAULTS: Record<
  AiProviderPreset,
  { baseUrl: string; model: string; requiresKey: boolean }
> = {
  ollama: {
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5:7b',
    requiresKey: false,
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    requiresKey: true,
  },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    requiresKey: true,
  },
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    requiresKey: true,
  },
  custom: {
    baseUrl: '',
    model: '',
    requiresKey: false,
  },
};

const LANG_LABEL: Record<LanguageCode, string> = {
  en: 'English',
  'zh-CN': 'Simplified Chinese (简体中文)',
  'zh-TW': 'Traditional Chinese (繁體中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  de: 'German (Deutsch)',
  fr: 'French (Français)',
  es: 'Spanish (Español)',
  pt: 'Portuguese (Português)',
  ru: 'Russian (Русский)',
};

async function platformFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    const electronMod = require('electron');
    if (electronMod?.net?.fetch) {
      return (await electronMod.net.fetch(url, init as any)) as unknown as Response;
    }
  } catch {
    // Node.js fallback for tests
  }
  return fetch(url, init);
}

export function normalizeAiBaseUrl(rawUrl: string): string {
  const parsed = validateHttpUrl(rawUrl);
  let pathname = parsed.pathname.replace(/\/+$/, '');
  pathname = pathname.replace(/\/chat\/completions$/i, '');
  pathname = pathname.replace(/\/models$/i, '');
  const clean = `${parsed.origin}${pathname}`;
  return clean.replace(/\/+$/, '');
}

export function redactAiSecret(err: unknown, secret?: string): string {
  let msg = err instanceof Error ? err.message : String(err || 'Request failed');
  const s = (secret || '').trim();
  if (s.length >= 6) {
    msg = msg.split(s).join('***');
  }
  msg = msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
  return msg;
}

interface ResolvedAiRuntime {
  enabled: boolean;
  preset: AiProviderPreset;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

function resolveRuntimeConfig(override?: AiCopilotConfigInput): ResolvedAiRuntime {
  const defaults = getDefaultAiConfigSummary();
  const saved = readAiConfigDecrypted();

  const preset = override?.preset ?? saved.summary.preset ?? defaults.preset;
  const presetDefault = AI_PRESET_DEFAULTS[preset];
  const rawBaseUrl = (override?.baseUrl ?? saved.summary.baseUrl ?? presetDefault.baseUrl).trim();
  const baseUrl = normalizeAiBaseUrl(rawBaseUrl);
  const model = (override?.model ?? saved.summary.model ?? presetDefault.model).trim();

  if (!model) {
    throw new Error('AI model name is required (e.g. qwen2.5:7b or gpt-4o-mini).');
  }

  let apiKey = saved.apiKey;
  if (override) {
    if (override.clearApiKey) {
      apiKey = '';
    } else if (override.apiKey !== undefined && override.apiKey.trim() !== '') {
      apiKey = override.apiKey.trim();
    }
  }

  const parsedUrl = new URL(baseUrl);
  if (!isLoopbackHostname(parsedUrl.hostname) && presetDefault.requiresKey && !apiKey) {
    throw new Error(`API Key is required for remote ${preset} endpoint.`);
  }

  const rawTemp = override?.temperature ?? saved.summary.temperature ?? 0.2;
  const temperature = Number.isFinite(rawTemp) ? Math.max(0, Math.min(1, rawTemp)) : 0.2;

  return {
    enabled: override ? Boolean(override.enabled) : Boolean(saved.summary.enabled),
    preset,
    baseUrl,
    model,
    apiKey,
    temperature,
  };
}

export function getAiConfig(): AiCopilotConfigSummary {
  return readAiConfigSummary();
}

export function saveAiConfig(input: AiCopilotConfigInput): AiCopilotConfigSummary {
  const existing = readAiConfigRecord();
  const defaults = getDefaultAiConfigSummary();
  const preset = input.preset || existing.preset || defaults.preset;
  const presetDefault = AI_PRESET_DEFAULTS[preset];

  const rawUrl = (input.baseUrl ?? existing.baseUrl ?? presetDefault.baseUrl).trim();
  const baseUrl = rawUrl ? normalizeAiBaseUrl(rawUrl) : presetDefault.baseUrl;
  const model = (input.model ?? existing.model ?? presetDefault.model).trim() || presetDefault.model;

  let encryptedApiKeyBase64 = existing.encryptedApiKeyBase64;
  let maskedApiKey = existing.maskedApiKey || '';
  let hasApiKey = Boolean(existing.hasApiKey && existing.encryptedApiKeyBase64);

  if (input.clearApiKey) {
    encryptedApiKeyBase64 = undefined;
    maskedApiKey = '';
    hasApiKey = false;
  } else if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
    const cleanKey = input.apiKey.trim();
    encryptedApiKeyBase64 = encryptApiKeyString(cleanKey);
    maskedApiKey = maskSecretTail(cleanKey);
    hasApiKey = true;
  }

  const temperature =
    typeof input.temperature === 'number' && Number.isFinite(input.temperature)
      ? Math.max(0, Math.min(1, input.temperature))
      : existing.temperature ?? 0.2;

  const nextRecord: StoredAiCopilotRecord = {
    enabled: Boolean(input.enabled),
    preset,
    baseUrl,
    model,
    hasApiKey,
    maskedApiKey,
    encryptedApiKeyBase64,
    temperature,
  };

  logInfo('aiService', `Saved AI Copilot config (${preset}, model=${model}, enabled=${nextRecord.enabled})`);
  return writeAiConfigRecord(nextRecord);
}

function buildAuthHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  return headers;
}

export async function testAiConfig(input: AiCopilotConfigInput): Promise<AiTestResult> {
  const startedAt = Date.now();
  let runtime: ResolvedAiRuntime;
  try {
    runtime = resolveRuntimeConfig(input);
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      model: input.model || '',
      message: redactAiSecret(err, input.apiKey),
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const modelsRes = await platformFetch(`${runtime.baseUrl}/models`, {
      method: 'GET',
      headers: buildAuthHeaders(runtime.apiKey),
      signal: controller.signal,
    });

    if (modelsRes.ok) {
      const json = (await modelsRes.json()) as any;
      const listRaw = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
        ? json.models
        : [];
      const availableModels = listRaw
        .map((m: any) => String(m?.id || m?.name || '').trim())
        .filter(Boolean);
      const modelFound =
        availableModels.length === 0
          ? undefined
          : availableModels.some(
              (m: string) => m === runtime.model || m.startsWith(`${runtime.model}:`)
            );
      const latencyMs = Date.now() - startedAt;
      return {
        ok: true,
        latencyMs,
        model: runtime.model,
        availableModels: availableModels.slice(0, 20),
        modelFound,
        message:
          modelFound === false
            ? `Connected (${latencyMs} ms), but model "${runtime.model}" was not listed in /models.`
            : `Connected (${latencyMs} ms)`,
      };
    }

    // Some OpenAI-compatible gateways do not expose GET /models -> fallback to tiny completion probe
    if (modelsRes.status === 404 || modelsRes.status === 405) {
      const pingRes = await platformFetch(`${runtime.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: buildAuthHeaders(runtime.apiKey),
        body: JSON.stringify({
          model: runtime.model,
          messages: [{ role: 'user', content: 'Reply OK' }],
          max_tokens: 8,
          temperature: 0,
        }),
        signal: controller.signal,
      });
      if (!pingRes.ok) {
        const errBody = await pingRes.text().catch(() => '');
        throw new Error(`HTTP ${pingRes.status}: ${errBody.slice(0, 180) || pingRes.statusText}`);
      }
      const latencyMs = Date.now() - startedAt;
      return {
        ok: true,
        latencyMs,
        model: runtime.model,
        modelFound: true,
        message: `Connected (${latencyMs} ms)`,
      };
    }

    const errText = await modelsRes.text().catch(() => '');
    throw new Error(`HTTP ${modelsRes.status}: ${errText.slice(0, 180) || modelsRes.statusText}`);
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      model: runtime.model,
      message: redactAiSecret(err, runtime.apiKey),
    };
  } finally {
    clearTimeout(timer);
  }
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

async function callOpenAiCompatibleChat(
  messages: ChatMessage[],
  opts?: { temperature?: number; maxTokens?: number }
): Promise<{ text: string; model: string }> {
  const runtime = resolveRuntimeConfig();
  if (!runtime.enabled) {
    throw new Error('AI Assistant is disabled. Enable and configure it in Settings first.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await platformFetch(`${runtime.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: buildAuthHeaders(runtime.apiKey),
      body: JSON.stringify({
        model: runtime.model,
        messages,
        temperature: opts?.temperature ?? runtime.temperature,
        max_tokens: opts?.maxTokens ?? 900,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new Error(
        redactAiSecret(
          `HTTP ${res.status} (${runtime.model}): ${bodyText.slice(0, 200) || res.statusText}`,
          runtime.apiKey
        )
      );
    }

    const data = (await res.json()) as any;
    const rawContent = data?.choices?.[0]?.message?.content;
    const text = stripReasoningTags(typeof rawContent === 'string' ? rawContent : '');
    if (!text) {
      throw new Error('AI model returned an empty response.');
    }
    return { text, model: String(data?.model || runtime.model) };
  } catch (err) {
    const msg = redactAiSecret(err, runtime.apiKey);
    logWarn('aiService', 'AI completion request failed', msg);
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonObject(rawText: string): Record<string, any> {
  const clean = stripReasoningTags(rawText);
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : clean;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error('AI response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, any>;
}

export async function generateFormulaFromPrompt(
  prompt: string,
  language: LanguageCode = 'en'
): Promise<AiFormulaGenResult> {
  const userRequest = prompt.trim();
  if (!userRequest) {
    throw new Error('Please describe the trading strategy or indicator first.');
  }

  const langName = LANG_LABEL[language] || 'English';
  const systemPrompt = `You are a quantitative trading formula compiler for LuminaStock Script Lab.
Convert the user's natural-language strategy description into strict JSON using ONLY LuminaStock AST syntax.

ALLOWED VARIABLES:
- CLOSE (or C), OPEN (or O), HIGH (or H), LOW (or L), VOLUME (or V)

ALLOWED FUNCTIONS:
- SMA(series, period)
- EMA(series, period)
- RSI(period) or RSI(series, period)
- ATR(period)
- STD(series, period)
- MAX(series, period) or HHV(series, period)
- MIN(series, period) or LLV(series, period)
- REF(series, shift)  [previous bar = 1]
- ABS(expr)
- CROSS(seriesA, seriesB)  [1 when seriesA crosses above seriesB]

ALLOWED OPERATORS:
+  -  *  /  >  <  >=  <=  ==  !=  &&  ||  !
Boolean signals evaluate > 0 as true and <= 0 as false.
NO assignments, NO semicolons, NO loops, NO custom variable names.

Respond with STRICT JSON ONLY (no extra prose):
{
  "overlayFormula": "price-scale indicator like SMA(C, 20) or EMA(C, 21), or empty string if not needed",
  "entryFormula": "boolean buy condition formula",
  "exitFormula": "boolean sell/exit condition formula",
  "explanation": "1-2 concise sentences in ${langName} explaining entry and exit logic"
}`;

  const { text, model } = await callOpenAiCompatibleChat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userRequest },
    ],
    { temperature: 0.1, maxTokens: 500 }
  );

  const parsed = extractJsonObject(text);
  const entryFormula = String(parsed.entryFormula || '').trim();
  let exitFormula = String(parsed.exitFormula || '').trim();
  let overlayFormula = String(parsed.overlayFormula || '').trim();
  const explanation = String(parsed.explanation || '').trim() || userRequest;

  const entryCheck = validateFormulaSyntax(entryFormula);
  if (!entryCheck.ok) {
    throw new Error(`AI generated invalid entry formula "${entryFormula}": ${entryCheck.error}`);
  }

  if (!exitFormula) {
    exitFormula = 'RSI(14) > 70 || CLOSE < EMA(CLOSE, 20)';
  }
  const exitCheck = validateFormulaSyntax(exitFormula);
  if (!exitCheck.ok) {
    throw new Error(`AI generated invalid exit formula "${exitFormula}": ${exitCheck.error}`);
  }

  if (overlayFormula) {
    const overlayCheck = validateFormulaSyntax(overlayFormula);
    if (!overlayCheck.ok) {
      overlayFormula = '';
    }
  }

  return {
    overlayFormula,
    entryFormula,
    exitFormula,
    explanation,
    model,
  };
}

export function sanitizeStockDiagnosisPayload(
  snapshot: AiStockDiagnosisInput
): AiStockDiagnosisInput {
  return {
    symbol: String(snapshot.symbol || '').slice(0, 24),
    name: String(snapshot.name || '').slice(0, 64),
    market: snapshot.market,
    currency: String(snapshot.currency || 'USD').slice(0, 8),
    timeframe: snapshot.timeframe,
    price: Number.isFinite(snapshot.price) ? Number(snapshot.price.toFixed(6)) : 0,
    changePercent: Number.isFinite(snapshot.changePercent)
      ? Number(snapshot.changePercent.toFixed(2))
      : 0,
    overallScore: Number.isFinite(snapshot.overallScore) ? Math.round(snapshot.overallScore) : 50,
    overallBias: String(snapshot.overallBias || 'neutral').slice(0, 24),
    indicators: (Array.isArray(snapshot.indicators) ? snapshot.indicators : [])
      .slice(0, 12)
      .map((ind) => ({
        name: String(ind.name || '').slice(0, 40),
        value: String(ind.value || '').slice(0, 32),
        bias: String(ind.bias || 'neutral').slice(0, 16),
      })),
    volatilityPct:
      typeof snapshot.volatilityPct === 'number' && Number.isFinite(snapshot.volatilityPct)
        ? Number(snapshot.volatilityPct.toFixed(2))
        : null,
    maxDrawdownPct:
      typeof snapshot.maxDrawdownPct === 'number' && Number.isFinite(snapshot.maxDrawdownPct)
        ? Number(snapshot.maxDrawdownPct.toFixed(2))
        : null,
    sharpeEstimate:
      typeof snapshot.sharpeEstimate === 'number' && Number.isFinite(snapshot.sharpeEstimate)
        ? Number(snapshot.sharpeEstimate.toFixed(2))
        : null,
    betaEstimate:
      typeof snapshot.betaEstimate === 'number' && Number.isFinite(snapshot.betaEstimate)
        ? Number(snapshot.betaEstimate.toFixed(2))
        : null,
    atrPercent:
      typeof snapshot.atrPercent === 'number' && Number.isFinite(snapshot.atrPercent)
        ? Number(snapshot.atrPercent.toFixed(2))
        : null,
    peRatio:
      typeof snapshot.peRatio === 'number' && Number.isFinite(snapshot.peRatio)
        ? Number(snapshot.peRatio.toFixed(2))
        : undefined,
    pbRatio:
      typeof snapshot.pbRatio === 'number' && Number.isFinite(snapshot.pbRatio)
        ? Number(snapshot.pbRatio.toFixed(2))
        : undefined,
    marketCap:
      typeof snapshot.marketCap === 'number' && Number.isFinite(snapshot.marketCap)
        ? Math.round(snapshot.marketCap)
        : undefined,
    fiftyTwoWeekHigh:
      typeof snapshot.fiftyTwoWeekHigh === 'number' && Number.isFinite(snapshot.fiftyTwoWeekHigh)
        ? Number(snapshot.fiftyTwoWeekHigh.toFixed(4))
        : undefined,
    fiftyTwoWeekLow:
      typeof snapshot.fiftyTwoWeekLow === 'number' && Number.isFinite(snapshot.fiftyTwoWeekLow)
        ? Number(snapshot.fiftyTwoWeekLow.toFixed(4))
        : undefined,
  };
}

export async function diagnoseStockTechnicals(
  snapshot: AiStockDiagnosisInput,
  language: LanguageCode = 'en'
): Promise<AiDiagnosisResult> {
  const safePayload = sanitizeStockDiagnosisPayload(snapshot);
  const langName = LANG_LABEL[language] || 'English';

  const systemPrompt = `You are a concise, objective market research assistant inside LuminaStock.
Respond strictly in ${langName}.
Analyze ONLY the sanitized quantitative snapshot JSON provided below (never invent unprovided financials or news).
Structure the readout in 3–4 short bullet points:
1. Trend & Momentum (8-indicator consensus summary)
2. Volatility & Risk Context (drawdown, ATR%, Sharpe/Beta, 52W range position)
3. Key Watchouts & Valuation Note
End with a one-line objective note that this is informational technical commentary, not financial advice. Keep total response concise (under 240 words).`;

  const { text, model } = await callOpenAiCompatibleChat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: JSON.stringify(safePayload, null, 2) },
    ],
    { temperature: 0.25, maxTokens: 700 }
  );

  return {
    content: text,
    model,
    generatedAt: Date.now(),
  };
}

export function sanitizePortfolioDiagnosisPayload(
  snapshot: AiPortfolioDiagnosisInput
): AiPortfolioDiagnosisInput {
  return {
    baseCurrency: snapshot.baseCurrency,
    holdingsCount: Math.max(0, Math.round(snapshot.holdingsCount || 0)),
    totalPnlPct: Number.isFinite(snapshot.totalPnlPct) ? Number(snapshot.totalPnlPct.toFixed(2)) : 0,
    portfolioReturnPct:
      typeof snapshot.portfolioReturnPct === 'number' && Number.isFinite(snapshot.portfolioReturnPct)
        ? Number(snapshot.portfolioReturnPct.toFixed(2))
        : null,
    benchmarkLabel: String(snapshot.benchmarkLabel || 'S&P 500').slice(0, 32),
    benchmarkReturnPct:
      typeof snapshot.benchmarkReturnPct === 'number' && Number.isFinite(snapshot.benchmarkReturnPct)
        ? Number(snapshot.benchmarkReturnPct.toFixed(2))
        : null,
    alphaPct:
      typeof snapshot.alphaPct === 'number' && Number.isFinite(snapshot.alphaPct)
        ? Number(snapshot.alphaPct.toFixed(2))
        : null,
    annualizedVolPct:
      typeof snapshot.annualizedVolPct === 'number' && Number.isFinite(snapshot.annualizedVolPct)
        ? Number(snapshot.annualizedVolPct.toFixed(2))
        : null,
    maxDrawdownPct: Number.isFinite(snapshot.maxDrawdownPct)
      ? Number(snapshot.maxDrawdownPct.toFixed(2))
      : 0,
    hhiIndex: Number.isFinite(snapshot.hhiIndex) ? Math.round(snapshot.hhiIndex) : 0,
    concentrationRating: String(snapshot.concentrationRating || 'moderate').slice(0, 24),
    top3WeightPct: Number.isFinite(snapshot.top3WeightPct)
      ? Number(snapshot.top3WeightPct.toFixed(1))
      : 0,
    holdings: (Array.isArray(snapshot.holdings) ? snapshot.holdings : [])
      .slice(0, 25)
      .map((h) => ({
        symbol: String(h.symbol || '').slice(0, 24),
        market: h.market,
        currency: String(h.currency || 'USD').slice(0, 8),
        weightPct: Number.isFinite(h.weightPct) ? Number(h.weightPct.toFixed(2)) : 0,
        pnlPct: Number.isFinite(h.pnlPct) ? Number(h.pnlPct.toFixed(2)) : 0,
      })),
    marketWeights: (Array.isArray(snapshot.marketWeights) ? snapshot.marketWeights : [])
      .slice(0, 12)
      .map((m) => ({
        market: String(m.market || '').slice(0, 16),
        weightPct: Number.isFinite(m.weightPct) ? Number(m.weightPct.toFixed(2)) : 0,
      })),
    currencyWeights: (Array.isArray(snapshot.currencyWeights) ? snapshot.currencyWeights : [])
      .slice(0, 12)
      .map((c) => ({
        currency: String(c.currency || '').slice(0, 12),
        weightPct: Number.isFinite(c.weightPct) ? Number(c.weightPct.toFixed(2)) : 0,
      })),
    topCorrelations: (Array.isArray(snapshot.topCorrelations) ? snapshot.topCorrelations : [])
      .slice(0, 8)
      .map((p) => ({
        pair: String(p.pair || '').slice(0, 40),
        corr: Number.isFinite(p.corr) ? Number(p.corr.toFixed(2)) : 0,
      })),
  };
}

export async function diagnosePortfolioRisk(
  snapshot: AiPortfolioDiagnosisInput,
  language: LanguageCode = 'en'
): Promise<AiDiagnosisResult> {
  const safePayload = sanitizePortfolioDiagnosisPayload(snapshot);
  const langName = LANG_LABEL[language] || 'English';

  const systemPrompt = `You are a portfolio risk & asset-allocation analyst inside LuminaStock.
Respond strictly in ${langName}.
Analyze the anonymized percentage-only portfolio X-Ray summary below (note: no raw cash balances or account IDs are included).
Structure your diagnosis into 3–4 focused points:
1. Benchmark & Risk-Adjusted Performance (Alpha, Volatility, Max Drawdown)
2. Concentration & Diversification (HHI index, Top-3 weight, Market & Currency exposure)
3. Correlation Overlap & Actionable Rebalance Suggestions
End with a brief one-line reminder that this is analytical commentary, not personalized investment advice. Keep response concise (under 260 words).`;

  const { text, model } = await callOpenAiCompatibleChat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: JSON.stringify(safePayload, null, 2) },
    ],
    { temperature: 0.25, maxTokens: 750 }
  );

  return {
    content: text,
    model,
    generatedAt: Date.now(),
  };
}
