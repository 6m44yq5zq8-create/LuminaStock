# LuminaStock v1.2.3 — Cross-Platform Responsive Sizing & Adjustable Sidebar/Chart Ratio

## What's New / 本次更新

### 1. Draggable & Persisted Left-Sidebar / Chart Ratio (`可调自选栏与图表占比`)
- **Smooth Vertical Glass Splitter**: Drag the vertical glass splitter handle between the left Watchlist sidebar and main workspace to dynamically allocate `188px–460px` (`sidebarRatio` persisted cleanly in `settings.json`).
- **Live Split Feedback & Quick Controls**: Shows a crisp percentage + pixel pill during drags, supports **Double-Click** (or `Enter` / `0`) to reset default proportions, and supports **Left / Right Arrow** (`Shift` for 40px steps) accessibility adjustments.
- **Zero-Rebuild Smooth Chart Resizing**: TradingView `lightweight-charts` canvas resizes smoothly in place alongside divider drags without flashing or recreating chart state.

### 2. Cross-Platform Window Size & WorkArea Optimization (`全平台窗口尺寸适配`)
- **Lower Minimum & Proportional Default Bounds**: Lowered main window minimum size to `680×500` and sized first-launch bounds to `88%` of each display's `workArea` — fitting comfortably inside Windows half-screen Snap, macOS Split View, HiDPI (`125%–150%`) 720p/1080p laptops, and Linux tiling window managers.
- **WorkArea-Aware Floating Mini-Widget**: Anchors initial Mini-Widget coordinates relative to `primaryDisplay.workArea` (`workArea.x` / `workArea.y`) so it avoids the macOS menu bar / Dock and multi-monitor panels.

### 3. Container-Width & Short-Height Adaptive Components
- **Watchlist Sidebar**: Automatically switches across `compact` (`<236px` hides sparklines & simplifies pills), `standard`, and `wide` (`>=340px` wider sparklines + signed price delta) densities strictly by panel width.
- **Hero Header, Chart Toolbar & Secondary Workspaces**: `StockHeroHeader`, `StockChart`, `TopBar`, `MarketTickerBar`, `MultiChartWorkspace`, `WatchlistGrid`, and `PortfolioAnalytics` all scale typography, vertical spacing (`<=680px` HiDPI height), toolbar label visibility, OHLCV telemetry, and right drawer inline vs overlay transitions by actual container width instead of rigid viewport breakpoints.

---

## Verify Checksums / 校验发布文件完整性

- **Windows (PowerShell)**:
  ```powershell
  Get-FileHash .\LuminaStock-Setup-1.2.3.exe -Algorithm SHA256
  Get-Content .\SHA256SUMS.txt | Select-String "LuminaStock-Setup-1.2.3.exe"
  ```
- **macOS / Linux**:
  ```bash
  sha256sum -c SHA256SUMS.txt --ignore-missing
  ```

---

## Upgrade Notes / 升级说明

- **Windows (`x64`)**: Run `LuminaStock-Setup-1.2.3.exe` or update in-app via **Settings → Software Updates**.
- **macOS (`arm64 / x64`)**: Open `LuminaStock-1.2.3-mac-<arch>.dmg` and drag into **Applications**. (`xattr -cr /Applications/LuminaStock.app` if prompted on ad-hoc signed builds.)
- **Linux (`x64 / arm64`)**: Run `LuminaStock-1.2.3-linux-<arch>.AppImage` or install `sudo dpkg -i LuminaStock-1.2.3-linux-<arch>.deb`.
