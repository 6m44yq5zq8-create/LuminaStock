# LuminaStock v1.2.1 — macOS & Linux Cross-Platform Release

## What's New / 本次更新

### 1. Native macOS Support (`Apple Silicon arm64 & Intel x64`)
- **Native Titlebar & Menu Integration**: Uses macOS `hiddenInset` traffic lights with balanced top-left clearance, hides custom Windows/Linux window buttons, and installs standard macOS `LuminaStock` / `Edit` / `View` / `Window` menus so `⌘C`, `⌘V`, `⌘A`, `⌘Q`, and `⌘K/B/D/R` work natively.
- **Adaptive Menu Bar Tray & High-DPI Icons**: Ships 512×512 `icon.icns` plus pure monochrome alpha-masked `trayTemplate.png` / `@2x.png` Menu Bar icons and multi-workspace floating Mini-Widget (`⌥⇧M`).
- **macOS Auto-Updater**: Parses `latest-mac.yml`, selects architecture-matched (`arm64` / `x64`) `.dmg` or `.zip` packages, verifies SHA-512 checksums when present, and opens the downloaded bundle cleanly.

### 2. Native Linux Support (`x64 & arm64 · AppImage & DEB`)
- **Desktop Integration & Headless Resilience**: Configures Freedesktop `.desktop` metadata (`Finance;Office;`), manages `~/.config/autostart/luminastock.desktop` on launch-at-login toggles (`APPIMAGE`-aware), resizes tray PNGs cleanly, and falls back gracefully on minimal compositors without a system tray daemon.
- **Minimalist WM Credential Protection**: Encrypts saved API keys and read-only broker secrets via OS `safeStorage` (GNOME Keyring / KWallet) when available, and automatically falls back to a local `0600` AES-256-GCM keystore (`~/.config/.../.luminastock-keystore`) when running under bare window managers.
- **Linux Auto-Updater**: Parses `latest-linux.yml` / `latest-linux-arm64.yml`, verifies SHA-512 checksums, atomically swaps running AppImages in place when writable, or launches downloaded `.AppImage` / `.deb` packages.

---

## Install & Upgrade / 安装说明

- **Windows (`x64`)**: Run `LuminaStock-Setup-1.2.1.exe` over your existing install (your watchlists, positions, alerts, journals, custom API keys, and local history cache remain untouched).
- **macOS (`Apple Silicon / Intel`)**: Open `LuminaStock-1.2.1-mac-<arch>.dmg` and drag **LuminaStock** into **Applications**.
  - *Note on ad-hoc signed builds*: On first launch if macOS Gatekeeper displays an unidentified-developer prompt, right-click **LuminaStock.app → Open**, or run `xattr -cr /Applications/LuminaStock.app` in Terminal.
- **Linux (`x64 / arm64`)**:
  - **AppImage**: `chmod +x LuminaStock-1.2.1-linux-<arch>.AppImage && ./LuminaStock-1.2.1-linux-<arch>.AppImage`
  - **Ubuntu / Debian**: `sudo dpkg -i LuminaStock-1.2.1-linux-<arch>.deb`
