# Contributing to LuminaStock

Thank you for helping improve LuminaStock!

## Local Development

```bash
npm install
npx tsc --noEmit
npm start
```

## Project Layout

- `electron/` — Main process, tray daemon, Chromium `net.fetch` market feeds, OS-encrypted (`safeStorage`) broker sync, relocatable storage (`storage.ts`), and release updater (`updaterService.ts`).
- `shared/` — Cross-process TypeScript contracts & multi-market symbol normalization (`symbolNormalizer.ts`).
- `src/` — React 19 UI, Liquid Glass design tokens (`index.css`), TradingView `lightweight-charts` v5 wrappers, local Quant engine, Portfolio X-Ray analytics, and 10-language dictionaries.

## Pull Request Guidelines

1. Preserve clean keyboard shortcuts (`Ctrl+K`, `Ctrl+B`, `Ctrl+D`, `Alt+Shift+S`, `Alt+Shift+M`) and responsive layout behavior down to `760×540`.
2. Ensure any new user-facing copy includes entries across all 10 supported locales under `src/i18n/`.
3. Never commit API keys, brokerage credentials, or personal JSON files from `luminastock-data/`.
