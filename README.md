<div align="center">
  <img src="build/icon.png" width="96" height="96" alt="LuminaStock Icon" />
  <h1>LuminaStock</h1>
  <p>A desktop app for watching stocks, crypto and commodities. No account or API key needed.</p>
  <p>桌面端行情工具：无需注册、无需 API Key，自选股、K 线、量化指标、持仓分析都在本地运行。</p>
  <p>
    <a href="https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest">
      <img src="https://img.shields.io/badge/Version-v1.4.4-0A84FF.svg" alt="LuminaStock v1.4.4" />
    </a>
    <a href="https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest">
      <img src="https://img.shields.io/github/v/release/6m44yq5zq8-create/LuminaStock?display_name=tag&sort=semver" alt="GitHub Release" />
    </a>
    <a href="https://github.com/6m44yq5zq8-create/LuminaStock/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/6m44yq5zq8-create/LuminaStock/ci.yml?branch=main&label=CI" alt="CI Status" />
    </a>
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
    <img src="https://img.shields.io/badge/Electron-35-47848F.svg" alt="Electron 35" />
    <img src="https://img.shields.io/badge/React-19-61DAFB.svg" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6.svg" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0078D6.svg" alt="Windows | macOS | Linux" />
  </p>
  <p>
    <a href="#what-it-does">Features</a> ·
    <a href="#screenshots">Screenshots</a> ·
    <a href="#security-and-privacy">Security</a> ·
    <a href="#keyboard-shortcuts">Shortcuts</a> ·
    <a href="#download-and-build">Download & Build</a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/luminastock-demo.gif" alt="LuminaStock demo: split charts, resizable sidebar, formula backtest and privacy mode" width="96%" />
</p>
<p align="center">
  <em>Demo: 4-split charts, drag to resize the sidebar, formula backtest, privacy mode</em>
</p>

---

## About

LuminaStock pulls quotes straight from public sources (Eastmoney, Tencent, Yahoo Finance, Binance, OKX) on your own machine, so it works right after install. Charts, indicators, backtests and portfolio analysis are all calculated locally. You can optionally plug in your own market data API or an AI model, but nothing requires it.

Markets covered: US, UK, Europe, Japan, Korea, Taiwan, Hong Kong, mainland China (SSE / SZSE / BSE), plus 24/7 crypto spot markets (BTC-USD, ETH-USD, SOL-USD, DOGE-USD, PEPE-USD, etc.) and commodity futures (GC=F, SI=F, CL=F).

### What's new

v1.4.4 decouples K-line periods (`1D`/`5D`/`15m`/`1H`/`Day`/`Week`/`Month`) from the visible time span so users can browse multi-year daily, weekly, and monthly history freely via drag/zoom or `3M`/`1Y`/`All` viewport presets, and adds click/drag Range Measurement and Trendline chart drawing tools persisted in `drawings.json`. v1.4.3 adds full cryptocurrency support: zero-key Binance and OKX spot data feeds (with automatic `Binance -> OKX -> Yahoo` failover), Chinese/English coin alias search, stablecoin FX parity (`USDT`/`USDC`/`FDUSD`/`BUSD`/`DAI`), up to 8–10 decimal precision for sub-dollar tokens (`PEPE`, `SHIB`, `DOGE`), 24/7 UTC session status, 365-day quant annualization, fractional crypto holdings & rebalancing, a `Bitcoin` benchmark, and heatmap filters. v1.4.2 optimizes UI wording and hints. Full history is in [CHANGELOG.md](CHANGELOG.md).

In v1.4.0:

- AI assistant (optional): connect any OpenAI-compatible API or a local Ollama. It can turn a text description into a Script Lab formula and write a short summary of a stock's indicators or your portfolio risk. Only indicators and weights are sent, never cash amounts or keys.
- Script Lab: backtest buy/sell points are drawn on the main chart. Results now include win rate, profit factor, trade count, average holding days and a Buy & Hold comparison curve. A watchlist scan checks your cached daily data for active buy/sell signals.
- Crypto and commodities: presets and a category filter in search, and prices show up to 6 decimals for small-value coins. The chart header shows whether prices are forward-adjusted (QFQ), adjusted (ADJ) or raw.
- Alerts and export: price alerts can trigger on a daily % move, and can repeat daily (quiet after firing until the next day). The portfolio view exports to Markdown, CSV or a summary PNG.

---

## What it does

### Charts and quant tools
- 11 chart types (candlestick, hollow candles, Heikin-Ashi, OHLC bars, HLC band, area, line, smooth line, baseline, step line, columns) built on TradingView `lightweight-charts` v5.
- 1, 2 or 4 chart panes, each with its own symbol, timeframe and controls.
- Overlays: MA (5/10/20/60), EMA (12/26), Bollinger Bands (20,2), VWAP. Sub-panes: Volume, MACD, RSI (14), KDJ (9,3,3).
- Quant panel: 8-indicator score, annualized volatility, max drawdown, return/volatility ratio, valuation metrics, and pivot support/resistance lines on the chart.
- Compare up to 3 symbols on a % scale, and draw horizontal price lines saved per symbol.
- Bar replay: step through history candle by candle or auto-play at 1x / 2x / 4x with a $100k practice account.
- Script Lab: write formulas (such as `(EMA(C, 12) + EMA(C, 26)) / 2`), plot them on the chart, backtest entry/exit rules, draw buy/sell markers, and scan cached watchlist data. Formulas run in a built-in parser, not `eval`.

### Portfolio and broker import
- Multiple accounts and currencies (`USD`, `CNY`, `EUR`, `JPY`, `HKD`, `GBP`), viewable together or per account.
- Compare returns against S&P 500, NASDAQ, SSE Composite, Hang Seng or Nikkei 225, with alpha, volatility, max drawdown and HHI concentration.
- Allocation by holding, market or currency, rebalancing calculator (equal weight or custom targets), correlation matrix and a trade journal.
- Statement import: CSV, TSV, XLS or clipboard tables with automatic `UTF-8` / `GB18030` / `GBK` detection (including Chinese HTML-table `.xls` exports).
- Read-only broker sync: IBKR Flex Query, Alpaca, or a local `127.0.0.1` bridge (MiniQMT / Futu OpenD).
- Report export: save a portfolio review as Markdown, CSV or a summary PNG (with amounts hidden when privacy mode is on).

### Data sources, cache and alerts
- Built-in feeds: Eastmoney, Tencent and Yahoo Finance. Smart Select (`智能选择（含自定义API）`) picks a source per market, switches to backups when one fails, and shows whether bars are `QFQ` (forward-adjusted, including Yahoo `adjclose` alignment), `ADJ` or `RAW`.
- Custom Stock API: add up to 3 of your own (Twelve Data, Finnhub, Alpha Vantage, Polygon.io, or a custom REST URL) under Settings → Custom Stock API. Keys are encrypted. If a plan only provides live quotes (such as Finnhub free), history is filled from built-in feeds.
- Local history cache under `<dataDir>/market-cache/` with separate expiry times for daily/weekly/monthly and intraday data. `Ctrl + R` skips the cache.
- Price alerts: trigger on target price or daily `%` change, fire once or repeat daily (quiet until the next day), and send desktop notifications when running in the tray.
- Mentions spike (optional, off by default): under Settings → Mentions spike, add a key from the AssetFeed API. Once a day, watchlist US stocks and crypto are checked, and a desktop notification appears when the last full UTC day has at least 20 mentions and at least 2x the average of the 7 days before. Days without data count as unknown, not zero. The main window does not change. A manual `Check now` button is also available.

### Desktop features
- First-launch guided tour (replay anytime from Preferences or `Ctrl + K`).
- Floating mini-widget (`Alt + Shift + M`): always-on-top ticker capsule or small watchlist with adjustable opacity.
- Tray mode: closing the window can minimize the app to the system tray so alerts keep running; can also start minimized in the tray and hide/show the window with `Alt + Shift + S`.
- Choose where your data is stored; export chart PNGs, OHLCV CSVs or JSON backups.
- 10 languages (`EN`, `简体中文`, `繁體中文`, `日本語`, `한국어`, `DE`, `FR`, `ES`, `PT`, `RU`), 10 themes, light/dark/system mode, 3 glass levels, accent colors, and red-up or green-up colors.

---

## Security and privacy

- No LuminaStock server. Quotes and headlines are fetched directly from your device (through Electron's `net.fetch`, so system proxies and VPNs apply). The main window and the mini-widget run with Chromium `sandbox: true` and `contextIsolation: true`.
- API keys and broker tokens are encrypted with Electron `safeStorage` (Windows DPAPI, macOS Keychain, Linux keyring) and hidden in the UI. On Linux setups without a secret service, a `.luminastock-keystore` file with `0600` permissions is kept inside `userData` and is not copied when you move your data folder.
- Remote custom API and AI endpoints must use `https://`. Plain `http://` is only accepted for `localhost`, `127.0.0.1` and `::1`.
- The optional Mentions spike check is the one feature that talks to a fixed host (`api.assetfeed.com`, HTTPS only). It sends your own key and the ticker symbol, nothing else, at most once a day.
- Broker connections are read-only. The app never stores trading passwords or places orders.
- The updater downloads only from GitHub Releases over HTTPS and verifies the SHA-512 in `latest*.yml` before installing. Releases also include `SHA256SUMS.txt` for manual checks.

---

## Screenshots

### Guided tour
![Guided tour](docs/screenshots/11-spotlight-guided-tour.png)

### Quant panel and Script Lab
![Quant panel and pivot levels](docs/screenshots/07-quant-analysis-sr.png)
![Formula overlay and backtest](docs/screenshots/13-script-lab-backtest.png)

### Split charts
![4-split workspace](docs/screenshots/08-quad-split-workspace.png)

### Portfolio and broker import
![Portfolio overview](docs/screenshots/09-portfolio-xray-analytics.png)
![Broker import](docs/screenshots/10-broker-sync-importer.png)

### Replay, heatmap and multi-currency portfolio
![Bar replay](docs/screenshots/02-bar-replay-simulator.png)
![Market heatmap](docs/screenshots/03-market-heatmap-dark.png)
![Multi-currency portfolio](docs/screenshots/04-multicurrency-portfolio.png)

### Custom API and local cache
![Custom API and cache](docs/screenshots/12-custom-api-and-cache.png)

### Settings, themes and mini-widget
![Settings and themes](docs/screenshots/05-settings-background-zh.png)
![Mini-widget](docs/screenshots/06-floating-mini-widget.png)

---

## Keyboard shortcuts

| Shortcut | Action | 说明 |
| :--- | :--- | :--- |
| `Ctrl + K` | Search (type `>` for commands) | 搜索股票，输入 `>` 打开命令面板 |
| `Ctrl + B` | Show / hide the watchlist sidebar | 展开或收起左侧自选栏 |
| `Ctrl + D` | Add / remove the current symbol from the watchlist | 收藏或取消收藏当前股票 |
| `Ctrl + R` | Refresh quotes, chart and news | 刷新行情、图表和新闻 |
| `Alt + Shift + S` | Boss key (show / hide the window) | 老板键，显示或隐藏主窗口 |
| `Alt + Shift + M` | Show / hide the mini-widget | 开关桌面悬浮小组件 |

---

## Download and build

### Prebuilt binaries (Windows, macOS, Linux)
- macOS Homebrew (once the tap `6m44yq5zq8-create/homebrew-tap` is published from [`packaging/homebrew-tap/`](packaging/homebrew-tap/)):
  ```bash
  brew install --cask 6m44yq5zq8-create/tap/luminastock --no-quarantine
  ```
- Direct download from [GitHub Releases](https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest) (check files against `SHA256SUMS.txt`):
  - Windows (x64): run `LuminaStock-Setup-x.y.z.exe`.
  - macOS (Apple Silicon arm64 or Intel x64): open `LuminaStock-x.y.z-mac-<arch>.dmg` and drag LuminaStock into Applications. Unsigned builds may be blocked by Gatekeeper on first launch: right-click the app and choose Open, or run `xattr -cr /Applications/LuminaStock.app`.
  - Linux (x64 / arm64):
    - AppImage: `chmod +x LuminaStock-x.y.z-linux-<arch>.AppImage && ./LuminaStock-x.y.z-linux-<arch>.AppImage`
    - Debian / Ubuntu: `sudo dpkg -i LuminaStock-x.y.z-linux-<arch>.deb`

### Run from source
Needs Node.js 20+ and npm:
```bash
git clone https://github.com/6m44yq5zq8-create/LuminaStock.git
cd LuminaStock
npm install
npm start
```

### Build installers locally
```bash
npm run dist:win     # Windows NSIS installer -> release/LuminaStock-Setup-<ver>.exe
npm run dist:mac     # macOS DMG + ZIP (run on macOS) -> release/LuminaStock-<ver>-mac-<arch>.*
npm run dist:linux   # Linux AppImage + DEB (run on Linux) -> release/LuminaStock-<ver>-linux-<arch>.*
```

### Releasing
Pushing a `v*` tag runs [`.github/workflows/release.yml`](.github/workflows/release.yml). It syncs `package.json`, builds Windows, macOS (arm64 and x64) and Linux (x64 and arm64) packages, publishes the update manifests (`latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `latest-linux-arm64.yml`) and generates `SHA256SUMS.txt`:
```bash
git tag v1.4.4
git push origin v1.4.4
```

---

## Project structure

```text
├── .github/workflows/   # CI on 3 OSes (lint, tsc, tests, audit) and the release workflow
├── build/               # Icons (.png / .icns / .ico, macOS tray template)
├── docs/                # Screenshots and release notes
├── electron/            # Main process: data feeds, windows, logger, safeStorage, updater, AI client
├── shared/              # Types and symbol normalizer shared by main and renderer
├── scripts/             # Electron bundler, lint checks, test runner, checksum generator
├── tests/               # Unit tests: financial math, statement parsing, backtests, security, source routing
└── src/                 # React UI: charts, quant panel, Script Lab, portfolio view, translations
```

---

## Contributing, security and license
- Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
- Security and local storage notes are in [SECURITY.md](SECURITY.md).
- Released under the [MIT License](LICENSE). Quotes and news come from public web endpoints and are for personal information and learning only, not investment advice.
- Community: [LINUX DO](https://linux.do) — 欢迎在 LINUX DO 社区交流与反馈