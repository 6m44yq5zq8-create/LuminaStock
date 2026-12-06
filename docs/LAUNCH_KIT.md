# LuminaStock 7-Day Launch & Growth Kit

> Structured 7-day rollout plan: **Tonight Setup → Days 1–3 Chinese Dev/Quant Communities → Days 4–7 Global & Curated Lists**.

---

## Tonight (30 min Setup Checklist)

### 1. GitHub Repository About & Topics (`Settings / About → Edit`)
- **Description**:
  `Local-first Liquid Glass stock terminal: 4-split charts, custom API fusion, AST backtester & portfolio X-ray`
- **Website**:
  `https://github.com/6m44yq5zq8-create/LuminaStock/releases/latest`
- **Topics**:
  `electron` `react` `typescript` `stock-market` `tradingview` `quantitative-finance` `portfolio-tracker` `desktop-app` `lightweight-charts`

### 2. README Top Demo GIF
- Embedded `docs/screenshots/luminastock-demo.gif` at the top of `README.md` showing: **4-Split Charts → Resizable Sidebar Splitter Drag → AST Formula Overlay & Backtest → Privacy Mode**.

### 3. Push Homebrew Tap (`6m44yq5zq8-create/homebrew-tap`)
Create a public repository named `homebrew-tap` on GitHub, then push `packaging/homebrew-tap/`:
```bash
cd packaging/homebrew-tap
git init
git add .
git commit -m "feat: add LuminaStock v1.2.3 Homebrew Cask"
git branch -M main
git remote add origin https://github.com/6m44yq5zq8-create/homebrew-tap.git
git push -u origin main
```
Users can then install on macOS via:
```bash
brew install --cask 6m44yq5zq8-create/tap/luminastock --no-quarantine
```

---

## Day 1 — V2EX「分享创造」+ 少数派（工作日上午 10:00）

- **标题**：
  `做了一个跨市场本地桌面看盘终端 LuminaStock（Win/Mac/Linux · 免费4分屏 + K线回放 + AST回测）`
- **推荐配图（直接用仓库内高清图）**：
  1. `docs/screenshots/08-quad-split-workspace.png`（液态玻璃 4 分屏）
  2. `docs/screenshots/09-portfolio-xray-analytics.png`（组合透视与归因）
  3. `docs/screenshots/13-script-lab-backtest.png`（自定义公式叠加 & 无前视 AST 回测）
- **正文文案**：
  > 平时同时看美股、港股和 A 股，一直找不到顺手的桌面工具：网页端看盘软件动不动弹广告、多屏和 K 线回放锁进付费墙，自己写的终端脚本又缺少直观图表。
  >
  > 于是花时间做了一个纯本地运行的开源桌面端 **LuminaStock**（Electron + React + TradingView lightweight-charts，MIT 协议完全免费、无后台遥测、不上传任何持仓和密钥）：
  >
  > - **开箱即用多引擎切换**：内置东财多节点 + 腾讯财经 + Yahoo 自动容灾；也支持自己填 Finnhub Free / Twelve Data / Alpha Vantage / 自定义 REST API，以及本地磁盘 K 线缓存省额度。
  > - **看盘与分屏体验**：11 种图表样式、自由 2 分屏 / 4 分屏、左栏与图表比例可拖拽调节、K 线逐根回放 + 10w 虚拟撮合练习。
  > - **量化与脚本实验**：本地 8 指标共振打分、1 键枢轴支撑阻力、PE/52周分位快照，以及无 `eval` 的安全 AST 公式叠加与无前视偏差策略回测。
  > - **桌面摸鱼与隐私**：支持随主程序自动换肤的桌面迷你小窗（`Alt+Shift+M` / `⌥⇧M`）、老板键秒切隐私隐藏、以及自选/持仓与盘中预警托盘提醒。
  >
  > **诚实说明（关于签名提示）**：目前还是纯个人开源项目，尚未购买 Windows/macOS 商业签名证书。Release 页随安装包附带了 `SHA256SUMS.txt` 供核验；macOS 首次打开如遇未知开发者提示，可用 Homebrew 加 `--no-quarantine` 安装，或右键 **LuminaStock.app → 打开** / 执行 `xattr -cr /Applications/LuminaStock.app`。
  >
  > 仓库地址：https://github.com/6m44yq5zq8-create/LuminaStock  
  > 欢迎大家提 Issue 吐槽界面细节、券商 CSV 账单格式兼容或直接反馈 Bug，这两天优先快速响应修版！

---

## Day 2 — 小红书 + B 站（视觉冲击 + 免费平替）

### B 站 45 秒极简分镜脚本
- `00:00–00:08`：全屏展示 `4 分屏` 液态玻璃界面（美股/港股/A股同框实时跳动）——配字：**“不要订阅费，全开源的跨市场桌面看盘终端”**
- `00:08–00:18`：拖动自选栏中间玻璃分隔条变窄/变宽，切换 2 分屏 → 单图 ——配字：**“窗口尺寸自适应 + 侧栏比例随心拖拽”**
- `00:18–00:32`：打开右侧「公式与回测」，输入 `EMA(CLOSE, 21)` 叠加主图 + 运行双均线策略回测 ——配字：**“内置安全 AST 公式叠加 + 策略回测 + K 线回放”**
- `00:32–00:45`：打开桌面悬浮迷你小窗 + 点击隐私隐藏金额 ——配字：**“Win/Mac/Linux 三端开源（MIT），GitHub 搜 LuminaStock”**

### 小红书图文文案（正文不放外部外链防限流）
- **标题**：`Mac/Win 免费平替 TradingView？0 订阅费本地看美股港股A股`
- **配图顺序**：`01-terminal-light.png` → `08-quad-split-workspace.png` → `13-script-lab-backtest.png` → `06-floating-mini-widget.png` → `09-portfolio-xray-analytics.png`
- **正文**：
  > 自己撸了一个纯本地运行的跨市场桌面看盘终端 **LuminaStock**，Windows / macOS / Linux 都能直接装 ✨
  >
  > ✅ 完全开源免费（MIT 协议），无广告无订阅墙
  > ✅ 美股、港股、A股、日韩欧全市场，内置免费多源自动切换，也支持接入你自己的股票 API + 本地缓存省额度
  > ✅ 免费 4 分屏 + 11 种图表 + K线回放训练 + 自定义公式回测
  > ✅ 液态玻璃随系统明暗切换 + 桌面悬浮看盘小窗（摸鱼刚需）
  > ✅ 所有自选、持仓、密钥 100% 加密保存在本地，不传云端
  >
  > ❗ 个人开源尚未买商业签名，Mac 首次安装如果拦截，用 `brew --no-quarantine` 或右键「打开」即可放行～
  >
  > **获取方式放在评论区第一条！**
  > `#开源项目 #程序员日常 #桌面软件 #看盘软件 #美股 #港股 #效率神器 #Mac软件推荐`
- **评论区置顶引导**：
  `GitHub 搜仓库名：6m44yq5zq8-create/LuminaStock（Releases 页直接下载 Win 安装包 / Mac DMG / Linux AppImage，附带 SHA256 校验值）`

---

## Day 3 — 雪球 / 集思录（多账户归因 + 本地隐私实战）

- **标题**：
  `同时炒 A 股、港股和美股，我写了个纯本地工具统一看 Alpha 和 HHI 集中度（MIT 开源免费）`
- **正文要点**：
  > 多账户跨市场持仓最大的问题是：各家券商 App 货币不统一、算不出真实多币种合并净值和组合回撤，又不想把真金白银的持仓和交易明细传到陌生第三方记账网站。
  >
  > 我做了一个纯本地运行的开源桌面终端 **LuminaStock**（数据全部存在自己电脑，也可迁移到私人目录/U盘）：
  > 1. **统一多币种实时归因**：自动抓取汇率，将 USD / HKD / CNY / JPY / EUR / GBP 持仓统一折算为单一结算币种，并与标普 500、纳指、上证、恒指做收益对比（直接给出区间 **Alpha**、年化波动率、最大回撤）。
  > 2. **集中度与再平衡诊断**：自动计算 **HHI 集中度指数**、Top3 持仓占比、标的相关性矩阵，并支持按等权或自定义目标权重计算调仓股数。
  > 3. **极速导账单 & 只读同步**：支持拖拽或剪贴板直接导入中文券商 GBK/UTF-8 CSV 与 HTML 表格账单（`docs/screenshots/10-broker-sync-importer.png`），也支持 IBKR Flex Query、Alpaca 及 `127.0.0.1` 本地网关（如 MiniQMT / Futu OpenD）只读拉取持仓，绝不碰交易下单接口。
  >
  > 项目开源在 GitHub：`https://github.com/6m44yq5zq8-create/LuminaStock`（Windows / macOS / Linux 安装包均附带 SHA-256 校验值）。如果大家手头的券商导出表格列名没识别出来，欢迎把脱敏后的表头发 Issue，当天给加上！

---

## Day 4 — Hacker News `Show HN`（北京时间 21:30–23:00）

- **Title**:
  `Show HN: LuminaStock – Local-first stock terminal with 4-split charts and AST backtester`
- **URL**:
  `https://github.com/6m44yq5zq8-create/LuminaStock`
- **Maker Comment**:
  > Hey HN, I built LuminaStock, a local-first cross-platform desktop market terminal (Electron 35, React 19, TypeScript, TradingView lightweight-charts v5, MIT licensed).
  >
  > Most desktop/web tools lock multi-chart splits, bar replay, or formula scripting behind recurring subscriptions or require uploading portfolio data to a cloud backend. LuminaStock runs 100% locally with zero telemetry:
  >
  > - **Resilient multi-engine quotes + BYO API**: Works out of the box across US/EU/JP/KR/HK/CN via an adaptive circuit-breaker router (`Eastmoney multi-host -> Tencent Finance -> Yahoo`), or lets you plug in Twelve Data / Finnhub Free / Alpha Vantage / Polygon / custom REST APIs (OS-encrypted via `safeStorage` DPAPI/Keychain or isolated `0600` AES-256-GCM fallback on minimal Linux WMs) with per-provider disk caching.
  > - **Sandboxed & AST-based Script Lab**: Both renderer windows run with `sandbox: true`. Custom chart overlays and strategy backtests run via a zero-`eval` deterministic AST interpreter (`SMA`, `EMA`, `RSI`, `ATR`, `REF`, `CROSS`) with close-to-close zero-lookahead execution.
  > - **Portfolio X-Ray**: Multi-currency FX valuation, benchmark Alpha curve, HHI concentration, correlation matrix, and read-only IBKR Flex / Alpaca / loopback gateway sync.
  >
  > Note on binaries: as an indie MIT project, installers currently use ad-hoc signing (`SHA256SUMS.txt` is published on every release; macOS has a Homebrew cask with `--no-quarantine`). Feedback on architecture, Linux/macOS ergonomics, or broker CSV quirks is very welcome!

---

## Day 5 — Reddit (`r/opensource`, `r/selfhosted`, `r/MacApps`)

- **Title**:
  `[OC] LuminaStock – 100% free & local-first desktop stock terminal (Win/Mac/Linux, 4-split charts, AST backtester & Portfolio X-Ray)`
- **Opening Paragraph (always keep at top to respect self-promo rules)**:
  > I'm the author — LuminaStock is 100% free and MIT open-source with zero telemetry, zero accounts, and zero cloud relay. All watchlists, positions, API keys, and historical caches stay strictly on your machine.
- **Body Bullets**:
  - **BYO API + Finnhub Free Hybrid Fusion**: Automatically detects quote-only free APIs (`403` on historical endpoints) and fuses your live quotes with cached or built-in K-lines automatically.
  - **Pro Charting Unlocked**: 11 chart styles, 2/4-split interactive workspace, resizable sidebar/chart splitter, zero-lookahead Bar Replay, and a zero-`eval` AST custom formula overlay + backtest studio.
  - **Cross-Platform & Verifiable**: Prebuilt for Windows (NSIS), macOS (`arm64` & `x64`, plus `brew install --cask 6m44yq5zq8-create/tap/luminastock --no-quarantine`), and Linux (`AppImage` / `deb`). Ad-hoc signed open-source builds include `SHA256SUMS.txt` for verification.
  - GitHub: `https://github.com/6m44yq5zq8-create/LuminaStock`

---

## Day 6–7 — 周刊提交 & 开源签名申请

### 1. 阮一峰《科技爱好者周刊》自荐 Issue 模板
- **项目名称**：LuminaStock — 纯本地跨市场桌面看盘与组合归因终端
- **仓库地址**：https://github.com/6m44yq5zq8-create/LuminaStock
- **推荐理由（~100 字）**：
  开源免费的跨平台桌面看盘终端（Electron + React + TypeScript，MIT 协议），开箱支持美股/港股/A股/欧日韩实时行情与 4 分屏联动、K 线逐根回放、无 `eval` AST 公式叠加与策略回测、多币种组合 Alpha/HHI 归因及本地加密 API/券商只读同步，所有数据纯本地存储无遥测。

### 2. HelloGitHub 提交要点
- **分类**：桌面端应用 / 金融工具 / Electron + TypeScript
- **亮点标签**：`开源平替` `零API开箱即用` `多平台桌面应用` `10种语言`
- **首屏展示图**：附 `docs/screenshots/luminastock-demo.gif` 与 `docs/screenshots/08-quad-split-workspace.png`

### 3. SignPath Foundation 申请前检查清单（达到初期 Star 后）
- [x] MIT 开源许可证（`LICENSE`）
- [x] GitHub Actions CI 透明构建（`.github/workflows/ci.yml` & `.github/workflows/release.yml`）
- [x] Release 产物含 `SHA256SUMS.txt`
- [ ] 提交 SignPath Foundation 免费 OSS 组织申请并配置 CI 签名步骤
