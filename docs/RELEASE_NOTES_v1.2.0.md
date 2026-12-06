# LuminaStock v1.2.0 — Custom Stock APIs & Local Historical Data Cache

## Highlights / 本次升级重点

### 1. Bring-Your-Own Stock API (`自定义股票行情 API`)
- **Built-in Adapters**: Directly enter your API key in **Settings → Custom Stock API** for **Twelve Data**, **Finnhub**, **Alpha Vantage**, **Polygon.io**, or configure any **Custom REST / Self-Hosted JSON** endpoint.
- **Flexible REST & Symbol Templates**: Supports `{symbol}`, `{yahooSymbol}`, `{eastmoneySecid}`, `{market}`, `{timeframe}`, `{interval}`, `{apiKey}` placeholders, **Query / Bearer / Custom Header / None** authentication, and automatic parsing for OHLCV arrays, wrapped bars (`candles/data/values/results`), Yahoo v8 JSON, and Tushare `fields/items`.
- **Encrypted & Resilient**: API keys are encrypted locally on disk via **Windows DPAPI / macOS Keychain** (`safeStorage`), verified with a 1-click **Test Connection** button, and optionally fall back to the free built-in Yahoo / Eastmoney engines on rate limit or unsupported markets.

### 2. Optional Local Historical Data Cache (`本地历史数据缓存省额度`)
- **Save API Quota**: Caches fetched historical K-line sequences under `<dataDir>/market-cache/` so switching tickers, timeframes, comparison overlays, or Multi-Chart Split panes avoids duplicate API calls.
- **Granular Controls in Settings**: Toggle caching on/off anytime, tune Daily/Weekly/Monthly retention (`6h / 24h / 3d / 7d / 30d`) and Intraday retention (`Always Live / 2m / 5m / 15m`), inspect cached series count, disk size, and **API calls saved**, or clear the cache in one click.
- **Freshness & Offline Recovery**: Displays a compact `CACHE` badge in the stock header when served locally; press `Ctrl + R` (or the refresh button) to bypass cache and fetch live data immediately. Automatically recovers from offline/rate-limit errors using stale cached history (`OFFLINE CACHE`) when available.

### 3. Desktop Polish & Auto-Updater Reliability Fix
- **Updater Version Alignment**: Fixed the v1.1 update loop where manually tagged releases could re-prompt after installing, added binary-verified install receipts (`pending-update.json` → `installed-release.json`), and configured CI to sync `package.json` version automatically with pushed Git tags.
- **Theme-Synced Floating Mini-Widget & Animations**: Floating Capsule & Mini-List widgets now follow all 10 app themes (`System / Light / Dark`, glass density, accent color) and live favorites changes, alongside gliding spring timeframe/toolbar animations.

---

## Upgrade Instructions / 升级说明

- **Windows Installer (`推荐`)**: Download **`LuminaStock-Setup-1.2.0.exe`** (and upload **`latest.yml`** alongside it on GitHub Releases so SHA-512 verification works automatically) and run the installer directly over your existing installation. Your watchlist, holdings, alerts, drawings, journal, custom API keys, and cached history are preserved automatically.
- **Built-in Updater (`应用内自动更新`)**: Once `LuminaStock-Setup-1.2.0.exe` and `latest.yml` are published on [`6m44yq5zq8-create/LuminaStock`](https://github.com/6m44yq5zq8-create/LuminaStock/releases), existing installations will prompt **v1.2.0 Available** and install smoothly without re-prompting afterwards.
