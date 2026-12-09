import { roundAdaptivePrice } from '../../shared/cryptoUtils';
import type { CandlePoint } from '../../shared/types';
import { computeRSI } from './indicators';

type TokenType = 'num' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

type AstNode =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'unary'; op: '-' | '!'; arg: AstNode }
  | { kind: 'binary'; op: string; left: AstNode; right: AstNode }
  | { kind: 'call'; name: string; args: AstNode[] };

export interface CustomFormulaOverlay {
  label: string;
  formula: string;
  points: Array<{ time: number; value: number }>;
}

export interface BacktestTrade {
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  returnPct: number;
  holdingBars: number;
  holdingDays: number;
  isOpen?: boolean;
}

export interface BacktestResult {
  ok: true;
  totalReturnPct: number;
  buyHoldReturnPct: number;
  excessAlphaPct: number;
  maxDrawdownPct: number;
  winRatePct: number;
  tradeCount: number;
  profitFactor: number | null;
  avgHoldingBars: number;
  avgHoldingDays: number;
  equityCurve: Array<{ time: number; value: number }>;
  buyHoldCurve: Array<{ time: number; value: number }>;
  trades: BacktestTrade[];
}

export interface BacktestErrorResult {
  ok: false;
  error: string;
}

export interface StrategyPreset {
  id: 'ma_cross' | 'rsi_reversion' | 'breakout';
  formulaPreview: string;
  entryFormula: string;
  exitFormula: string;
}

export const STRATEGY_PRESETS: StrategyPreset[] = [
  {
    id: 'ma_cross',
    formulaPreview: 'SMA(C, 20)',
    entryFormula: 'CROSS(SMA(C, 5), SMA(C, 20))',
    exitFormula: 'CROSS(SMA(C, 20), SMA(C, 5))',
  },
  {
    id: 'rsi_reversion',
    formulaPreview: 'EMA(C, 12)',
    entryFormula: 'RSI(14) < 32',
    exitFormula: 'RSI(14) > 70',
  },
  {
    id: 'breakout',
    formulaPreview: 'MAX(H, 20)',
    entryFormula: 'C > REF(MAX(H, 20), 1)',
    exitFormula: 'C < SMA(C, 10)',
  },
];

const TWO_CHAR_OPS = new Set(['>=', '<=', '==', '!=', '&&', '||']);
const ONE_CHAR_OPS = new Set(['+', '-', '*', '/', '>', '<', '!']);

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch, pos: i++ });
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch, pos: i++ });
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ch, pos: i++ });
      continue;
    }
    const two = input.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'op', value: two, pos: i });
      i += 2;
      continue;
    }
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ type: 'op', value: ch, pos: i++ });
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dots = ch === '.' ? 1 : 0;
      i++;
      while (i < input.length && (/[0-9]/.test(input[i]) || (input[i] === '.' && dots === 0))) {
        if (input[i] === '.') dots++;
        i++;
      }
      const rawNum = input.slice(start, i);
      const parsed = Number(rawNum);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Invalid number "${rawNum}" at position ${start}`);
      }
      tokens.push({ type: 'num', value: rawNum, pos: start });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      i++;
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) i++;
      tokens.push({ type: 'ident', value: input.slice(start, i).toUpperCase(), pos: start });
      continue;
    }
    throw new Error(`Unexpected token "${ch}" at position ${i}`);
  }

  return tokens;
}

class FormulaParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new Error('Formula cannot be empty.');
    }
    const node = this.parseOr();
    if (this.pos < this.tokens.length) {
      const left = this.tokens[this.pos];
      throw new Error(`Unexpected token "${left.value}" at position ${left.pos}`);
    }
    return node;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private parseOr(): AstNode {
    let left = this.parseAnd();
    while (this.peek()?.type === 'op' && this.peek()?.value === '||') {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): AstNode {
    let left = this.parseEquality();
    while (this.peek()?.type === 'op' && this.peek()?.value === '&&') {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseEquality() };
    }
    return left;
  }

  private parseEquality(): AstNode {
    let left = this.parseComparison();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '==' || this.peek()?.value === '!=')
    ) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseComparison() };
    }
    return left;
  }

  private parseComparison(): AstNode {
    let left = this.parseAdditive();
    while (
      this.peek()?.type === 'op' &&
      ['>', '<', '>=', '<='].includes(this.peek()!.value)
    ) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseAdditive() };
    }
    return left;
  }

  private parseAdditive(): AstNode {
    let left = this.parseMultiplicative();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '+' || this.peek()?.value === '-')
    ) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseMultiplicative() };
    }
    return left;
  }

  private parseMultiplicative(): AstNode {
    let left = this.parseUnary();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '*' || this.peek()?.value === '/')
    ) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): AstNode {
    const t = this.peek();
    if (t?.type === 'op' && (t.value === '-' || t.value === '!')) {
      this.consume();
      return { kind: 'unary', op: t.value, arg: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): AstNode {
    const t = this.peek();
    if (!t) {
      throw new Error('Unexpected end of formula.');
    }
    if (t.type === 'num') {
      this.consume();
      return { kind: 'num', value: Number(t.value) };
    }
    if (t.type === 'lparen') {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.type !== 'rparen') {
        throw new Error('Missing closing parenthesis ")".');
      }
      this.consume();
      return inner;
    }
    if (t.type === 'ident') {
      const id = this.consume();
      if (this.peek()?.type === 'lparen') {
        this.consume();
        const args: AstNode[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseOr());
          while (this.peek()?.type === 'comma') {
            this.consume();
            args.push(this.parseOr());
          }
        }
        if (this.peek()?.type !== 'rparen') {
          throw new Error(`Missing closing ")" for ${id.value}(...)`);
        }
        this.consume();
        return { kind: 'call', name: id.value, args };
      }
      return { kind: 'ident', name: id.value };
    }
    throw new Error(`Unexpected token "${t.value}" at position ${t.pos}`);
  }
}

function toPeriodArg(ast: AstNode, fnName: string): number {
  if (ast.kind !== 'num' || !Number.isFinite(ast.value)) {
    throw new Error(`${fnName} expects a constant integer window period.`);
  }
  const n = Math.round(ast.value);
  if (n < 1 || n > 500) {
    throw new Error(`${fnName} window period must be between 1 and 500.`);
  }
  return n;
}

function evalNode(node: AstNode, candles: CandlePoint[]): number[] {
  const len = candles.length;

  if (node.kind === 'num') {
    return new Array(len).fill(node.value);
  }

  if (node.kind === 'ident') {
    switch (node.name) {
      case 'C':
      case 'CLOSE':
        return candles.map((c) => c.close);
      case 'O':
      case 'OPEN':
        return candles.map((c) => c.open);
      case 'H':
      case 'HIGH':
        return candles.map((c) => c.high);
      case 'L':
      case 'LOW':
        return candles.map((c) => c.low);
      case 'V':
      case 'VOL':
      case 'VOLUME':
        return candles.map((c) => c.volume);
      default:
        throw new Error(`Unknown variable "${node.name}". Use C, O, H, L, or V.`);
    }
  }

  if (node.kind === 'unary') {
    const arr = evalNode(node.arg, candles);
    return arr.map((v) => {
      if (!Number.isFinite(v)) return Number.NaN;
      return node.op === '-' ? -v : v > 0 ? 0 : 1;
    });
  }

  if (node.kind === 'binary') {
    const left = evalNode(node.left, candles);
    const right = evalNode(node.right, candles);
    const out = new Array<number>(len);
    for (let i = 0; i < len; i++) {
      const a = left[i];
      const b = right[i];
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        out[i] = Number.NaN;
        continue;
      }
      switch (node.op) {
        case '+':
          out[i] = a + b;
          break;
        case '-':
          out[i] = a - b;
          break;
        case '*':
          out[i] = a * b;
          break;
        case '/':
          out[i] = b === 0 ? Number.NaN : a / b;
          break;
        case '>':
          out[i] = a > b ? 1 : 0;
          break;
        case '<':
          out[i] = a < b ? 1 : 0;
          break;
        case '>=':
          out[i] = a >= b ? 1 : 0;
          break;
        case '<=':
          out[i] = a <= b ? 1 : 0;
          break;
        case '==':
          out[i] = Math.abs(a - b) < 1e-9 ? 1 : 0;
          break;
        case '!=':
          out[i] = Math.abs(a - b) >= 1e-9 ? 1 : 0;
          break;
        case '&&':
          out[i] = a > 0 && b > 0 ? 1 : 0;
          break;
        case '||':
          out[i] = a > 0 || b > 0 ? 1 : 0;
          break;
        default:
          out[i] = Number.NaN;
      }
    }
    return out;
  }

  // Function calls (no external eval/Function — pure deterministic array ops)
  const { name, args } = node;
  if (name === 'ABS') {
    if (args.length !== 1) throw new Error('ABS(x) takes 1 argument.');
    return evalNode(args[0], candles).map((v) => (Number.isFinite(v) ? Math.abs(v) : Number.NaN));
  }

  if (name === 'RSI') {
    if (args.length !== 1) throw new Error('RSI(period) takes 1 argument.');
    const period = toPeriodArg(args[0], 'RSI');
    const rsiPoints = computeRSI(candles, period);
    const byTime = new Map<number, number>();
    for (const p of rsiPoints) byTime.set(p.time, p.value);
    return candles.map((c) => byTime.get(c.time) ?? Number.NaN);
  }

  if (name === 'CROSS') {
    if (args.length !== 2) throw new Error('CROSS(a, b) takes 2 arguments.');
    const a = evalNode(args[0], candles);
    const b = evalNode(args[1], candles);
    const out = new Array<number>(len).fill(Number.NaN);
    for (let i = 1; i < len; i++) {
      if (
        Number.isFinite(a[i - 1]) &&
        Number.isFinite(b[i - 1]) &&
        Number.isFinite(a[i]) &&
        Number.isFinite(b[i])
      ) {
        out[i] = a[i - 1] <= b[i - 1] && a[i] > b[i] ? 1 : 0;
      }
    }
    return out;
  }

  if (name === 'REF') {
    if (args.length !== 2) throw new Error('REF(series, offset) takes 2 arguments.');
    const src = evalNode(args[0], candles);
    const offset = toPeriodArg(args[1], 'REF');
    const out = new Array<number>(len).fill(Number.NaN);
    for (let i = offset; i < len; i++) {
      out[i] = src[i - offset];
    }
    return out;
  }

  if (name === 'SMA' || name === 'MA') {
    if (args.length !== 2) throw new Error(`${name}(series, period) takes 2 arguments.`);
    const src = evalNode(args[0], candles);
    const n = toPeriodArg(args[1], name);
    const out = new Array<number>(len).fill(Number.NaN);
    let sum = 0;
    let valid = 0;
    for (let i = 0; i < len; i++) {
      const cur = src[i];
      if (Number.isFinite(cur)) {
        sum += cur;
        valid++;
      }
      if (i >= n) {
        const drop = src[i - n];
        if (Number.isFinite(drop)) {
          sum -= drop;
          valid--;
        }
      }
      if (i >= n - 1 && valid === n) {
        out[i] = sum / n;
      }
    }
    return out;
  }

  if (name === 'EMA') {
    if (args.length !== 2) throw new Error('EMA(series, period) takes 2 arguments.');
    const src = evalNode(args[0], candles);
    const n = toPeriodArg(args[1], 'EMA');
    const out = new Array<number>(len).fill(Number.NaN);
    const k = 2 / (n + 1);
    let ema = Number.NaN;
    for (let i = 0; i < len; i++) {
      const cur = src[i];
      if (!Number.isFinite(cur)) continue;
      ema = Number.isFinite(ema) ? cur * k + ema * (1 - k) : cur;
      if (i >= n - 1) out[i] = ema;
    }
    return out;
  }

  if (name === 'STD') {
    if (args.length !== 2) throw new Error('STD(series, period) takes 2 arguments.');
    const src = evalNode(args[0], candles);
    const n = toPeriodArg(args[1], 'STD');
    const out = new Array<number>(len).fill(Number.NaN);
    for (let i = n - 1; i < len; i++) {
      let sum = 0;
      let ok = true;
      for (let j = i - n + 1; j <= i; j++) {
        if (!Number.isFinite(src[j])) {
          ok = false;
          break;
        }
        sum += src[j];
      }
      if (!ok) continue;
      const mean = sum / n;
      let sq = 0;
      for (let j = i - n + 1; j <= i; j++) {
        const d = src[j] - mean;
        sq += d * d;
      }
      out[i] = Math.sqrt(sq / n);
    }
    return out;
  }

  if (name === 'MAX' || name === 'HHV' || name === 'MIN' || name === 'LLV') {
    if (args.length !== 2) throw new Error(`${name}(series, period) takes 2 arguments.`);
    const src = evalNode(args[0], candles);
    const n = toPeriodArg(args[1], name);
    const isMax = name === 'MAX' || name === 'HHV';
    const out = new Array<number>(len).fill(Number.NaN);
    for (let i = n - 1; i < len; i++) {
      let best = isMax ? -Infinity : Infinity;
      let ok = true;
      for (let j = i - n + 1; j <= i; j++) {
        if (!Number.isFinite(src[j])) {
          ok = false;
          break;
        }
        best = isMax ? Math.max(best, src[j]) : Math.min(best, src[j]);
      }
      if (ok && Number.isFinite(best)) out[i] = best;
    }
    return out;
  }

  if (name === 'ATR') {
    if (args.length !== 1) throw new Error('ATR(period) takes 1 argument.');
    const n = toPeriodArg(args[0], 'ATR');
    const out = new Array<number>(len).fill(Number.NaN);
    if (len < n) return out;

    const tr = new Array<number>(len);
    for (let i = 0; i < len; i++) {
      const c = candles[i];
      if (i === 0) {
        tr[i] = Math.max(0, c.high - c.low);
      } else {
        const prevClose = candles[i - 1].close;
        tr[i] = Math.max(
          c.high - c.low,
          Math.abs(c.high - prevClose),
          Math.abs(c.low - prevClose)
        );
      }
    }

    let seedSum = 0;
    for (let i = 0; i < n; i++) seedSum += tr[i];
    let atr = seedSum / n;
    out[n - 1] = atr;
    for (let i = n; i < len; i++) {
      atr = (atr * (n - 1) + tr[i]) / n;
      out[i] = atr;
    }
    return out;
  }

  throw new Error(
    `Unknown function "${name}". Supported: SMA, EMA, RSI, ATR, STD, MAX, MIN, REF, ABS, CROSS.`
  );
}

export function evaluateFormulaRaw(formula: string, candles: CandlePoint[]): number[] {
  const ast = new FormulaParser(tokenize(formula)).parse();
  return evalNode(ast, candles);
}

export function evaluateFormulaSeries(
  formula: string,
  candles: CandlePoint[]
): { ok: true; points: Array<{ time: number; value: number }> } | { ok: false; error: string } {
  try {
    const raw = evaluateFormulaRaw(formula, candles);
    const points: Array<{ time: number; value: number }> = [];
    for (let i = 0; i < candles.length; i++) {
      if (Number.isFinite(raw[i])) {
        points.push({ time: candles[i].time, value: roundAdaptivePrice(raw[i], 4) });
      }
    }
    if (points.length === 0) {
      return { ok: false, error: 'Insufficient bars for indicator warmup window.' };
    }
    return { ok: true, points };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Invalid formula syntax.' };
  }
}

/**
 * Runs a zero-lookahead long-only declarative strategy backtest across the supplied OHLCV bars.
 * Signals are evaluated sequentially on each bar close i >= warmup without inspecting future bars.
 */
export function runStrategyBacktest(params: {
  candles: CandlePoint[];
  entryFormula: string;
  exitFormula: string;
  commissionBps?: number;
}): BacktestResult | BacktestErrorResult {
  const { candles, entryFormula, exitFormula, commissionBps = 5 } = params;
  if (candles.length < 10) {
    return { ok: false, error: 'At least 10 bars are required for backtesting.' };
  }

  let entrySig: number[];
  let exitSig: number[];
  try {
    entrySig = evaluateFormulaRaw(entryFormula, candles);
    exitSig = evaluateFormulaRaw(exitFormula, candles);
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Invalid strategy formula.' };
  }

  const feeFactor = Math.max(0, 1 - commissionBps / 10000);
  let equity = 1.0;
  let inPos = false;
  let entryPrice = 0;
  let entryTime = 0;
  let entryBarIdx = 0;
  let entryEquity = 1.0;
  let startIdx = -1;
  let firstBaseClose = 0;

  const equityCurve: Array<{ time: number; value: number }> = [];
  const buyHoldCurve: Array<{ time: number; value: number }> = [];
  const trades: BacktestTrade[] = [];
  let peak = 1.0;
  let maxDd = 0;

  for (let i = 0; i < candles.length; i++) {
    const e = entrySig[i];
    const x = exitSig[i];
    if (!Number.isFinite(e) || !Number.isFinite(x)) {
      continue;
    }
    if (startIdx < 0) {
      startIdx = i;
      firstBaseClose = candles[i].close;
    }

    const px = candles[i].close;
    const isBuy = e > 0;
    const isSell = x > 0;

    if (!inPos && isBuy && !isSell && px > 0) {
      inPos = true;
      entryPrice = px;
      entryTime = candles[i].time;
      entryBarIdx = i;
      entryEquity = equity * feeFactor;
      equity = entryEquity;
    } else if (inPos && isSell && px > 0) {
      const closedEquity = entryEquity * (px / entryPrice) * feeFactor;
      const tradeRetPct = ((closedEquity - entryEquity / feeFactor) / (entryEquity / feeFactor)) * 100;
      const holdingBars = Math.max(1, i - entryBarIdx);
      const holdingDays =
        candles[i].time > entryTime
          ? Math.max(0.1, Number(((candles[i].time - entryTime) / 86400).toFixed(2)))
          : holdingBars;
      trades.push({
        entryTime,
        exitTime: candles[i].time,
        entryPrice,
        exitPrice: px,
        returnPct: Number(tradeRetPct.toFixed(2)),
        holdingBars,
        holdingDays,
        isOpen: false,
      });
      equity = closedEquity;
      inPos = false;
    }

    const markEquity = inPos && entryPrice > 0 ? entryEquity * (px / entryPrice) : equity;
    if (markEquity > peak) peak = markEquity;
    if (peak > 0) {
      const dd = ((peak - markEquity) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
    equityCurve.push({
      time: candles[i].time,
      value: Number(((markEquity - 1) * 100).toFixed(2)),
    });
    const bhPct =
      firstBaseClose > 0 && px > 0 ? ((px - firstBaseClose) / firstBaseClose) * 100 : 0;
    buyHoldCurve.push({
      time: candles[i].time,
      value: Number(bhPct.toFixed(2)),
    });
  }

  if (startIdx < 0 || candles.length - startIdx < 2) {
    return { ok: false, error: 'Strategy warmup window exceeds available bars.' };
  }

  const lastIdx = candles.length - 1;
  const lastBar = candles[lastIdx];
  if (inPos && entryPrice > 0) {
    const mtmEquity = entryEquity * (lastBar.close / entryPrice);
    const openRetPct = ((mtmEquity - entryEquity / feeFactor) / (entryEquity / feeFactor)) * 100;
    const holdingBars = Math.max(1, lastIdx - entryBarIdx);
    const holdingDays =
      lastBar.time > entryTime
        ? Math.max(0.1, Number(((lastBar.time - entryTime) / 86400).toFixed(2)))
        : holdingBars;
    trades.push({
      entryTime,
      exitTime: lastBar.time,
      entryPrice,
      exitPrice: lastBar.close,
      returnPct: Number(openRetPct.toFixed(2)),
      holdingBars,
      holdingDays,
      isOpen: true,
    });
    equity = mtmEquity;
  }

  const totalReturnPct = Number(((equity - 1) * 100).toFixed(2));
  const basePrice = candles[startIdx].close;
  const buyHoldReturnPct =
    basePrice > 0 ? Number((((lastBar.close - basePrice) / basePrice) * 100).toFixed(2)) : 0;
  const excessAlphaPct = Number((totalReturnPct - buyHoldReturnPct).toFixed(2));

  const wins = trades.filter((t) => t.returnPct > 0);
  const losses = trades.filter((t) => t.returnPct < 0);
  const winRatePct = trades.length > 0 ? Number(((wins.length / trades.length) * 100).toFixed(1)) : 0;
  const grossWin = wins.reduce((s, t) => s + t.returnPct, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.returnPct, 0));
  const profitFactor =
    grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 99.9 : null;
  const avgHoldingBars =
    trades.length > 0
      ? Number((trades.reduce((s, t) => s + t.holdingBars, 0) / trades.length).toFixed(1))
      : 0;
  const avgHoldingDays =
    trades.length > 0
      ? Number((trades.reduce((s, t) => s + t.holdingDays, 0) / trades.length).toFixed(1))
      : 0;

  return {
    ok: true,
    totalReturnPct,
    buyHoldReturnPct,
    excessAlphaPct,
    maxDrawdownPct: Number(maxDd.toFixed(2)),
    winRatePct,
    tradeCount: trades.length,
    profitFactor,
    avgHoldingBars,
    avgHoldingDays,
    equityCurve,
    buyHoldCurve,
    trades,
  };
}

let cachedValidationCandles: CandlePoint[] | null = null;

function getSyntheticValidationCandles(): CandlePoint[] {
  if (cachedValidationCandles) return cachedValidationCandles;
  const baseTime = 1700000000;
  const rows: CandlePoint[] = [];
  for (let i = 0; i < 64; i++) {
    const close = 100 + Math.sin(i / 4) * 8 + i * 0.25;
    rows.push({
      time: baseTime + i * 86400,
      open: close - 0.5,
      high: close + 1.2,
      low: close - 1.2,
      close,
      volume: 100000 + i * 1000,
    });
  }
  cachedValidationCandles = rows;
  return rows;
}

export function validateFormulaSyntax(formula: string): { ok: boolean; error?: string } {
  const clean = formula.trim();
  if (!clean) {
    return { ok: false, error: 'Formula cannot be empty.' };
  }
  try {
    evaluateFormulaRaw(clean, getSyntheticValidationCandles());
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Invalid formula syntax.' };
  }
}

export interface StockSignalScanResult {
  signal: 'buy' | 'sell' | 'none';
  barsAgo: number;
  signalTime: number | null;
  lastClose: number;
  lastTime: number;
  barCount: number;
  lastChangePct: number;
}

export function scanStockSignals(
  candles: CandlePoint[],
  entryFormula: string,
  exitFormula: string,
  lookbackBars = 2
): StockSignalScanResult {
  if (!Array.isArray(candles) || candles.length < 10) {
    throw new Error('At least 10 bars are required for strategy scan.');
  }

  const entrySig = evaluateFormulaRaw(entryFormula, candles);
  const exitSig = evaluateFormulaRaw(exitFormula, candles);

  const len = candles.length;
  const lastBar = candles[len - 1];
  const prevBar = len >= 2 ? candles[len - 2] : undefined;
  const lastChangePct =
    prevBar && prevBar.close > 0
      ? Number((((lastBar.close - prevBar.close) / prevBar.close) * 100).toFixed(2))
      : 0;

  const minIdx = Math.max(0, len - Math.max(1, lookbackBars));
  for (let i = len - 1; i >= minIdx; i--) {
    const e = entrySig[i];
    const x = exitSig[i];
    const isBuy = Number.isFinite(e) && e > 0;
    const isSell = Number.isFinite(x) && x > 0;
    if (isBuy && !isSell) {
      return {
        signal: 'buy',
        barsAgo: len - 1 - i,
        signalTime: candles[i].time,
        lastClose: lastBar.close,
        lastTime: lastBar.time,
        barCount: len,
        lastChangePct,
      };
    }
    if (isSell && !isBuy) {
      return {
        signal: 'sell',
        barsAgo: len - 1 - i,
        signalTime: candles[i].time,
        lastClose: lastBar.close,
        lastTime: lastBar.time,
        barCount: len,
        lastChangePct,
      };
    }
  }

  return {
    signal: 'none',
    barsAgo: -1,
    signalTime: null,
    lastClose: lastBar.close,
    lastTime: lastBar.time,
    barCount: len,
    lastChangePct,
  };
}
