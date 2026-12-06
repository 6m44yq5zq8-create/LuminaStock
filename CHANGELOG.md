# Changelog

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
