# Homebrew Tap for LuminaStock

Official Homebrew Cask formula for macOS users (`Apple Silicon arm64` & `Intel x64`).

## Install / 安装

```bash
brew install --cask 6m44yq5zq8-create/tap/luminastock --no-quarantine
```

> Note: `--no-quarantine` skips the Gatekeeper quarantine attribute for ad-hoc signed open-source builds. Alternatively, right-click **LuminaStock.app → Open** on first launch or run `xattr -cr /Applications/LuminaStock.app`.

## Publish This Tap Repository to GitHub / 推送为独立 Tap 仓库

Create an empty public GitHub repository named **`homebrew-tap`** under `6m44yq5zq8-create`, then run:

```bash
cd packaging/homebrew-tap
git init
git add .
git commit -m "feat: add LuminaStock v1.2.3 Homebrew Cask"
git branch -M main
git remote add origin https://github.com/6m44yq5zq8-create/homebrew-tap.git
git push -u origin main
```
