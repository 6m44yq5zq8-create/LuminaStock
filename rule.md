# LuminaStock 仓库工程规范 (`rule.md`)

> 技术栈：**Electron 35 + React 19 + TypeScript 5.8 + Vite 6 + Tailwind CSS 4 + `lightweight-charts` v5**，最低运行环境 **Node.js `>=20.0.0`**。

---

## 一、 仓库目录职责

| 路径 | 职责说明 |
| :--- | :--- |
| `electron/` | 主进程核心：`main.ts`（窗口/托盘/热键/IPC）、`preload.ts`（`contextBridge` 暴露 `window.stockAPI`）、`stockService.ts` & `sourceRouter.ts`（东财多节点 + 腾讯财经 + Yahoo 熔断路由）、`customApiService.ts`（第三方/REST 适配与免费限权混合拼接）、`historyCache.ts`（v2 按源分桶磁盘缓存）、`storage.ts`（配置与 `safeStorage` 加密凭据存储）、`brokerService.ts`（只读券商网关）、`logger.ts`（脱敏滚动日志）、`updaterService.ts`（多端 GitHub Releases 自动更新）、`platformUtils.ts`（三端图标与 Linux XDG 自启）、`catalog.ts` |
| `shared/` | 跨进程共享类型契约（`types.ts`）与多市场代码标准化（`symbolNormalizer.ts`），主/渲染/测试共同引用 |
| `src/` | 渲染进程（React 19 UI）：`App.tsx`（核心状态与拖拽分栏编排）、`index.css`（Liquid Glass 主题令牌与动画）、`components/`（界面组件与弹窗）、`hooks/`（`useSlidingIndicator.ts`）、`services/api.ts`（`window.stockAPI` 类型封装）、`theme/`（10 套主题调色盘）、`i18n/`（10 种语言词典，经 `extra.ts` 汇总导出 `getTranslations`）、`utils/`（技术指标 `indicators.ts`、量化 `quant.ts`、AST 公式回测 `customScript.ts`、布局引擎 `layoutMetrics.ts`、组合归因 `portfolioAnalytics.ts`、账单解析 `statementParser.ts`、交易时段 `marketHours.ts` 等） |
| `scripts/` | 工程脚本：`build-electron.mjs`（esbuild 打包 `main.cjs`/`preload.cjs`）、`lint-check.mjs`（安全 + BOM + 10 语种键对齐检查）、`run-tests.mjs`（esbuild 编译并跑单测）、`generate-checksums.mjs`（生成 `SHA256SUMS.txt`）、`generate-icon.py` |
| `tests/` | 基于 `node:test` 的自动化单测（`financial-math.test.mjs`、`layout-metrics.test.mjs`、`security-and-routing.test.mjs`）及 Electron 桩模块 `tests/helpers/mock-electron.cjs` |
| `packaging/` | 发布分发配方：`homebrew-tap/`（macOS `arm64`/`x64` Homebrew Cask） |
| `build/` | 跨平台桌面图标与托盘模板（`.ico` / `.icns` / `.png` / `trayTemplate*.png`） |
| `docs/` | 版本发布说明 `RELEASE_NOTES_v*.md`、推广物料 `LAUNCH_KIT.md` 及截图动图 `screenshots/` |
| `.github/` |三端矩阵 CI（`workflows/ci.yml`）与 tag 自动多端发布（`workflows/release.yml`）及 Issue/PR 模板 |
| 产物目录（不提交或按发布管理） | `dist/`（Vite 前端产物）、`dist-electron/`（主进程与 preload CJS 产物）、`release/`（安装包、`latest*.yml`、`SHA256SUMS.txt`） |

---

## 二、 代码禁忌（红线）与踩坑约定

### 1. 安全与进程隔离红线（`npm run lint` 强制拦截）
- **严禁关闭沙盒或放开 Node 权限**：`electron/` 下禁止出现 `sandbox: false`、`nodeIntegration: true`、`contextIsolation: false`；`electron/preload.ts` 处于真沙盒环境，**禁止引入 `fs`、`path`、`child_process` 等受限 Node API**，仅允许 `electron` 与 `process.platform`。
- **严禁动态代码执行**：`src/`、`electron/`、`shared/` 禁止使用 `eval(` 和 `new Function(`，亦禁止写入 UTF-8 BOM（`0xFEFF`）。量化公式与回测仅通过 `src/utils/customScript.ts` 纯 AST 解析运行，策略执行严禁引入未来函数（前视偏差）。
- **远程明文 HTTP 禁令**：`customApiService.ts` 仅对回环地址（`localhost`、`127.0.0.1`、`::1`）允许 `http://`，任何远程自定义 API 必须强制使用 `https://`；`brokerService.ts` 本地券商桥接严格限 `127.0.0.1`。
- **密钥与日志隔离**：Linux 降级密钥 `.luminastock-keystore`（`0o600`）只能存放在 `app.getPath('userData')`，**严禁加入 `USER_DATA_FILES` 或随 `luminastock-data/` 目录迁移**；任何错误信息/诊断日志入盘前必须经过 `sanitizeLogMessage` / `sanitizeSecretError` 脱敏。

### 2. 数据引擎、缓存与金融计算规范
- **防单点故障与错源混拼**：内置行情路由（`sourceRouter.ts`）必须走熔断与多主机容灾（CN/HK 为 `eastmoney -> tencent -> yahoo`），禁止写死单一节点；`historyCache.ts` 读写 K 线必须校验 `sourceBucket` 与 `expectedProvider`，`mergeLiveQuoteIntoChart` 需保留币种一致性与异常跳变防护，严禁不同源/不同复权口径直接拼接。
- **零除与边界保护**：`indicators.ts`、`quant.ts`、`portfolioAnalytics.ts` 必须显式处理零成交量、平盘序列（`computeRSI` 返回 `50`）及跨时区停牌对齐；改动计算逻辑须同步补充 `tests/financial-math.test.mjs`。

### 3. UI、Tailwind CSS v4 与跨平台避坑
- **Tailwind v4 `@layer` 优先级陷阱**：`src/index.css` 中未分层的自定义类（如 `.liquid-pill { display: inline-flex }`）权重高于 Tailwind `@layer utilities` 的 `hidden` / `md:hidden`。**不要依赖响应式实用类去隐藏带自定义样式类的元素**，请使用容器宽度条件渲染。
- **容器驱动自适应 & 零重建图表**：主工作区组件优先消费 `layoutMetrics.ts` 计算的 `panelWidth` / `mainWidthPx` / `effectiveChartWidthPx` / `isShortViewport`；**严禁将 `containerWidth` 或拖拽宽度放入 `StockChart.tsx` 初始化图表的 `useEffect` 依赖数组**（依赖 `lightweight-charts` 的 `autoSize: true` 平滑缩放）。
- **多语言与窗口安全区**：所有面向用户的文案必须同步补齐 **10 种语言**（确保键值完全一致，否则 `lint` 失败）；主窗口最小 `680×500`、悬浮窗坐标须基于 `screen.getPrimaryDisplay().workArea` 偏移，避免 macOS 菜单栏/Dock 遮挡或 Linux 无托盘找不到窗口（保持 `skipTaskbar: false`）。

### 4. 版本、依赖与打包红线
- **依赖规范**：禁止恢复无用包（如已清理的 `git`），`package.json` 须保留 `"engines": { "node": ">=20.0.0" }`（兼容 `@tailwindcss/vite`）。
- **版本与锁文件同步**：升级版本时必须同步 `package.json`、`package-lock.json`（运行 `npm install --package-lock-only` 保持 `npm ci` 不报错）、兜底版本字串（`updaterService.ts`、`App.tsx`、`SettingsModal.tsx`）以及 `README.md` / `CHANGELOG.md` / `docs/RELEASE_NOTES_vX.Y.Z.md`。
- **本地打包防污染**：执行本地打包前如存在旧版 `release/win-unpacked` 需先清理；发布版严禁漏掉 `SHA256SUMS.txt` 生成。

---

## 三、 构建、检查与测试命令

### 1. 日常研发与门禁检查（提交前必跑）

```powershell
# PowerShell 5.1 请使用分号与 $LASTEXITCODE 判断（勿用 && / ||）
npm run lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }      # 静态安全扫描 + BOM + 10语言键严格对齐
npx tsc --noEmit; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }  # 全项目 TypeScript 类型检查 (src + electron + shared)
npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }          # esbuild 编译并执行 3 套自动化单元测试 (node --test)
npm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }     # 构建 Vite 渲染端 (dist/) 与 Electron 主进程 (dist-electron/)
npm audit --omit=dev --audit-level=high                            # 生产依赖高危漏洞检查
```

### 2. 调试与启动

```bash
npm run dev:renderer   # 仅启动 Vite 渲染端开发服务 (默认端口 5173, strictPort)
npm run build:electron # 仅重新编译 electron/main.ts 与 electron/preload.ts
npm start              # 执行全量构建后本地启动 Electron 桌面端
```

### 3. 安装包打包与校验清单生成

```bash
npm run dist:win       # 打包 Windows NSIS 安装包 (x64) -> release/
npm run dist:mac       # 在 macOS 上打包 DMG + ZIP (arm64 & x64) -> release/
npm run dist:linux     # 在 Linux 上打包 AppImage + DEB (x64 & arm64) -> release/
npm run checksums      # 为当前版本 release/ 安装包及 latest*.yml 生成 SHA256SUMS.txt
```

> **CI / Release 提示**：推送 `main`/`master` 或 PR 自动触发 `.github/workflows/ci.yml`（三端执行 `lint` → `tsc` → `test` → `build` → `audit`）；推送 `v*` 标签（如 `git tag v1.2.3; git push origin v1.2.3`）触发 `.github/workflows/release.yml` 并行构建三端安装包并自动上传 `SHA256SUMS.txt`。
