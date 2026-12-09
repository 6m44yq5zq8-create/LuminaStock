import { isCryptoAsset, roundAdaptivePrice } from '../../shared/cryptoUtils';
import type {
  JournalEntry,
  PortfolioCurrency,
  ResolvedAppearance,
} from '../../shared/types';
import { formatPrice, formatSigned } from './format';
import type {
  CorrelationMatrixResult,
  EquityCurveResult,
  PortfolioSummary,
} from './portfolioAnalytics';

export interface PortfolioReportInput {
  generatedAt?: number;
  accountFilter: string;
  baseCurrency: PortfolioCurrency;
  benchmarkLabel: string;
  curveRange: '1M' | '3M' | '6M' | '1Y';
  privacyMode: boolean;
  summary: PortfolioSummary;
  equity: EquityCurveResult;
  correlations: CorrelationMatrixResult;
  journal: JournalEntry[];
  aiDiagnosis?: string | null;
}

function escapeCsvCell(raw: string | number | undefined | null): string {
  const s = raw === undefined || raw === null ? '' : String(raw);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function fmtMoney(val: number, currency: string, privacyMode: boolean): string {
  if (privacyMode) return '••••';
  return formatPrice(val, currency);
}

export function buildPortfolioMarkdownReport(input: PortfolioReportInput): string {
  const dateStr = new Date(input.generatedAt ?? Date.now()).toISOString().slice(0, 10);
  const { summary, equity, correlations, baseCurrency, privacyMode } = input;
  const scopeLabel = input.accountFilter === 'all' ? 'All Accounts' : input.accountFilter;

  const lines: string[] = [
    `# LuminaStock Portfolio Review (${dateStr})`,
    '',
    `- **Account Scope**: ${scopeLabel}`,
    `- **Base Currency**: ${baseCurrency}`,
    `- **Curve Window / Benchmark**: ${input.curveRange} vs ${input.benchmarkLabel}`,
    `- **Privacy Mask**: ${privacyMode ? 'Enabled (raw cash masked)' : 'Off'}`,
    '',
    '## Key Metrics',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Portfolio Value | ${fmtMoney(summary.totalValueBase, baseCurrency, privacyMode)} |`,
    `| Total P&L | ${privacyMode ? formatSigned(summary.totalPnlPct, '%') : `${formatSigned(summary.totalPnlBase)} (${formatSigned(summary.totalPnlPct, '%')})`} |`,
    `| Today P&L | ${privacyMode ? '••••' : formatSigned(summary.todayPnlBase)} |`,
    `| Portfolio Period Return (${input.curveRange}) | ${equity.portfolioReturnPct !== null ? formatSigned(equity.portfolioReturnPct, '%') : 'N/A'} |`,
    `| Benchmark (${input.benchmarkLabel}) Return | ${equity.benchmarkReturnPct !== null ? formatSigned(equity.benchmarkReturnPct, '%') : 'N/A'} |`,
    `| Excess Alpha | ${equity.alphaPct !== null ? formatSigned(equity.alphaPct, '%') : 'N/A'} |`,
    `| Annualized Volatility | ${equity.annualizedVolPct !== null ? `${equity.annualizedVolPct.toFixed(1)}%` : 'N/A'} |`,
    `| Max Drawdown | -${equity.maxDrawdownPct.toFixed(2)}% |`,
    `| Concentration (HHI / Top-3) | ${summary.hhiIndex} (${summary.concentrationRating}) · Top 3: ${summary.top3WeightPct.toFixed(1)}% |`,
    '',
    `## Holdings Breakdown (${summary.rows.length})`,
    '',
    '| Symbol | Name | Market | Account | Shares | Value | Weight | Total P&L |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: |',
  ];

  for (const r of summary.rows) {
    lines.push(
      `| ${r.stock.symbol} | ${r.stock.name.replace(/\|/g, '/')} | ${
        isCryptoAsset(r.stock) ? 'CRYPTO' : r.stock.market
      } | ${r.accountName} | ${
        privacyMode ? '••••' : r.position.shares
      } | ${fmtMoney(r.marketValueBase, baseCurrency, privacyMode)} | ${r.weightPct.toFixed(1)}% | ${formatSigned(
        r.totalPnlPct,
        '%'
      )} |`
    );
  }

  if (summary.byMarket.length > 0) {
    lines.push('', '## Market & Currency Allocation', '');
    lines.push('**By Market**: ' + summary.byMarket.map((m) => `${m.label} ${m.weightPct.toFixed(1)}%`).join(' · '));
    lines.push(
      '**By Currency**: ' +
        summary.byCurrency.map((c) => `${c.label} ${c.weightPct.toFixed(1)}%`).join(' · ')
    );
  }

  const pairs: Array<{ pair: string; corr: number }> = [];
  for (let i = 0; i < correlations.symbols.length; i++) {
    for (let j = i + 1; j < correlations.symbols.length; j++) {
      const c = correlations.matrix[i]?.[j];
      if (typeof c === 'number' && Number.isFinite(c)) {
        pairs.push({
          pair: `${correlations.symbols[i]} / ${correlations.symbols[j]}`,
          corr: c,
        });
      }
    }
  }
  pairs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));

  if (pairs.length > 0) {
    lines.push('', '## Top Return Correlations', '');
    for (const p of pairs.slice(0, 6)) {
      lines.push(`- ${p.pair}: **${p.corr.toFixed(2)}**`);
    }
  }

  if (input.aiDiagnosis?.trim()) {
    lines.push('', '## AI Portfolio Risk Diagnosis', '', input.aiDiagnosis.trim());
  }

  if (input.journal.length > 0) {
    lines.push('', '## Recent Trade Journal', '');
    for (const j of input.journal.slice(0, 10)) {
      const jDate = new Date(j.createdAt).toISOString().slice(0, 10);
      lines.push(
        `- [${jDate}] **${j.symbol}** (${j.action.toUpperCase()}): ${j.note.replace(/\r?\n/g, ' ')}`
      );
    }
  }

  lines.push('', '---', '_Generated locally by LuminaStock v1.4.3 Analytics Engine._');
  return lines.join('\n');
}

export function buildPortfolioCsvReport(input: PortfolioReportInput): string {
  const { summary, baseCurrency, privacyMode } = input;
  const header = [
    'Symbol',
    'Name',
    'Market',
    'Account',
    'Currency',
    'Shares',
    'AvgCost',
    'LivePrice',
    `Value_${baseCurrency}`,
    'WeightPct',
    `TotalPnl_${baseCurrency}`,
    'TotalPnlPct',
    `TodayPnl_${baseCurrency}`,
  ];
  const rows = summary.rows.map((r) => [
    r.stock.symbol,
    r.stock.name,
    r.stock.market,
    r.accountName,
    r.currency,
    privacyMode ? 'MASKED' : Number(r.position.shares.toFixed(8)),
    privacyMode ? 'MASKED' : roundAdaptivePrice(r.position.avgCost, 4),
    roundAdaptivePrice(r.price, 4),
    privacyMode ? 'MASKED' : r.marketValueBase.toFixed(2),
    r.weightPct.toFixed(2),
    privacyMode ? 'MASKED' : r.totalPnlBase.toFixed(2),
    r.totalPnlPct.toFixed(2),
    privacyMode ? 'MASKED' : r.todayPnlBase.toFixed(2),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function renderPortfolioSummaryCardPng(
  input: PortfolioReportInput,
  mode: ResolvedAppearance = 'dark'
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isDark = mode === 'dark';
  const bg = ctx.createLinearGradient(0, 0, 1280, 800);
  bg.addColorStop(0, isDark ? '#0b101b' : '#f1f5f9');
  bg.addColorStop(1, isDark ? '#11192b' : '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 800);

  const cardBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.85)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#475569';
  const accent = isDark ? '#38bdf8' : '#0071e3';
  const upColor = '#10b981';
  const downColor = '#f43f5e';

  const dateStr = new Date(input.generatedAt ?? Date.now()).toISOString().slice(0, 10);
  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('LuminaStock · Portfolio X-Ray Snapshot', 44, 60);

  ctx.fillStyle = textMuted;
  ctx.font = '15px system-ui, -apple-system, sans-serif';
  const scopeLabel = input.accountFilter === 'all' ? 'All Accounts' : input.accountFilter;
  ctx.fillText(
    `${dateStr}  ·  ${scopeLabel}  ·  Base: ${input.baseCurrency}  ·  ${input.curveRange} vs ${input.benchmarkLabel}`,
    44,
    88
  );

  // 4 KPI tiles
  const { summary, equity } = input;
  const kpis = [
    {
      label: 'Total Value',
      val: fmtMoney(summary.totalValueBase, input.baseCurrency, input.privacyMode),
      color: textPrimary,
    },
    {
      label: 'Total P&L',
      val: input.privacyMode
        ? formatSigned(summary.totalPnlPct, '%')
        : `${formatSigned(summary.totalPnlBase)} (${formatSigned(summary.totalPnlPct, '%')})`,
      color: summary.totalPnlBase >= 0 ? upColor : downColor,
    },
    {
      label: 'Excess Alpha / Max DD',
      val: `${equity.alphaPct !== null ? formatSigned(equity.alphaPct, '%') : '—'}  /  -${equity.maxDrawdownPct.toFixed(1)}%`,
      color: equity.alphaPct !== null && equity.alphaPct >= 0 ? upColor : accent,
    },
    {
      label: 'Concentration (HHI)',
      val: `HHI ${summary.hhiIndex} · Top3 ${summary.top3WeightPct.toFixed(0)}%`,
      color: textPrimary,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = 44 + idx * 302;
    ctx.fillStyle = cardBg;
    fillRoundedRect(ctx, x, 118, 286, 92, 16);
    ctx.fillStyle = textMuted;
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.label, x + 18, 148);
    ctx.fillStyle = k.color;
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.val, x + 18, 184);
  });

  // Left card: Equity vs Benchmark Curve
  ctx.fillStyle = cardBg;
  fillRoundedRect(ctx, 44, 232, 710, 504, 20);
  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Equity Curve (${input.curveRange}) vs ${input.benchmarkLabel}`, 68, 270);

  const pSeries = equity.portfolioSeries;
  const bSeries = equity.benchmarkSeries;
  if (pSeries.length >= 2) {
    const allVals = [...pSeries.map((p) => p.value), ...bSeries.map((b) => b.value), 0];
    const minV = Math.min(...allVals);
    const maxV = Math.max(...allVals);
    const span = Math.max(0.5, maxV - minV);
    const gx = 78;
    const gy = 310;
    const gw = 640;
    const gh = 360;
    const yFor = (v: number) => gy + gh - ((v - minV) / span) * gh;

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const y0 = yFor(0);
    ctx.beginPath();
    ctx.moveTo(gx, y0);
    ctx.lineTo(gx + gw, y0);
    ctx.stroke();
    ctx.setLineDash([]);

    if (bSeries.length >= 2) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      bSeries.forEach((pt, i) => {
        const px = gx + (i / (bSeries.length - 1)) * gw;
        const py = yFor(pt.value);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    pSeries.forEach((pt, i) => {
      const px = gx + (i / (pSeries.length - 1)) * gw;
      const py = yFor(pt.value);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.fillStyle = textMuted;
    ctx.font = '13px monospace';
    ctx.fillText(`Max: ${formatSigned(maxV, '%')}`, gx, 704);
    ctx.fillText(`Min: ${formatSigned(minV, '%')}`, gx + 150, 704);
  }

  // Right card: Top Holdings
  ctx.fillStyle = cardBg;
  fillRoundedRect(ctx, 774, 232, 462, 504, 20);
  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Top Allocation (${summary.rows.length} holdings)`, 798, 270);

  summary.byHolding.slice(0, 8).forEach((sl, idx) => {
    const y = 304 + idx * 52;
    ctx.fillStyle = textPrimary;
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(sl.label, 798, y + 14);
    ctx.fillStyle = textMuted;
    ctx.font = '13px monospace';
    ctx.fillText(`${sl.weightPct.toFixed(1)}%`, 1164, y + 14);

    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
    fillRoundedRect(ctx, 798, y + 24, 414, 10, 5);
    ctx.fillStyle = sl.color || accent;
    fillRoundedRect(ctx, 798, y + 24, Math.max(6, (sl.weightPct / 100) * 414), 10, 5);
  });

  ctx.fillStyle = textMuted;
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.fillText('Generated locally by LuminaStock v1.4.3', 44, 772);

  return canvas.toDataURL('image/png');
}
