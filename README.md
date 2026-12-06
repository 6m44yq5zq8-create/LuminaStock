<div align="center">
  <img src="build/icon.png" width="96" height="96" alt="LuminaStock Icon" />
  <h1>LuminaStock</h1>
  <p><strong>Zero-API-Key Global Stock Desktop Terminal — Liquid Glass UI, Multi-Chart Split View, Quant Engine, Portfolio X-Ray & Read-Only Broker Sync</strong></p>
  <p>免 API Key 全球多市场股票桌面终端 · 液态玻璃原生质感 · 2/4 窗专业分屏 · 组合归因透视与只读券商持仓同步 · 离线量化引擎 · K 线回放模拟</p>
  <p>
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
    <img src="https://img.shields.io/badge/Electron-35-47848F.svg" alt="Electron 35" />
    <img src="https://img.shields.io/badge/React-19-61DAFB.svg" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6.svg" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-0078D6.svg" alt="Windows x64" />
  </p>
</div>

---

## Why LuminaStock? / 核心竞争优势

Most open-source desktop stock viewers are either terminal-only TUIs, single-market wrappers, or require paid/rate-limited API keys. **LuminaStock** works out of the box with **zero API keys and zero registration**, combining institutional charting tools with native desktop ergonomics:

| Capability | Typical Open-Source Stock Viewers | **LuminaStock** |
| :--- | :---: | :---: |
| **API Key Required** | Usually AlphaVantage / Finnhub / Polygon key | **None (Free Dual-Engine: Yahoo Finance + Eastmoney)** |
| **Global Market Coverage** | US-only or CN-only | **US, UK, EU, JP, KR, TW, HK, CN (SSE/SZSE/BSE) + Global Indices** |
| **Chart Types & Multi-Pane** | Basic Line or Candlestick | **11 Mainstream Chart Types + 4 Overlays + 4 Multi-Pane Indicators** |
| **Multi-Chart Split Workspace** | Single chart (paid paywall elsewhere) | **Free 2-Split & 4-Grid (`2×2`) Live Interactive Multi-Chart Workspace** |
| **Quantitative Technical Analysis** | External scripts or paid scanners | **Zero-Dependency Local Quant Engine (8-Indicator Consensus Gauge, Risk/Drawdown, 1-Click Pivot S/R Lines)** |
| **Custom Price Drawings** | Not persisted or missing | **Interactive Click-to-Plot Horizontal Reference Lines (Auto-Saved per Ticker)** |
| **Historical Bar Replay & Paper Trading** | Paid TradingView tier only | **Built-in Zero-Lookahead Bar Replay + \$100k Paper-Trading Simulator** |
| **Global Market Session Clock** | Static or missing | **DST-Accurate Live Exchange Open/Closed Badges & Local Exchange Clocks** |
| **Floating Desktop Mini-Widget** | Separate menu-bar utility | **Translucent Always-on-Top Capsule & List Widget (`Alt+Shift+M`)** |
| **Multi-Currency Portfolio FX** | Single currency | **Live FX Conversion across `USD`, `CNY`, `EUR`, `JPY`, `HKD`, `GBP`** |
| **Portfolio X-Ray & Attribution** | Total value list or self-hosted server | **Native Benchmark Equity Curve, Alpha, Vol, Max Drawdown, HHI Risk, Correlation Matrix, Rebalancer & Trade Journal** |
| **Broker Sync & Statement Import** | Manual entry or risky password scraping | **Read-Only IBKR Flex / Alpaca / `127.0.0.1` Local Bridge (MiniQMT & Futu OpenD), OS DPAPI/Keychain (`safeStorage`), UTF-8 & GB18030 CSV/Clipboard** |
| **Network, Multi-Monitor & High-DPI** | Direct fetch / fixed large window | **Native System Proxy (`net.fetch`) + Multi-Monitor Safe Bounds + Responsive Half-Screen (`760×540`) & 150% DPI Adaptation** |
| **Silent Tray Daemon & Price Alerts** | Stops when window closes | **Main-Process Background Monitor + Native OS Notifications + Auto-Start** |
| **GitHub Auto-Updater** | Manual zip replacement | **One-Click In-App GitHub Releases Updater (`net.fetch` proxy + SHA-512 verification + CI workflow)** |
| **Privacy / Screenshot Mode** | Manual blurring | **1-Click Amount Masking (`••••••`) keeping `%` visible** |
| **Themes & Appearance** | Static Light or Dark | **Follow System / Light / Dark × 10 Minimalist & Colorful Glass Themes** |
| **Internationalization** | 1–2 languages | **10 Languages (`EN`, `简中`, `繁中`, `日本語`, `한국어`, `DE`, `FR`, `ES`, `PT`, `RU`)** |

---

## Screenshots / 界面预览

### 1. Minimalist Liquid Glass Terminal & Live Stock News
![Terminal Light](docs/screenshots/01-terminal-light.png)

### 2. Quantitative Technical Consensus, Auto Pivot S/R & Custom Price Lines (`量化技术分析与支撑阻力`)
Real-time 8-indicator consensus gauge, annualized volatility, max drawdown, classic Pivot `R2 / R1 / P / S1 / S2` chart plotting, and persistent custom drawn levels:
![Quant Analysis & Pivot S/R](docs/screenshots/07-quant-analysis-sr.png)

### 3. Free 2-Split & 4-Grid Multi-Chart Workspace (`免费多窗专业分屏监控`)
Monitor up to 4 live interactive charts simultaneously with independent timeframes, chart styles, and click-to-focus symbol routing:
![Quad Split Workspace](docs/screenshots/08-quad-split-workspace.png)

### 4. Historical K-Line Bar Replay & Paper-Trading Simulator (`K线回放与盲测模拟交易`)
Step or play through historical candles with zero indicator lookahead, place simulated trades, and track virtual equity on-chart:
![Bar Replay Simulator](docs/screenshots/02-bar-replay-simulator.png)

### 5. Global Market Heatmap (`全球市场热力矩阵`)
Sized proportionally by USD-normalized market cap and colored by daily `%` change:
![Market Heatmap](docs/screenshots/03-market-heatmap-dark.png)

### 6. Multi-Currency Portfolio Valuation (`实时汇率多币种净值折算`)
Automatically converts holdings across US, European, Japanese, Hong Kong, and Chinese equities into your chosen base currency (`USD` / `CNY` / `EUR` / `JPY` / `HKD` / `GBP`):
![Multi-Currency Portfolio](docs/screenshots/04-multicurrency-portfolio.png)

### 7. Silent Tray Background, Launch-at-Startup & 10 Themes (`后台静默驻留与十套主题`)
![Settings & Themes](docs/screenshots/05-settings-background-zh.png)

### 8. Institutional Portfolio X-Ray, Benchmark Alpha, Rebalancer & Correlation (`机构级组合透视与归因`)
Multi-account filtering, live benchmark comparison (`Alpha`, annualized volatility, max drawdown), `HHI` concentration risk, allocation donut, custom/equal-weight rebalancer, pairwise return correlation heatmap, and persistent trade journal:
![Portfolio X-Ray Analytics](docs/screenshots/09-portfolio-xray-analytics.png)

### 9. Read-Only Broker Sync & Universal Statement Importer (`只读券商持仓同步与多编码对账单导入`)
Read-only OS-encrypted connectors (`IBKR Flex Query`, `Alpaca`, `127.0.0.1` Local Bridge for `MiniQMT / Futu OpenD`) alongside instant UTF-8 & GB18030/GBK CSV/TSV/clipboard import:
![Broker Sync & Importer](docs/screenshots/10-broker-sync-importer.png)

---

## Feature Highlights / 功能一览

- **11 Financial Chart Styles**: Candlestick, Hollow Candlestick, Heikin-Ashi, OHLC Bars, HLC Band, Area, Line, Smooth Curve, Baseline, Step Line, Columns — powered by TradingView `lightweight-charts` v5.
- **Free 2-Split & 4-Grid Multi-Chart Workspace**: Compare up to 4 live stocks side-by-side with independent timeframes (`1D / 5D / 1M / 3M / 1Y`), chart styles, click-to-focus pane selection, and 1-click maximize back to single view.
- **Deterministic Quant Technical Engine**: Instant local computation of 8 technical signals (`MA 5/20`, `Price/MA60`, `EMA 12/26`, `RSI(14)`, `MACD`, `KDJ`, `BOLL %B`, `Volume Ratio`), semicircular consensus gauge, annualized volatility, max drawdown, return/vol ratio, and 1-click Pivot `S2 / S1 / P / R1 / R2` chart plotting.
- **Interactive Persistent Price Drawings**: Click the Draw Line tool and click anywhere on the chart to pin and persist custom horizontal support/resistance/breakout reference levels per ticker.
- **Live Global Exchange Session Clock**: Real-time DST-accurate Open/Closed status dots and local exchange clocks across US, UK, EU, JP, KR, TW, HK, and CN markets.
- **Technical Overlays & Multi-Pane Indicators**: `MA (5/10/20/60)`, `EMA (12/26)`, `Bollinger Bands (20,2)`, `VWAP`, plus resizable sub-panes for `Volume`, `MACD`, `RSI (14)`, and `KDJ (9,3,3)`.
- **Multi-Stock Normalized `%` Comparison**: Overlay up to 3 global tickers or indices on a unified percentage return scale.
- **Bar Replay & Paper Trading**: Scrub back in history, play at `1x / 2x / 4x` or step `+1 Bar`, execute simulated entries/exits, and benchmark your strategy.
- **Institutional Portfolio X-Ray**: Filter across `All Accounts` or individual broker accounts with real-time `USD / CNY / EUR / JPY / HKD / GBP` FX valuation, live benchmark equity curve comparison (`Alpha`, annualized volatility, max drawdown), `HHI` concentration diagnostics, Holding/Market/Currency donut breakdown, Equal-Weight & custom-target **Rebalancer**, pairwise **Correlation Matrix**, and persistent **Trade Journal**.
- **Read-Only Broker Sync & Universal Importer (OS-Encrypted)**: Optional read-only syncing via **IBKR Flex Query XML**, **Alpaca Markets**, or a **`127.0.0.1`-only Local Bridge** for local desktop gateways (**MiniQMT / Futu OpenD**). Credentials are encrypted locally on-device with OS Keychain / Windows DPAPI (`safeStorage`), or import UTF-8 & **GB18030 / GBK** `.csv / .tsv / .txt` broker statements and clipboard tables in one click.
- **Native Network & Display Adaptation**: Uses Chromium `net.fetch` in the Electron main process (automatically honoring OS system proxy / VPN / PAC rules), validates saved window bounds across multi-monitor setups, and adapts cleanly down to half-screen (`760×540`) and `150%` DPI laptop viewports with collapsible frosted glass slide-over drawers (`Ctrl + B`).
- **Floating Desktop Mini-Widget (`Alt+Shift+M`)**: Frameless translucent Liquid Glass widget with **Capsule** (auto-cycling single ticker) and **Mini Watchlist** modes plus adjustable stealth opacity (`100% / 82% / 62%`).
- **Silent System Tray Daemon & Native Price Alerts**: Closing the window minimizes silently to the system tray (configurable), continuing to monitor `≥ / ≤` price alerts in the Node main process with native OS notifications and live quotes in the tray right-click menu.
- **GitHub Releases Auto-Updater**: Non-blocking startup & on-demand update checker via Electron `net.fetch` (respecting system proxies), displaying release notes, live download progress (`MB/s`), `latest.yml` SHA-512 checksum verification (even for unsigned builds), and 1-click installer relaunch. Ready for automated builds via [`.github/workflows/release.yml`](.github/workflows/release.yml).
- **Command Palette & Global Hotkeys**:
  - `Ctrl + K`: Global stock search (type `>` for instant Command Palette)
  - `Ctrl + B`: Toggle collapsible Watchlist sidebar / slide-over drawer
  - `Ctrl + D`: Add / remove active symbol from Watchlist
  - `Ctrl + R`: Refresh quotes, chart & headlines
  - `Alt + Shift + S`: Global Boss-Key — summon or hide main window from anywhere
  - `Alt + Shift + M`: Global toggle for Floating Mini-Widget
- **Open Data Portability & Custom Storage Location**: Choose your own local folder for storing watchlists, holdings, drawings, alerts, and journals (with safe migration & restore-to-default), replay the **4-step Welcome Guide** anytime, export chart snapshots (`.png`) or OHLCV candles (`.csv`), and backup/restore all state via `.json`.

---

## Quick Start & Build / 本地开发与打包

### Prerequisites
- **Node.js** 20+ and **npm**

### Install & Run
```bash
npm install
npm start
```

### Build Windows Installer (`.exe`)
```bash
npm run dist
```
Generates the multi-language NSIS setup wizard at `release/LuminaStock-Setup-1.0.0.exe`, `release/latest.yml`, and portable unpacked build in `release/win-unpacked/`.

### Enable Automatic GitHub Releases & In-App Updates
1. Set your `owner` and `repo` in [`package.json`](package.json) under `build.publish` and in `OFFICIAL_GITHUB_REPO` inside [`electron/updaterService.ts`](electron/updaterService.ts).
2. Push a version tag (e.g. `git tag v1.0.1 && git push --tags`) — [`.github/workflows/release.yml`](.github/workflows/release.yml) automatically builds and publishes the NSIS `.exe` installer and `latest.yml` to GitHub Releases.

---

## Contributing & Security
- See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
- See [SECURITY.md](SECURITY.md) for local storage and read-only broker credential details.

## License
Released under the [MIT License](LICENSE). Market quotes and news are retrieved directly on the client device from public web endpoints for personal informational and educational use.
