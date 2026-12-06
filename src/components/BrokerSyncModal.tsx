import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  ClipboardPaste,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BrokerConnectionSummary,
  BrokerProvider,
  StockIdentifier,
  StockPosition,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { buildPositionFromImport, parseBrokerStatement } from '../utils/statementParser';
import { AnimatedModal, GlassPill } from './LiquidGlass';

interface BrokerSyncModalProps {
  open: boolean;
  t: FullTranslationDict;
  onApplyPositions: (
    positions: StockPosition[],
    stocks: StockIdentifier[],
    mode: 'merge' | 'replace',
    replaceAccountName?: string
  ) => void;
  onClose: () => void;
}

const SAMPLE_STATEMENT = `Symbol,Name,Shares,Avg Cost,Currency
AAPL,Apple Inc.,60,224.50,USD
NVDA,NVIDIA Corp.,80,122.00,USD
ASML.AS,ASML Holding,12,845.00,EUR
600519,贵州茅台,100,1480.00,CNY
00700.HK,腾讯控股,200,392.00,HKD`;

const PYTHON_BRIDGE_SNIPPET = `# LuminaStock Local Read-Only Bridge (MiniQMT / Futu OpenD)
# Run locally -> binds strictly to 127.0.0.1:18899 (read-only)
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

def fetch_positions():
    # Example with Futu OpenD (127.0.0.1:11111) or xtquant MiniQMT:
    # return [{"symbol": s.stock_code, "shares": s.volume, "avgCost": s.open_price}]
    return [
        {"symbol": "600519", "name": "Kweichow Moutai", "shares": 100, "avgCost": 1480.0},
        {"symbol": "00700.HK", "name": "Tencent", "shares": 200, "avgCost": 395.0},
    ]

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/positions":
            self.send_response(404); self.end_headers(); return
        body = json.dumps({"positions": fetch_positions()}).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

HTTPServer(("127.0.0.1", 18899), Handler).serve_forever()`;

export const BrokerSyncModal: React.FC<BrokerSyncModalProps> = ({
  open,
  t,
  onApplyPositions,
  onClose,
}) => {
  const [tab, setTab] = useState<'csv' | 'api'>('csv');

  // Tab 1: Universal Statement / Clipboard Import
  const [rawText, setRawText] = useState('');
  const [importAccountName, setImportAccountName] = useState('Imported');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [loadedFilename, setLoadedFilename] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Tab 2: Encrypted Read-Only API Sync
  const [connections, setConnections] = useState<BrokerConnectionSummary[]>([]);
  const [provider, setProvider] = useState<BrokerProvider>('ibkr-flex');
  const [connName, setConnName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [paper, setPaper] = useState(true);
  const [flexToken, setFlexToken] = useState('');
  const [queryId, setQueryId] = useState('');
  const [bridgeUrl, setBridgeUrl] = useState('http://127.0.0.1:18899/positions');
  const [bridgeToken, setBridgeToken] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    api
      .listBrokerConnections()
      .then(setConnections)
      .catch(() => {});
  }, [open]);

  const parsed = useMemo(
    () => parseBrokerStatement(rawText, importAccountName),
    [rawText, importAccountName]
  );

  const handleUploadFile = async () => {
    try {
      const res = await api.importStatementFile();
      if (res.loaded && res.content) {
        setRawText(res.content);
        setLoadedFilename(res.filename || null);
      }
    } catch {
      // ignore cancelled dialog
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setRawText(text);
        setLoadedFilename(null);
      }
    } catch {
      // ignore clipboard read failure
    }
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      let decoded: string;
      try {
        decoded = new TextDecoder('utf-8', { fatal: true }).decode(buf);
      } catch {
        try {
          decoded = new TextDecoder('gb18030').decode(buf);
        } catch {
          decoded = new TextDecoder('utf-8').decode(buf);
        }
      }
      setRawText(decoded);
      setLoadedFilename(file.name);
    } catch {
      // ignore drop read errors
    }
  };

  const handleConfirmCsvImport = () => {
    if (parsed.rows.length === 0) return;
    const acct = importAccountName.trim() || 'Imported';
    const positions = parsed.rows.map((r) => buildPositionFromImport(r, 'csv', `csv:${acct}`));
    const stocks = parsed.rows.map((r) => r.stock);
    onApplyPositions(positions, stocks, importMode, acct);
    onClose();
  };

  const handleSaveAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('new');
    setStatusMsg(null);
    try {
      const saved = await api.saveBrokerConnection({
        provider,
        accountName: connName.trim() || provider.toUpperCase(),
        apiKey: provider === 'alpaca' ? apiKey.trim() : undefined,
        apiSecret: provider === 'alpaca' ? apiSecret.trim() : undefined,
        paper: provider === 'alpaca' ? paper : undefined,
        flexToken: provider === 'ibkr-flex' ? flexToken.trim() : undefined,
        queryId: provider === 'ibkr-flex' ? queryId.trim() : undefined,
        bridgeUrl: provider === 'local-bridge' ? bridgeUrl.trim() : undefined,
        bridgeToken: provider === 'local-bridge' ? bridgeToken.trim() : undefined,
      });
      setConnections((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
      setApiKey('');
      setApiSecret('');
      setFlexToken('');
      setBridgeToken('');

      const res = await api.syncBrokerConnection(saved.id);
      setConnections((prev) => prev.map((c) => (c.id === res.connection.id ? res.connection : c)));
      if (res.ok) {
        if (res.positions.length > 0) {
          onApplyPositions(res.positions, res.stocks, 'replace', saved.accountName);
          setStatusMsg({
            ok: true,
            text: `${t.syncSuccess}: ${res.importedCount}`,
          });
        } else {
          setStatusMsg({
            ok: true,
            text: `${saved.accountName} · ${t.syncEmptyPreserved}`,
          });
        }
      } else {
        setStatusMsg({ ok: false, text: res.error || 'Sync failed' });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Save failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncExisting = async (id: string) => {
    setBusyId(id);
    setStatusMsg(null);
    try {
      const res = await api.syncBrokerConnection(id);
      setConnections((prev) => prev.map((c) => (c.id === res.connection.id ? res.connection : c)));
      if (res.ok) {
        if (res.positions.length > 0) {
          onApplyPositions(res.positions, res.stocks, 'replace', res.connection.accountName);
          setStatusMsg({
            ok: true,
            text: `${res.connection.accountName} · ${t.syncSuccess}: ${res.importedCount}`,
          });
        } else {
          setStatusMsg({
            ok: true,
            text: `${res.connection.accountName} · ${t.syncEmptyPreserved}`,
          });
        }
      } else {
        setStatusMsg({ ok: false, text: res.error || 'Sync failed' });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Sync failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConn = async (id: string) => {
    await api.deleteBrokerConnection(id);
    setConnections((prev) => prev.filter((c) => c.id !== id));
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_BRIDGE_SNIPPET);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-broker-sync"
      cardClassName="w-full max-w-[740px] max-h-[88vh] flex flex-col rounded-[24px] p-5 gap-4 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.brokerSync}</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/12 text-emerald-500 border border-emerald-500/25">
              <ShieldCheck className="w-3 h-3" />
              {t.osKeychainBadge}
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5 m-0">{t.brokerSyncDesc}</p>
        </div>

        <button type="button" onClick={onClose} className="liquid-pill w-8 h-8 p-0 shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full glass-tile shrink-0">
        <button
          type="button"
          onClick={() => setTab('csv')}
          className={`flex items-center justify-center gap-2 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
            tab === 'csv'
              ? 'liquid-pill-active text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{t.csvImportTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('api')}
          className={`flex items-center justify-center gap-2 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
            tab === 'api'
              ? 'liquid-pill-active text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{t.readOnlyApiTab}</span>
        </button>
      </div>

      {/* Body */}
      {tab === 'csv' ? (
        <div key="tab-csv" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-0.5 animate-tab-in">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <GlassPill size="xs" active onClick={handleUploadFile}>
                <Upload className="w-3.5 h-3.5" />
                <span>{t.uploadStatement}</span>
              </GlassPill>
              <GlassPill size="xs" onClick={handlePasteClipboard}>
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>{t.pasteClipboard}</span>
              </GlassPill>
              <GlassPill size="xs" onClick={() => setRawText(SAMPLE_STATEMENT)}>
                <span>{t.loadSampleStatement}</span>
              </GlassPill>
              {loadedFilename && (
                <span className="text-[11px] font-num text-[var(--text-muted)] truncate max-w-[140px]">
                  {loadedFilename}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={importAccountName}
                onChange={(e) => setImportAccountName(e.target.value)}
                placeholder={t.accountPlaceholder}
                className="w-[140px] px-2.5 py-1 rounded-full glass-tile bg-transparent outline-none text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <div className="inline-flex p-0.5 rounded-full glass-tile text-[10.5px]">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-all duration-150 ${
                    importMode === 'merge'
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {t.importModeMerge}
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-all duration-150 ${
                    importMode === 'replace'
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {t.importModeReplace}
                </button>
              </div>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDropFile}
            className={`rounded-[16px] glass-tile transition-all duration-200 ${
              isDragOver ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)] bg-[var(--accent-soft)]' : ''
            }`}
          >
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={t.pasteStatementHint}
              className="w-full rounded-t-[16px] p-3 pb-1.5 bg-transparent border-none outline-none font-num text-[11.5px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none"
            />
            <div className="px-3 pb-2 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span>{t.dropStatementHint}</span>
              <span className="font-num uppercase opacity-75">UTF-8 / GB18030</span>
            </div>
          </div>

          {/* Live Parsed Preview */}
          <div className="rounded-[16px] glass-tile p-3 flex flex-col gap-2 min-h-[140px]">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {t.detectedFormat}: <span className="text-[var(--accent)]">{parsed.detectedBrokerHint}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 font-num text-[var(--text-muted)]">
                <span>{parsed.rows.length} OK</span>
                {parsed.skippedRows > 0 && (
                  <span>
                    · {t.skippedRowsCount}: {parsed.skippedRows}
                  </span>
                )}
              </div>
            </div>

            {parsed.rows.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">{t.previewEmpty}</div>
            ) : (
              <div className="max-h-[165px] overflow-y-auto overflow-x-auto pr-2">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] border-b border-glass-divider">
                      <th className="py-1.5 pr-2">Ticker</th>
                      <th className="py-1.5 px-2">Name</th>
                      <th className="py-1.5 px-2 text-right">{t.shares}</th>
                      <th className="py-1.5 px-2 text-right">{t.avgCost}</th>
                      <th className="py-1.5 pl-2 text-right">{t.accountLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.map((r) => (
                      <tr key={r.stock.id} className="border-b border-glass-divider last:border-b-0">
                        <td className="py-1.5 pr-2 font-num font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {r.stock.symbol}
                          <span className="ml-1.5 text-[9.5px] font-normal px-1.5 py-[1px] rounded glass-tile text-[var(--text-muted)]">
                            {t.markets[r.stock.market]}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-[var(--text-secondary)] truncate max-w-[160px]">
                          {r.stock.name}
                        </td>
                        <td className="py-1.5 px-2 text-right font-num">{r.shares}</td>
                        <td className="py-1.5 px-2 text-right font-num">
                          {r.avgCost.toFixed(2)} {r.stock.currency}
                        </td>
                        <td className="py-1.5 pl-2 text-right text-[var(--text-muted)]">{r.accountName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 shrink-0">
            <GlassPill size="sm" onClick={onClose}>
              {t.cancel}
            </GlassPill>
            <button
              type="button"
              disabled={parsed.rows.length === 0}
              onClick={handleConfirmCsvImport}
              className="px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              {t.importPositionsBtn} ({parsed.rows.length})
            </button>
          </div>
        </div>
      ) : (
        <div key="tab-api" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-0.5 animate-tab-in">
          {/* Security Notice */}
          <div className="rounded-[14px] px-3 py-2 bg-emerald-500/8 border border-emerald-500/20 flex items-center gap-2.5 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{t.securityNote}</span>
          </div>

          {statusMsg && (
            <div
              key={statusMsg.text}
              className={`rounded-[12px] px-3 py-2 text-xs font-medium flex items-center gap-2 animate-fade-scale ${
                statusMsg.ok
                  ? 'bg-emerald-500/12 text-emerald-500 border border-emerald-500/25'
                  : 'bg-red-500/12 text-red-500 border border-red-500/25'
              }`}
            >
              {statusMsg.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{statusMsg.text}</span>
            </div>
          )}

          {/* Saved Read-Only Broker Connections */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-0.5">
              {t.savedConnections}
            </div>
            {connections.length === 0 ? (
              <div className="rounded-[14px] p-4 text-center text-xs text-[var(--text-muted)] glass-tile">
                {t.noConnections}
              </div>
            ) : (
              connections.map((conn) => (
                <div
                  key={conn.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] glass-tile"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {conn.accountName}
                      </span>
                      <span className="text-[9.5px] px-1.5 py-0.5 rounded-full glass-tile text-[var(--accent)] font-medium">
                        {conn.provider === 'ibkr-flex'
                          ? t.providerIbkrFlex
                          : conn.provider === 'alpaca'
                          ? t.providerAlpaca
                          : t.providerLocalBridge}
                      </span>
                      <span className="font-num text-[10.5px] text-[var(--text-muted)]">
                        {conn.maskedCredential}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                      {conn.lastError ? (
                        <span className="text-red-500">{conn.lastError}</span>
                      ) : conn.lastSyncedAt ? (
                        <span>
                          {t.lastSynced}: {new Date(conn.lastSyncedAt).toLocaleString()} ·{' '}
                          {conn.lastSyncCount ?? 0}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <GlassPill
                      size="xs"
                      onClick={() => handleSyncExisting(conn.id)}
                      disabled={busyId === conn.id}
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${busyId === conn.id ? 'animate-spin text-[var(--accent)]' : ''}`}
                      />
                      <span>{t.syncNow}</span>
                    </GlassPill>
                    <button
                      type="button"
                      onClick={() => handleDeleteConn(conn.id)}
                      title={t.delete}
                      className="p-1.5 rounded-full hover:bg-red-500/12 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add New Read-Only Broker Connection */}
          <form onSubmit={handleSaveAndSync} className="rounded-[18px] p-3.5 glass-tile flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[var(--text-primary)]">{t.addConnection}</span>
              <div className="inline-flex p-0.5 rounded-full glass-tile text-[10.5px]">
                {(
                  [
                    { id: 'ibkr-flex', label: t.providerIbkrFlex },
                    { id: 'alpaca', label: t.providerAlpaca },
                    { id: 'local-bridge', label: t.providerLocalBridge },
                  ] as Array<{ id: BrokerProvider; label: string }>
                ).map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setProvider(pr.id)}
                    className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                      provider === pr.id
                        ? 'liquid-pill-active text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                  {t.accountLabel}
                </span>
                <input
                  type="text"
                  value={connName}
                  onChange={(e) => setConnName(e.target.value)}
                  placeholder={
                    provider === 'ibkr-flex'
                      ? 'IBKR Main'
                      : provider === 'alpaca'
                      ? 'Alpaca Paper'
                      : 'MiniQMT Local'
                  }
                  className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)]"
                />
              </label>

              {provider === 'ibkr-flex' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.queryId}
                    </span>
                    <input
                      type="text"
                      required
                      value={queryId}
                      onChange={(e) => setQueryId(e.target.value)}
                      placeholder="e.g. 987654"
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.flexToken}
                    </span>
                    <input
                      type="password"
                      required
                      value={flexToken}
                      onChange={(e) => setFlexToken(e.target.value)}
                      placeholder="24-digit read-only Flex token"
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="sm:col-span-2 text-[10.5px] text-[var(--text-muted)]">{t.ibkrHint}</div>
                </>
              )}

              {provider === 'alpaca' && (
                <>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paper}
                        onChange={(e) => setPaper(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>{t.paperTrading}</span>
                    </label>
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.apiKeyId}
                    </span>
                    <input
                      type="text"
                      required
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="PK..."
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.apiSecret}
                    </span>
                    <input
                      type="password"
                      required
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      placeholder="••••••••"
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                </>
              )}

              {provider === 'local-bridge' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.bridgeUrl}
                    </span>
                    <input
                      type="url"
                      required
                      value={bridgeUrl}
                      onChange={(e) => setBridgeUrl(e.target.value)}
                      placeholder="http://127.0.0.1:18899/positions"
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.bridgeTokenOptional}
                    </span>
                    <input
                      type="password"
                      value={bridgeToken}
                      onChange={(e) => setBridgeToken(e.target.value)}
                      placeholder="Optional localhost Bearer token"
                      className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="sm:col-span-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleCopySnippet}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>{copiedSnippet ? t.snippetCopied : t.copyBridgeSnippet}</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={busyId === 'new'}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-opacity disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                {busyId === 'new' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{t.saveAndConnect}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AnimatedModal>
  );
};
