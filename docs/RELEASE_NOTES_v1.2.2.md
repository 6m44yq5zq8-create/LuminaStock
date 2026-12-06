# LuminaStock v1.2.2 — Security Hardening, Tencent Multi-Source Resilience & Script Lab

## What's New / 本次更新

### 1. Security & Process Isolation (`P0`)
- **Renderer Sandboxing (`sandbox: true`)**: Enabled full Chromium OS-level renderer sandboxing on both the main terminal window and the floating mini-widget (`electron/main.ts`).
- **Isolated Linux Fallback Keystore**: Strictly stores `.luminastock-keystore` inside `app.getPath('userData')` (`0o600`) with automatic cleanup of legacy store-dir copies so relocating your `luminastock-data/` folder to cloud/USB drives never exposes the encryption key alongside ciphertexts.
- **HTTPS-Only Remote Custom APIs**: Remote custom stock API URLs now enforce `https://`; unencrypted `http://` is permitted strictly for loopback gateways (`localhost`, `127.0.0.1`, `::1`).
- **Verifiable Release Checksums (`SHA256SUMS.txt`)**: Every release automatically generates and publishes `SHA256SUMS.txt` alongside Windows, macOS, and Linux binaries.

### 2. Multi-Engine Data Resilience & Financial Math Assurance (`P1`)
- **Eastmoney Multi-Host Failover + Native Tencent Finance Engine**: Added rotating Eastmoney API nodes and a full native **Tencent Finance** (`qt.gtimg.cn` / `web.ifzq.gtimg.cn`) quote, GB18030 batch, and K-line parser. When Eastmoney experiences intermittent `502` errors, CN/HK requests seamlessly promote Tencent ahead of delayed fallbacks.
- **Per-Provider K-Line Cache Isolation (`v2`)**: Cache keys and manifests now isolate built-in (`eastmoney` / `tencent` / `yahoo`) and custom feeds while verifying currency compatibility and guarding `mergeLiveQuoteIntoChart` against stale/outlier spikes (`>15%`).
- **Financial Calculation Boundary Guards**: Fixed zero-change flat-series RSI (`50`) in `indicators.ts`, added zero-denominator guards in `quant.ts`, and added automated boundary tests across indicators, quant scoring, cross-timezone portfolio equity curves, multi-broker CSV/HTML imports, and formula evaluation.

### 3. Engineering Quality, Diagnostics & Research Script Lab (`P2` / `P3`)
- **Rolling Secret-Redacting Diagnostic Logs**: Added rotating local logs (`<userData>/logs/luminastock.log`, 2 MB × 3 files) masking `apikey`, `token`, `secret`, and `Authorization` headers, with one-click **Open Folder** and **Export Diagnostics** in **Settings → Data & Storage**.
- **Valuation Snapshot & Zero-`eval` Formula/Backtest Studio**: Upgraded the Quant side drawer with **Overview** (Valuation & 52-Week Range Snapshot + quick News link) and **Formula & Backtest** tab to plot live custom indicator overlays (`EMA`, `SMA`, `RSI`, `ATR`, `REF`, `CROSS`) directly on the chart and run zero-lookahead strategy backtests.
- **CI/CD & Package Cleanup**: Removed unused `git` package, declared `"engines": { "node": ">=20.0.0" }`, added `npm run lint`, `npm test`, `npm run checksums`, and upgraded `.github/workflows/ci.yml` to run across Windows, macOS, and Linux.

---

## Verify Checksums / 校验发布文件完整性

Each release ships a `SHA256SUMS.txt` file containing SHA-256 hashes of all installers and `latest*.yml` manifests:

- **Windows (PowerShell)**:
  ```powershell
  Get-FileHash .\LuminaStock-Setup-1.2.2.exe -Algorithm SHA256
  Get-Content .\SHA256SUMS.txt | Select-String "LuminaStock-Setup-1.2.2.exe"
  ```
- **macOS / Linux**:
  ```bash
  sha256sum -c SHA256SUMS.txt --ignore-missing
  ```

---

## Upgrade Notes / 升级说明

- **Windows (`x64`)**: Run `LuminaStock-Setup-1.2.2.exe` or update in-app via **Settings → Software Updates**.
- **macOS (`arm64 / x64`)**: Open `LuminaStock-1.2.2-mac-<arch>.dmg` and drag into **Applications**. (For ad-hoc signed builds: right-click → **Open** or `xattr -cr /Applications/LuminaStock.app`).
- **Linux (`x64 / arm64`)**: Run `LuminaStock-1.2.2-linux-<arch>.AppImage` or install `sudo dpkg -i LuminaStock-1.2.2-linux-<arch>.deb`.

## Suggested GitHub Repository Metadata / 仓库信息建议
- **Description**: `Cross-platform Liquid Glass stock terminal: multi-engine quotes, custom API fusion, AST backtester & portfolio X-ray`
- **Topics**: `electron` `react` `typescript` `stock-market` `candlestick-charts` `quantitative-finance` `portfolio-tracker` `desktop-app` `lightweight-charts`
