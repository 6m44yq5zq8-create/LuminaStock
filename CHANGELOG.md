# Changelog

## v1.4.5 (2026-12-22)

- **Zero-Key News Deduplication, Story Grouping & Short-Ticker Filtering (`shared/newsUtils.ts`, `electron/stockService.ts`, `src/components/NewsPanel.tsx`)**: Enabled by default across A-share, HK, US, and crypto markets with no API key required. Cleans tracking parameters (`utm_*`, etc.) and common publisher suffixes, clusters duplicate English and Chinese coverage of the same event into one primary card (prioritizing recent authoritative outlets) with expandable related coverage counts/sources, and filters unrelated matches for 1–2 letter US tickers (such as `ON`, `C`, `F`) by prioritizing company names/aliases and verifying `relatedTickers`, cashtags, or company keywords.
- **Optional Multi-Provider Third-Party News API (`electron/newsProviderService.ts`, `electron/storage.ts`, `src/components/SettingsModal.tsx`)**: Off by default (creates no file on disk when unused), encrypted locally in `news-provider.json` via Electron `safeStorage` (`0o600` on POSIX), HTTPS-only, and triggered solely on manual refresh with no background polling. Supports Finnhub, Marketaux, Alpha Vantage, AlphAI (`collapse=story`), and custom HTTPS URL templates (`{symbol}`), keeping the previous news list intact when encountering HTTP 429/401/timeouts or network errors.
- **Intraday K-Line History Depth & Multi-Day Axis Ticks (since v1.4.4)**: Includes the 3-tier intraday lookback setting (`standard` / `extended` / `max`) with per-depth cache isolation and `MM/DD` axis ticks for `5D` / `15m` / `1H` charts.

## v1.4.4 (2026-12-13)

### Independent K-Line Periods & Chart Drawing Tools
- **Independent K-Line Periods & Viewport History Browsing (`shared/timeframeUtils.ts`, `electron/stockService.ts`, `electron/cryptoService.ts`, `electron/customApiService.ts`, `src/components/StockChart.tsx`, `src/components/MultiChartWorkspace.tsx`)**: Decoupled bar interval (`1D`, `5D`, `15m`, `1H`, `DAY` / 日K, `WEEK` / 周K, `MONTH` / 月K) from visible window span. `DAY` fetches up to 3–5 years of daily bars (and `WEEK` / `MONTH` 10y / full available monthly history), defaults the viewport to the latest ~110 readable candles so users can drag and zoom freely through history without switching periods, and adds viewport-only quick range presets (`3M`, `1Y`, `All`) while normalizing legacy saved `3M`/`1Y`/`5Y`/`MAX` preferences cleanly.
- **Range Measurement & Trendline Drawing Tools (`shared/drawingUtils.ts`, `shared/types.ts`, `electron/storage.ts`, `src/components/StockChart.tsx`, `src/App.tsx`)**: Extended the chart toolbar with click/drag **Range Measure (区间统计)** displaying shaded bounds and a floating stats card (start/end time, bar count, adaptive-precision price change & %, high/low, amplitude %, total volume) and two-point **Trendline (趋势线)** with live cursor preview, click-to-select & delete, and single-item / clear-all management persisted alongside legacy `drawings.json` horizontal lines with full 10-locale translations.

## v1.4.3 (2026-12-09)

### Comprehensive Crypto Support
- **Multi-Engine Crypto Feed & Smart Routing (`electron/cryptoService.ts`, `electron/sourceRouter.ts`, `electron/stockService.ts`, `electron/customApiService.ts`)**: Added zero-key Binance and OKX spot data feeds with automatic `Binance -> OKX -> Yahoo` failover routing, built-in crypto catalog & Chinese/English alias search (`BTC`/`比特币`, `ETH`/`以太坊`, `DOGE`/`狗狗币`, `PEPE`, `SHIB`, etc.), stablecoin FX parity (`USDT`/`USDC`/`FDUSD`/`BUSD`/`DAI = 1`), and custom API symbol formatters for Twelve Data, Finnhub, Alpha Vantage, and Polygon.
- **Micro-Cap Precision & Chart Formatting (`shared/cryptoUtils.ts`, `src/utils/format.ts`, `src/utils/chartSeries.ts`, `src/components/StockChart.tsx`, `src/utils/indicators.ts`)**: Extended price, indicator, script, quant pivot/MACD, alert, and chart axis formatting up to 8–10 decimals for sub-dollar tokens like `PEPE`/`SHIB`/`DOGE` while preserving fractional trading volumes.
- **24/7 UTC Sessions, 365-Day Quant & Crypto Portfolio Analytics (`src/utils/marketHours.ts`, `src/utils/quant.ts`, `src/utils/statementParser.ts`, `src/utils/portfolioAnalytics.ts`, `src/components/StockHeroHeader.tsx`, `src/components/MarketHeatmap.tsx`, `src/components/PortfolioAnalytics.tsx`)**: Added 24/7 UTC trading session indicators, `Spot` badges, 365-day/24h volatility annualization, crypto CSV statement parsing, fractional share holdings & rebalance quantities, `CRYPTO`/`COMMODITY` allocation buckets, `BTC-USD` benchmark option, and heatmap asset filters.

## v1.4.2 (2026-12-08)

- 优化 UI 文字提示

## v1.4.1 (2026-12-08)

### UI Copy & Docs Polish
- **AI Assistant Section**: Removed parenthetical suffixes from the AI settings header across all 10 languages, moved the API key / local Ollama note below the title (`"使用 API Key 或本地 Ollama，支持 OpenAI 格式接口"` / `"Use an API key or a local Ollama. Supports OpenAI-format APIs."`), and aligned AI Assistant naming across `QuantPanel`, `PortfolioAnalytics`, and `aiService`.
- **Smart Select & Tray Labels**: Renamed the automatic data source option to **Smart Select (Includes Custom API)** (`智能选择（含自定义API）`) with matching status labels across all 10 languages, and simplified tray minimize settings (`关闭窗口最小化到系统托盘` / `开机启动后最小化到托盘`).
- **README & Version Bump**: Rewrote `README.md` in plainer language and bumped application version to `v1.4.1`.

## v1.4.0 (2026-12-07)

### AI Research Copilot, Script Lab Markers & Batch Scanner, Crypto/Commodities & Review Export
1. **BYOK / Local Ollama AI Research Copilot (`electron/aiService.ts`, `electron/storage.ts`, `src/components/SettingsModal.tsx`)**:
   - Added OS-encrypted (`safeStorage` / isolated AES-256-GCM fallback) OpenAI-compatible AI configuration supporting local Ollama (`http://127.0.0.1:11434/v1`) and remote `https://` providers (OpenAI, DeepSeek, OpenRouter, Custom REST), complete with preset buttons, model checks, connection test latency reporting, and strict API key redaction.
2. **Natural Language → AST Formula Compiler (`electron/aiService.ts`, `src/utils/customScript.ts`, `src/components/QuantPanel.tsx`)**:
   - Added 1-click Natural Language strategy generation directly in Script Lab, strictly verified via `validateFormulaSyntax` AST parsing (zero `eval`/`new Function`), auto-populating entry/exit/overlay formulas and executing backtests immediately.
3. **Sanitized Technical & Portfolio AI Diagnosis (`src/components/QuantPanel.tsx`, `src/components/PortfolioAnalytics.tsx`)**:
   - Added allow-listed, sanitized AI technical analysis (8-indicator consensus, risk metrics, valuation snapshot) and anonymized Portfolio Risk Diagnosis (weights, Alpha, HHI, drawdown, correlation pairs — never raw cash balances or keys).
4. **Main Chart Buy/Sell Signal Markers (`src/components/StockChart.tsx`, `src/App.tsx`)**:
   - Wired `lightweight-charts` v5 `createSeriesMarkers` onto the primary price series to display ascending Buy (`arrowUp`) and closed Sell (`arrowDown`) markers directly from Script Lab backtests with instant show/hide toggle.
5. **Professional Backtest Metrics & Strategy vs Buy & Hold Curve (`src/utils/customScript.ts`, `src/components/QuantPanel.tsx`)**:
   - Added `avgHoldingBars`, `avgHoldingDays`, `isOpen` MTM flag, and `buyHoldCurve` to `BacktestResult`, accompanied by an inline dual-line SVG equity comparison curve (`Strategy` vs `Buy & Hold`) inside Script Lab.
6. **Watchlist Batch Strategy Scanner (`electron/historyCache.ts`, `src/utils/customScript.ts`, `src/components/QuantPanel.tsx`)**:
   - Added sub-second `cache:readBatch` (`readCachedCandlesBatch`) IPC scanning local cached daily candles across all watchlist symbols for active AST Buy/Sell triggers, with signal filters and click-to-jump navigation.
7. **Explicit Crypto & Commodities Coverage (`electron/catalog.ts`, `electron/stockService.ts`, `src/components/TopBar.tsx`, `src/utils/format.ts`)**:
   - Added `BTC-USD`, `ETH-USD`, `SOL-USD`, `GC=F`, `SI=F`, and `CL=F` presets, fixed Yahoo futures `=F` search classification, added search bar asset-class filter tabs (`All / Equities / Crypto / Commodities`), and extended `formatPrice` / `formatPlainPrice` precision up to 6 decimals for micro-priced crypto.
8. **Explicit K-Line Adjustment Basis & Cross-Provider Alignment (`electron/stockService.ts`, `electron/historyCache.ts`, `src/components/StockHeroHeader.tsx`)**:
   - Aligned Yahoo daily/weekly/monthly OHLC bars with Eastmoney/Tencent QFQ via `applyYahooForwardAdjustment` (`adjclose / close` ratio), persisted `adjustment` (`'qfq' | 'adjusted' | 'raw'`) in disk cache, and added an explicit status badge with explanatory tooltip in `StockHeroHeader`.
9. **Price Alerts: Intraday ±% Change & Daily Silence Auto-Reset (`shared/alertUtils.ts`, `src/components/AlertsModal.tsx`, `src/App.tsx`, `electron/main.ts`)**:
   - Added `changePctUp` / `changePctDown` conditions, quick `3% / 5% / 8%` chips, `once` vs `daily` repeat mode (silences for today on `YYYY-MM-DD`, auto-rearms tomorrow), shared evaluation in both foreground React and background tray monitor, and converted `%` alerts cleanly into `prevClose`-based target lines on `StockChart`.
10. **One-Click Portfolio X-Ray Report Export (`src/utils/portfolioReport.ts`, `src/components/PortfolioAnalytics.tsx`, `electron/main.ts`)**:
    - Added header Export menu producing structured `.md` review reports (`file:exportMarkdown`), RFC-4180 `.csv` spreadsheets, and high-DPI rendered `.png` summary cards (respecting `privacyMode`).

## v1.3.0 (2026-12-06)

### Multi-Profile Custom Stock API & Priority Failover / 多自定义行情 API 配置（最多 3 个）与智能故障切换
- **Up to 3 Encrypted Custom API Profiles (`shared/types.ts`, `electron/storage.ts`, `electron/customApiService.ts`)**: Upgraded `custom-market-api.json` to schema v2 supporting up to 3 independent API profiles (`MAX_CUSTOM_API_PROFILES = 3`) with automatic in-memory migration of legacy v1 single-profile configs, unique auto-disambiguated names, individual OS-encrypted API keys, and active/paused toggles.
- **Per-Profile Circuit Breakers, Priority Failover & Cache Isolation (`electron/sourceRouter.ts`, `electron/stockService.ts`)**: Isolated circuit-breaker health tracking (`custom:<id>`), K-line cache buckets (`custom-<provider>-<id>`), and priority ordering across Smart Auto and Custom API modes (with automatic failover across backup profiles and quote-only live price overlay before built-in fallback).
- **Smart Auto Routing Hardening (`electron/sourceRouter.ts`, `electron/stockService.ts`)**: Added symbol-level `'not-found'` error classification (isolating misses/HTTP 404 from provider cooldowns), 10-minute failure decay, 5-minute Yahoo latency tie-breaker recency self-healing, timeframe-aware `5D`/`15m`/`1H` Tencent demotion, equity/index guard for non-REST custom APIs, decoupled non-blocking Eastmoney valuation enrichment, 10-minute in-memory sparkline caching (capped at 4 uncached hydrates/tick), and single-probe cooled Yahoo recovery.
- **Unified Multi-Profile Management UI (`src/components/SettingsModal.tsx`, `src/components/StockHeroHeader.tsx`, `src/i18n/marketApi.ts`)**: Added profile list with `#1 Primary` / `#2`–`#3 Backup` badges, priority promotion/reordering, enable/pause switches, deletion action, `+ Add API` cap enforcement across all 10 UI locales, and custom profile label tooltips in the stock header badge.

## v1.2.3 (2026-12-06)

### Responsive Window Adaptation & Resizable Splitter / 全平台窗口尺寸适配与可调侧栏分栏
- **Draggable & Persisted Sidebar/Chart Splitter**: Added an accessible Liquid Glass vertical splitter (`role="separator"`, `data-testid="sidebar-resizer"`) between `WatchlistSidebar` and the main chart workspace (`src/App.tsx`, `src/utils/layoutMetrics.ts`). Supports pointer dragging with live `sidebar% · chart% · px` HUD pill, persisted `sidebarRatio` in `AppSettings`, double-click reset to default proportions, and `ArrowLeft` / `ArrowRight` (`Shift` 40px) keyboard nudging.
- **Cross-Platform Window & WorkArea Bounds (`electron/main.ts`)**: Lowered minimum window dimensions to `680×500`, scaled first-launch defaults proportionally (`88%` of `workArea`), and aligned initial Floating Mini-Widget coordinates relative to `primaryDisplay.workArea` (`workArea.x` / `workArea.y`) so Windows Snap, macOS Split View / Notch / Dock, and Linux tiling WMs fit cleanly without clipping.
- **Container-Width Adaptive UI Components**:
  - `WatchlistSidebar`: Driven by `panelWidth` across compact (`<236px` hides sparklines, tightens padding/chips), ultra-narrow (`<210px`), standard, and wide (`>=340px` wider 70px sparklines + signed delta).
  - `StockHeroHeader` & `StockChart`: Driven by `effectiveChartWidthPx` and `isShortViewport` (`<= 680px` height) — compact vertical paddings, proportional typography, adaptive toolbar button labels (`>= 1040px`), responsive OHLCV telemetry, and preserved compact cache badges even when the sidebar is dragged wide.
  - `TopBar`, `MarketTickerBar`, `MultiChartWorkspace`, `WatchlistGrid`, `PortfolioAnalytics`: Driven cleanly by container width (`mainWidthPx` / `viewportWidth`) and short-height mode across 680px compact drawers, 720p/150% DPI laptops, and ultrawide monitors.

## v1.2.2 (2026-12-06)

### Security & Isolation / 安全与权限隔离
- **Chromium Sandbox Enforced**: Enabled `sandbox: true` alongside `contextIsolation: true` on both `mainWindow` and `miniWidgetWindow` (`electron/main.ts`), verified clean preload operation.
- **Linux Keystore Isolation**: Moved fallback AES-256-GCM `.luminastock-keystore` strictly into `app.getPath('userData')` (`electron/storage.ts`) with automatic one-time migration so relocating `luminastock-data/` never exports the master key alongside ciphertexts.
- **Remote HTTP Blocked for Custom APIs**: Enforced `https://` for all remote custom stock API endpoints (`electron/customApiService.ts`); plain `http://` remains permitted only for loopback hosts (`localhost`, `127.0.0.1`, `::1`).
- **Release Checksums (`SHA256SUMS.txt`)**: Added `scripts/generate-checksums.mjs` (`npm run checksums`) and CI `publish-checksums` release job to publish verifiable SHA-256 digests alongside installers.

### Data Resilience & Financial Reliability / 数据容灾与金融计算可靠性
- **Eastmoney Multi-Host Failover & Native Tencent Finance Backup Engine**: Added rotating Eastmoney endpoints + full native **Tencent Finance (`qt.gtimg.cn` / `web.ifzq.gtimg.cn`)** quote/batch/K-line engine (`electron/stockService.ts`), wired into `Smart Auto` routing (`eastmoney -> tencent -> yahoo` for CN/HK; `yahoo -> eastmoney -> tencent` for US).
- **Per-Provider / Adjustment-Safe Cache Buckets**: Upgraded `historyCache.ts` to schema v2 with `provider`, `adjustment`, and `timezoneBasis` metadata, preventing cross-provider K-line mixing and adding currency & 15% outlier guards in `mergeLiveQuoteIntoChart`.
- **Financial Math Hardening**: Fixed neutral flat-series `computeRSI` (`50`), added zero-denominator guards in `quant.ts`, and backed `indicators.ts`, `quant.ts`, `portfolioAnalytics.ts`, `statementParser.ts`, and `customScript.ts` with automated boundary tests.

### Engineering Quality, Cross-Platform & Script Lab / 工程质量、跨平台与投研脚本扩展
- **Automated Test Suite, Security/i18n Linter & 3-OS CI**: Added `npm test` (`tests/financial-math.test.mjs`, `tests/security-and-routing.test.mjs`), `npm run lint` (10-locale key parity + static security rules), removed unused `"git"` dependency, declared `"engines": { "node": ">=20.0.0" }`, and expanded `.github/workflows/ci.yml` to Windows/macOS/Linux + `npm audit`.
- **Rolling Secret-Redacted Diagnostic Logs**: Added `electron/logger.ts` (2 MB × 3 files under `<userData>/logs/`, masking API keys, Bearer tokens & secrets) plus Settings **Open Log Folder** & **Export Diagnostic Logs** actions.
- **Valuation Snapshot & Zero-Lookahead Script Lab**: Upgraded `QuantPanel` with **Overview** (PE/PB/Earnings Yield/Market Cap/Turnover/52W range bar + News jump) and **Formula & Backtest** tab (zero-`eval` AST `customScript.ts` overlays plotted directly on `StockChart` + preset/custom strategy backtesting).
- **Linux Tray-less Window Safety**: Explicitly set `skipTaskbar: false` on `mainWindow`.

## v1.2.1 (2026-12-06)

### Cross-Platform Support / macOS 与 Linux 原生支持
- **macOS (`arm64` Apple Silicon + `x64` Intel)**:
  - Generated 512×512 PNG & Apple `icon.icns` (`ic07/ic08/ic09`) plus adaptive dark/light Menu Bar `trayTemplate.png` / `trayTemplate@2x.png` monochrome icons.
  - Enabled native `hiddenInset` window traffic lights, hid Windows/Linux top-right window controls on macOS, added clean header padding, added native macOS Application/Edit/View/Window menus (`Cmd+C/V/A/Q`), configured multi-workspace floating Mini-Widget behavior, and updated UI shortcut labels to `⌘` / `⌥⇧`.
  - Added `latest-mac.yml` + architecture-aware `.dmg` / `.zip` detection and Finder launcher to the GitHub Releases Auto-Updater.
- **Linux (`x64` + `arm64` AppImage & `.deb`)**:
  - Configured Freedesktop `.desktop` metadata (`StartupWMClass=LuminaStock`, `Categories=Finance`), Linux XDG `~/.config/autostart/luminastock.desktop` management (`APPIMAGE`-aware), graceful tray-less compositor close behavior, and owner-only (`0o600`) AES-256-GCM credential fallback when GNOME Keyring / KWallet `safeStorage` is unavailable.
  - Added `latest-linux.yml` / `latest-linux-arm64.yml` + atomic AppImage in-place replacement and `.deb` installer support in the Auto-Updater.
- **3-OS GitHub Actions Release Pipeline**: Upgraded `.github/workflows/release.yml` with a serialized `prepare-release` job followed by parallel `build-windows`, `build-macos`, and `build-linux` builds publishing installers and manifests cleanly.

## v1.2.0 (2026-12-06)

### What's New / 新特性
- **Custom Stock API Integration & Zero-Config Quote-Only Hybrid Fusion**: Added OS-encrypted (`safeStorage`) adapters for **Twelve Data**, **Finnhub**, **Alpha Vantage**, **Polygon.io**, and flexible **Custom REST** endpoints (`{symbol}`, `{yahooSymbol}`, `{market}`, `{timeframe}`, `{interval}`, `{apiKey}` placeholders; Query/Bearer/Custom-Header auth; Tushare `fields/items`, Yahoo v8, Finnhub columnar & OHLCV array parsers). Automatically detects quote-only free tiers (e.g., **Finnhub Free** where `/stock/candle` returns `403`) with zero manual toggles — keeping live quotes on your API while fusing historical K-lines seamlessly from local cache or built-in feeds.
- **Smart Auto Market & Health/Cooldown Routing Engine**: Upgraded `Smart Auto` (`智能自动`) with a per-provider latency & exponential cooldown circuit breaker across charts, quotes, batch polls, and search, plus automatic market-scoped integration of configured custom APIs and live health telemetry in Settings.
- **Optional Local Historical Data Cache**: Added disk-persisted K-line caching under `<dataDir>/market-cache/` with configurable Daily/Weekly/Monthly (`6h`–`30d`) and Intraday (`Always Live / 2m / 5m / 15m`) TTLs, live saved-API-call counters, stale offline/rate-limit recovery, `CACHE` / `OFFLINE CACHE` hero indicator badges, automatic LRU size capping, and `Ctrl+R` live bypass.
- **UI & Updater Reliability Polish**: Fixed updater version re-prompt loops via install-receipt + binary verification & CI tag auto-sync; unified gliding spring segmented indicators across chart timeframes and ThemeStudio; synced floating Mini-Widget colors, aurora tints, and favorites live with the main window; replaced flashy theme labels (`Soft Tints` / `柔彩渐变`) and removed `<Sparkles />`.

## v1.1.0 (2026-12-06)

- Theme-synced floating Mini-Widget (Capsule manual chevrons, pause-on-hover, wheel switching, real-time favorites IPC).
- Smooth spring sliding pill indicators and toolbar micro-animations across `StockChart` & `ThemeStudio`.
- Watchlist quick-clear button, 1-click symbol copy, and GitHub Releases updater receipt check.

## v1.0.0 (2026-12-06)

### Highlights / 核心亮点
- **Zero-API-Key Global Quotes & News**: Dual-source routing (Yahoo Finance + Eastmoney) covering US, UK, EU, JP, KR, TW, HK, CN (SSE/SZSE/BSE) stocks and global indices via OS proxy-aware `net.fetch`.
- **11 Financial Chart Styles & Technical Indicators**: Candlestick, Hollow Candlestick, Heikin-Ashi, OHLC Bars, HLC Band, Area, Line, Smooth Curve, Baseline, Step Line, Columns, plus `MA / EMA / BOLL / VWAP` overlays, `VOL / MACD / RSI / KDJ` sub-panes, and persistent horizontal price drawings.
- **2-Split & 4-Grid Interactive Workspace**: Side-by-side multi-ticker & multi-timeframe charts with independent controls.
- **Local Quantitative Engine & Bar Replay**: 8-indicator consensus gauge, volatility/drawdown metrics, 1-click Pivot S/R plotting, and historical K-line replay + paper-trading simulator.
- **Institutional Portfolio X-Ray & Read-Only Broker Sync**: Multi-account multi-currency attribution (`USD/CNY/EUR/JPY/HKD/GBP`), benchmark comparison (`Alpha`), HHI concentration, Equal-Weight/custom Rebalancer, pairwise Correlation Matrix, Trade Journal, OS-encrypted (`safeStorage`) read-only connectors (`IBKR Flex`, `Alpaca`, `127.0.0.1` Local Bridge), and UTF-8 / `GB18030` CSV/TSV/XLS importer.
- **Native Desktop Ergonomics**: 10 minimalist & colorful Liquid Glass themes (`System / Light / Dark`), 10 languages, floating always-on-top mini-widget (`Alt+Shift+M`), silent tray daemon with native price alerts, custom user data storage folder, 4-step welcome walkthrough, and built-in GitHub Releases updater.
