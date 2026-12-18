# Security Policy

## Local-First & Zero Telemetry
- LuminaStock stores watchlists, holdings, price alerts, drawings, and journal entries strictly on your local machine in your chosen storage directory.
- The optional Mentions spike alert is off by default. When enabled, it sends the ticker symbols of your watchlist (US stocks and crypto) and your own API key over HTTPS to `api.assetfeed.com`, at most once a day. The key is encrypted at rest via `safeStorage` like the other keys.
- Optional read-only brokerage API tokens (**IBKR Flex Query**, **Alpaca**, or `127.0.0.1`-only local gateways) are encrypted at rest via Electron `safeStorage` (Windows DPAPI / macOS Keychain) and are never sent to any third-party backend.

## Reporting a Vulnerability
If you discover a security issue (for example in IPC boundaries, file handling, statement parsing, or update verification), please open a private GitHub Security Advisory instead of posting a public issue so it can be patched prior to disclosure.
