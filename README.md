<div align="center">
  <img src="build/icon.png" width="96" height="96" alt="LuminaStock Icon" />
  <h1>LuminaStock</h1>
  <p><strong>Zero-Key Dual-Engine + Custom Stock API Desktop Terminal — Local Historical Cache, Liquid Glass UI, Multi-Chart Split View, Portfolio X-Ray & Read-Only Broker Sync</strong></p>
  <p>免费双引擎 + 自建/自有股票 API 桌面终端 · 本地历史数据缓存省额度 · 液态玻璃原生质感 · 多窗专业分屏 · 组合归因与只读券商同步</p>
  <p>
    <a href="https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest">
      <img src="https://img.shields.io/badge/Version-v1.3.0-0A84FF.svg" alt="LuminaStock v1.3.0" />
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
    <a href="#why-luminastock--核心竞争优势">Features</a> ·
    <a href="#screenshots--界面预览">Screenshots</a> ·
    <a href="#architecture--security--安全与架构设计">Security & Architecture</a> ·
    <a href="#keyboard-shortcuts--全局与常用快捷键">Shortcuts</a> ·
    <a href="#download--build--下载与构建">Download & Build</a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/luminastock-demo.gif" alt="LuminaStock 15s Walkthrough: 4-Split Charts, Resizable Sidebar, AST Formula Backtest & Privacy Mode" width="96%" />
</p>
<p align="center">
  <em>15s Walkthrough: 4-Split Workspace → Draggable Sidebar/Chart Ratio → AST Formula Overlay &amp; Backtest → Privacy Stealth Mode</em>
</p>

---

## Why LuminaStock? / 核心竞争优势

Most open-source stock tools force a trade-off: terminal-only CLIs without real charting, single-market scripts requiring paid API keys, or self-hosted portfolio trackers without live technical analysis. **LuminaStock** works out of the box on desktop with **zero API keys and zero account registration**:

| Capability | Typical Open-Source Stock Viewers | **LuminaStock v1.3.0** |
| :--- | :---: | :---: |
| **Market Data Feeds** | Single paid API key only OR brittle scraper | **3-Engine Smart Auto (`Eastmoney Multi-Host + Tencent Backup + Yahoo`) + Up to 3 Custom API Profiles (`Twelve Data / Finnhub Free / Alpha Vantage / Polygon / Custom REST`) with Priority Failover** |
| **Quota & Offline Resilience** | Re-fetches identical history on every click | **Per-Profile & Per-Provider Isolated Historical K-Line Cache (`Daily / Intraday TTL`, Offline Stale Fallback, `Ctrl+R` Live Force)** |
| **Global Market Coverage** | US-only or CN-only | **US, UK, EU, JP, KR, TW, HK, CN (`SSE/SZSE/BSE`) + Global Indices** |
| **Chart Types & Indicators** | Basic Line or Candlestick | **11 Chart Types + 4 Overlays + Custom Formula Line (`EMA/SMA/RSI/ATR`) + 4 Sub-Indicators** |
| **Multi-Chart Split Workspace** | Single chart (often paywalled elsewhere) | **Free 2-Split & 4-Grid (`2×2`) Live Interactive Multi-Chart Workspace** |
| **Quant, Valuation & Script Lab** | External scripts or paid screeners | **8-Indicator Consensus, Valuation & 52W Range Snapshot, Pivot S/R & Zero-Lookahead AST Strategy Backtester** |
| **Bar Replay & Simulation** | Paid tier only elsewhere | **Zero-Lookahead Bar Replay (`1x–4x` / `+1 Bar`) + \$100k Paper Simulator** |
| **Portfolio X-Ray** | Total value list or Docker server | **Benchmark Equity Curve (`Alpha`), `HHI` Risk, Rebalancer, Correlation Matrix & Journal** |
| **Broker Sync & Import** | Manual entry or risky UI password scraping | **Read-Only `IBKR Flex` / `Alpaca` / `127.0.0.1` Bridge + UTF-8 & `GB18030` CSV/XLS** |
| **Desktop Companion & Logs** | Window must stay open | **Theme-Synced Floating Mini-Widget (`Alt+Shift+M`), Tray Alerts, Boss-Key (`Alt+Shift+S`), 5-Step Tour & 1-Click Secret-Redacted Diagnostic Export** |
| **Security & Integrity** | Unsandboxed renderers / plain HTTP endpoints | **Chromium `sandbox: true`, Remote `HTTPS`-Only Enforcement, Isolated `userData` Keystore & Release `SHA256SUMS.txt`** |
| **Data Ownership & Updates** | Fixed AppData / manual zip replacement | **Relocatable Local Storage Folder + Receipt-Verified GitHub Releases Auto-Updater (`Win / macOS / Linux`)** |
| **Themes & Localization** | Static dark/light in 1–2 languages | **10 Minimal & Soft-Tint Glass Themes (`System / Light / Dark`) × 10 Languages** |

> **What's New in v1.3.0** · See [CHANGELOG.md](CHANGELOG.md) and [docs/RELEASE_NOTES_v1.2.3.md](docs/RELEASE_NOTES_v1.2.3.md):
> - **Multi-Profile Custom Stock API (Up to 3 Configurations) & Priority Failover**: Add, name, pause/enable, delete, and reorder up to 3 encrypted Custom API profiles (`Twelve Data`, `Finnhub`, `Alpha Vantage`, `Polygon.io`, `Custom REST`) with automatic v1 migration, per-profile circuit breakers & isolated history cache buckets, and seamless failover across backup endpoints in both Smart Auto and Custom API modes.
> - **Smart Auto Routing Hardening**: Isolated single-symbol `not-found` misses from provider cooldowns, added 10-minute failure decay and 5-minute latency recency self-healing, prioritized Yahoo intraday candles over daily-only Tencent on `5D/15m/1H`, skipped non-REST custom APIs for index tickers, decoupled Eastmoney valuation enrichment, and added 10-minute in-memory sparkline caching with single-probe Yahoo recovery.
> - **Includes v1.2.3 Responsive Windowing & Draggable Sidebar/Chart Splitter**: Drag the vertical glass splitter between the left Watchlist and Chart workspace (`188px–460px`, double-click reset, `ArrowLeft`/`ArrowRight`), `680×500` minimum window bounds across Windows Snap, macOS Split View, and Linux tiling WMs, plus container-width adaptive layouts.
> - **Includes All v1.2.2 Security & Resilience Upgrades**: Chromium `sandbox: true`, isolated Linux `.luminastock-keystore`, HTTPS-only remote APIs, multi-host Eastmoney + native Tencent Finance failover, per-provider v2 history cache, AST Script Lab, and `SHA256SUMS.txt`.

---

## Feature Highlights / 核心功能一览

### 1. Charting, Quant Engine & Bar Replay
- **11 Mainstream Chart Styles**: Candlestick, Hollow Candlestick, Heikin-Ashi, OHLC Bars, HLC Band, Area, Line, Smooth Curve, Baseline, Step Line, and Columns — powered by TradingView `lightweight-charts` v5.
- **Free 2-Split & 4-Grid (`2×2`) Workspace**: Track multiple symbols or timeframes simultaneously with independent chart controls and 1-click pane expansion.
- **Technical Overlays & Sub-Panes**: `MA (5/10/20/60)`, `EMA (12/26)`, `Bollinger Bands (20,2)`, `VWAP`, plus `Volume`, `MACD`, `RSI (14)`, and `KDJ (9,3,3)` sub-panes.
- **Local Quantitative Engine**: Instant 8-signal consensus gauge, annualized volatility, maximum drawdown, return/volatility ratio, and 1-click classic Pivot `S2 / S1 / P / R1 / R2` lines.
- **Multi-Stock Normalized `%` Comparison & Persistent Drawings**: Overlay up to 3 global stocks or indices on one percentage axis, and plot persistent horizontal price levels per ticker.
- **Zero-Lookahead Bar Replay**: Step candle by candle or auto-play (`1x / 2x / 4x`) with a built-in virtual simulator.

### 2. Portfolio X-Ray & Read-Only Broker Sync
- **Multi-Account Multi-Currency X-Ray**: Filter across `All Accounts` or individual brokerage accounts with live FX valuation (`USD`, `CNY`, `EUR`, `JPY`, `HKD`, `GBP`).
- **Benchmark Attribution & Risk Diagnostics**: Compare portfolio returns directly against S&P 500, NASDAQ, SSE Comp, Hang Seng, or Nikkei 225 to measure `Alpha`, annualized volatility, max drawdown, and Herfindahl–Hirschman (`HHI`) concentration risk.
- **Interactive Allocation Donut, Rebalancer & Correlation Matrix**: Break down weight by Holding, Market, or Currency; generate Equal-Weight or custom-target `Buy / Sell / Hold` share adjustments; inspect pairwise return correlations; and log notes in a persistent **Trade Journal**.
- **Universal Statement Importer (`CSV / TSV / XLS / Clipboard`)**: Auto-decodes `UTF-8` and `GB18030 / GBK` broker exports (including legacy Chinese HTML `<table>` `.xls` files), supports drag-and-drop and 1-click clipboard paste, recognizes multilingual column aliases, and normalizes US / HK / CN / JP / EU / UK symbols.
- **Read-Only Broker Connectors**: Connect `IBKR Flex Query` (XML), `Alpaca` (`/v2/positions`), or a strict `127.0.0.1` loopback gateway (`MiniQMT / Futu OpenD`).

### 3. Bring-Your-Own Stock API, Hybrid Fusion & Local Historical Cache (`v1.2.0`)
- **Custom Market Data Adapters & Zero-Config Quote-Only Detection**: Enter your own API key or custom REST gateway in **Settings → Custom Stock API** (`Twelve Data`, `Finnhub`, `Alpha Vantage`, `Polygon.io`, and `Custom REST` supporting OHLCV arrays, Yahoo v8 JSON, and Tushare `fields/items`). Quote-only tiers such as **Finnhub Free** or intraday-restricted keys are auto-detected on the fly — live quotes pull from your API and seamlessly fuse with cached or built-in K-lines (`Hybrid Fusion`) with zero wasted `403` calls or manual toggles.
- **Smart Auto Market & Cooldown Routing**: **Smart Auto (`智能自动`)** automatically combines configured custom APIs with market-best built-in feeds (`Eastmoney` for CN/HK, `Yahoo` / custom for US/Global), tracks rolling EMA latency and error cooldowns (`429` rate limit / network timeout backoff), and displays live node health directly in Settings.
- **Local Historical Data Cache (Quota Saver)**: Toggleable disk cache under `<dataDir>/market-cache/` with independent TTL controls for Daily/Weekly/Monthly (`6h / 24h / 3d / 7d / 30d`) vs Intraday (`Always Live / 2m / 5m / 15m`), saved-API-request counter, stale offline recovery, and instant `Ctrl + R` live bypass.

### 4. Desktop Companion, Guided Tour & Customization
- **5-Step Interactive Spotlight Tour**: Highlights live toolbar & workspace regions in place on first launch (with interactive language, color, currency, data folder, and theme toggles; replayable anytime via Preferences or `Ctrl + K`).
- **Theme-Synced Floating Mini-Widget (`Alt + Shift + M`)**: Always-on-top translucent **Capsule** (`Ctrl + Wheel` or `‹ ›` manual ticker flip, pause-on-hover) & **Mini Watchlist** widget that mirrors all 10 app themes, glass density, accent color, and real-time favorites changes with adjustable opacity (`100% / 82% / 62%`).
- **Silent Tray Daemon & Background Alerts**: Optionally minimizes to the system tray when closed, evaluating `≥ / ≤` price alerts in the background with native desktop notifications and quick tray quotes.
- **Relocatable Local Data Directory & Backups**: Choose and migrate your local JSON data directory directly from Preferences (or restore default), export chart snapshots (`.png`), OHLCV series (`.csv`), or full `.json` backups.
- **10 Languages & 10 Glass Themes**: Supports `EN`, `简中`, `繁中`, `日本語`, `한국어`, `DE`, `FR`, `ES`, `PT`, `RU`, `System / Light / Dark`, 3 glass densities (`Clear / Balanced / Frosted`), custom accent colors, and `Red-Up / Green-Up` market conventions.

---

## Architecture & Security / 安全与架构设计

LuminaStock follows a **local-first, zero-telemetry, sandboxed, read-only** design:
- **Zero Cloud Relay & Renderer Sandboxing**: Quotes and headlines are fetched directly from user devices via Electron's `net.fetch` (automatically honoring OS system proxies, VPNs, and PAC rules), while both the main window and floating mini-widget run with Chromium `sandbox: true` and `contextIsolation: true`.
- **OS-Level Credential & Keystore Isolation**: API keys and tokens entered for custom feeds or read-only broker sync are encrypted on disk using Electron `safeStorage` (**Windows DPAPI** / **macOS Keychain** / Linux Keyring) and masked in the renderer. On minimal Linux compositors without a secret service, `.luminastock-keystore` is strictly locked (`0o600`) inside `userData` — never copied if you relocate your data folder.
- **HTTPS-Only Remote APIs & Zero `eval`**: Custom stock API endpoints strictly require `https://` for any non-loopback host (`http://` is permitted only for local `localhost` / `127.0.0.1` / `::1` bridges), and the Formula & Strategy Script Lab runs via a pure zero-`eval` AST evaluator.
- **No Trade Permissions & No UI Hooking**: Designed strictly around official read-only reporting endpoints, strict `127.0.0.1` loopback bridges, and exported statement parsing — never storing trading passwords or automating order execution.
- **Receipt-Verified Updater & `SHA256SUMS.txt`**: Queries GitHub Releases (`6m44yq5zq8-create/LuminaStock`), enforces HTTPS download origins, verifies `latest*.yml` SHA-512 checksums before launching updates, and ships full `SHA256SUMS.txt` release digests for manual verification.

---

## Screenshots / 界面预览

### Interactive 5-Step Spotlight Onboarding Tour (`聚光灯实时引导教程`)
Highlights live workspace sections one by one with a gliding pointer card and instant preference switches:
![Spotlight Guided Tour](docs/screenshots/11-spotlight-guided-tour.png)

### Quantitative Technical Consensus, Auto Pivot S/R & AST Script Lab (`量化共识、支撑阻力与公式回测`)
![Quant Analysis & Pivot S/R](docs/screenshots/07-quant-analysis-sr.png)
![AST Formula Overlay & Strategy Backtest](docs/screenshots/13-script-lab-backtest.png)

### Free 2-Split & 4-Grid Multi-Chart Workspace (`免费多窗专业分屏监控`)
![Quad Split Workspace](docs/screenshots/08-quad-split-workspace.png)

### Institutional Portfolio X-Ray & Broker Sync (`组合归因透视与只读券商导入`)
![Portfolio X-Ray Analytics](docs/screenshots/09-portfolio-xray-analytics.png)
![Broker Sync & Importer](docs/screenshots/10-broker-sync-importer.png)

### Historical Bar Replay, Market Heatmap & Multi-Currency FX (`K线回放、热力矩阵与汇率折算`)
![Bar Replay Simulator](docs/screenshots/02-bar-replay-simulator.png)
![Market Heatmap](docs/screenshots/03-market-heatmap-dark.png)
![Multi-Currency Portfolio](docs/screenshots/04-multicurrency-portfolio.png)

### Custom Stock API & Local Historical Cache (`自定义股票 API 与本地历史缓存`)
![Custom Stock API and Cache](docs/screenshots/12-custom-api-and-cache.png)

### Settings, Themes & Floating Mini-Widget (`主题、自定义存储目录与桌面迷你胶囊`)
![Settings & Themes](docs/screenshots/05-settings-background-zh.png)
![Floating Mini Widget](docs/screenshots/06-floating-mini-widget.png)

---

## Keyboard Shortcuts / 全局与常用快捷键

| Shortcut | Action | 说明 |
| :--- | :--- | :--- |
| `Ctrl + K` | Focus Global Search (type `>` for Commands) | 全局股票搜索（输入 `>` 进入命令面板） |
| `Ctrl + B` | Toggle Watchlist Sidebar / Drawer | 展开或收起左侧自选股栏 |
| `Ctrl + D` | Toggle Active Stock in Watchlist | 收藏 / 取消收藏当前标的 |
| `Ctrl + R` | Refresh Quotes, Chart & Headlines | 刷新当前行情、图表与新闻 |
| `Alt + Shift + S` | Global Boss-Key (Show / Hide Window) | 全局老板键（快速呼出 / 隐藏主窗口） |
| `Alt + Shift + M` | Toggle Floating Mini-Widget | 开启或关闭桌面置顶悬浮组件 |

---

## Download & Build / 下载与构建

### Install Prebuilt Binaries (Windows · macOS · Linux)
- **macOS Homebrew Cask** *(once tap `6m44yq5zq8-create/homebrew-tap` is pushed from [`packaging/homebrew-tap/`](packaging/homebrew-tap/))*:
  ```bash
  brew install --cask 6m44yq5zq8-create/tap/luminastock --no-quarantine
  ```
- **Direct Download** from **[GitHub Releases](https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest)** *(verified via `SHA256SUMS.txt`)*:
  - **Windows (`x64`)**: Run `LuminaStock-Setup-x.y.z.exe`.
  - **macOS (`arm64` Apple Silicon / `x64` Intel)**: Open `LuminaStock-x.y.z-mac-<arch>.dmg` and drag **LuminaStock** into **Applications**. *(First launch for unsigned/ad-hoc builds: if Gatekeeper warns about an unidentified developer, right-click the app → Open, or run `xattr -cr /Applications/LuminaStock.app`.)*
  - **Linux (`x64` / `arm64`)**:
    - **AppImage**: `chmod +x LuminaStock-x.y.z-linux-<arch>.AppImage && ./LuminaStock-x.y.z-linux-<arch>.AppImage`
    - **Debian / Ubuntu (`.deb`)**: `sudo dpkg -i LuminaStock-x.y.z-linux-<arch>.deb`

### Local Development
Requires **Node.js 20+** and **npm**:
```bash
git clone https://github.com/6m44yq5zq8-create/LuminaStock.git
cd LuminaStock
npm install
npm start
```

### Package Native Installers Locally
```bash
npm run dist:win     # Windows NSIS installer -> release/LuminaStock-Setup-<ver>.exe
npm run dist:mac     # macOS DMG + ZIP (run on macOS) -> release/LuminaStock-<ver>-mac-<arch>.*
npm run dist:linux   # Linux AppImage + DEB (run on Linux) -> release/LuminaStock-<ver>-linux-<arch>.*
```

### Publish Multi-Platform Releases (CI/CD)
Pre-configured for [`6m44yq5zq8-create/LuminaStock`](https://github.com/6m44yq5zq8-create/LuminaStock) via [`.github/workflows/release.yml`](.github/workflows/release.yml): pushing a `v*` tag automatically synchronizes `package.json`, builds Windows (`nsis`), macOS (`dmg`/`zip` arm64 & x64), and Linux (`AppImage`/`deb` x64 & arm64) in parallel, publishes platform manifests (`latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `latest-linux-arm64.yml`), and generates `SHA256SUMS.txt`:
```bash
git tag v1.3.0
git push origin v1.3.0
```

---

## Project Structure / 项目结构

```text
├── .github/workflows/       # 3-OS CI checks (lint, tsc, unit tests, audit) & Release workflow + SHA256SUMS
├── build/                   # Cross-platform icons (.png 512px / .icns / .ico / macOS trayTemplate)
├── docs/                    # Screenshots & version release notes (including SHA-256 verification guides)
├── electron/                # Main process: 3-engine feeds (Eastmoney/Tencent/Yahoo), sandboxed windows, rolling logger, safeStorage, updater
├── shared/                  # Shared TypeScript contracts & multi-market symbol normalizer
├── scripts/                 # Electron esbuild bundler, static security/i18n linter, test runner & SHA-256 checksum generator
├── tests/                   # Automated unit tests for financial math, CSV/GBK parsing, AST backtesting, security & source routing
└── src/                     # React 19 UI: Liquid Glass components, charts, quant & script lab, Portfolio X-Ray & 10-lang i18n
```

---

## Contributing, Security & License
- Bug reports, feature ideas, and PRs are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
- Security and local storage architecture notes are documented in [SECURITY.md](SECURITY.md).
- Released under the [MIT License](LICENSE). Market quotes and news are retrieved directly on the client device from public web endpoints strictly for personal informational and educational purposes.
