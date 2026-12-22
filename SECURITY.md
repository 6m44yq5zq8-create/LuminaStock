# Security Policy

## Local-First & Zero Telemetry
- LuminaStock stores watchlists, holdings, price alerts, drawings, and journal entries strictly on your local machine in your chosen storage directory.
- The optional Mentions spike alert is off by default; when enabled it sends only the ticker or coin slug and your own API key over HTTPS to `api.assetfeed.com`, at most once a day.
- Optional third-party news APIs (`Finnhub`, `Marketaux`, `Alpha Vantage`, `AlphAI`, or a custom HTTPS endpoint) are off by default, encrypted at rest in `news-provider.json` via Electron `safeStorage` (`0o600` on POSIX), and only called over HTTPS on manual refresh.
- Optional read-only brokerage API tokens (**IBKR Flex Query**, **Alpaca**, or `127.0.0.1`-only local gateways) are encrypted at rest via Electron `safeStorage` (Windows DPAPI / macOS Keychain) and are never sent to any third-party backend.

## Reporting a Vulnerability
If you discover a security issue (for example in IPC boundaries, file handling, statement parsing, or update verification), please open a private GitHub Security Advisory instead of posting a public issue so it can be patched prior to disclosure.
