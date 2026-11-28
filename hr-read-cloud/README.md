# HR Read 2.0 — personal Office workspace

A web-first, private document reader with a separate local application launcher, integrated viewing surfaces and optional shared Telegram cloud. It does not open external viewers or send local documents to third-party preview sites. Open-source rendering engines are used internally, with their licenses retained. This is a reader, not a full Office editing suite.

## Start the standalone local app (recommended)

1. Install Python 3.10+ and [LibreOffice](https://www.libreoffice.org/download/download-libreoffice/) on your computer. PDF viewing uses PDFium via pypdfium2; LibreOffice is required for formatted Office pages. The first dependency installation requires internet.
2. Extract the project folder. On Windows, double-click `start-windows.bat`. On Linux/macOS run `./start-local.sh` (on macOS ensure `soffice` is on PATH, e.g. symlink or export `/Applications/LibreOffice.app/Contents/MacOS`). On later starts, installed Python dependencies are reused.
3. HR Read launches in a browser application window when Chrome/Edge/Chromium is available, or in the default browser otherwise. Keep the launcher running while using the application. This is a standalone local web application, not a compiled EXE. All local preview requests stay on your own computer; no Telegram connection is necessary.

The local server binds only to 127.0.0.1, rejects cross-origin requests and uses a random port. It stores documents in a temporary directory for rendering, removes the session when closed, prunes idle sessions opportunistically, and cleans up on normal shutdown. Abrupt termination can leave temporary files. For trusted personal documents only: LibreOffice is not sandboxed here, and macro-security settings are not a full isolation boundary. Do not run this server publicly or use it for untrusted files.

## Document engines

| Format | Local standalone | Hosted web |
|---|---|---|
| PDF | PDFium, own page controls | PDF.js bundled at build time, own canvas |
| DOCX/DOCM | formatted page mode by default, switch to interactive reader | custom OOXML reader |
| DOC/ODT/RTF | LibreOffice formatted pages | original download only |
| XLSX/XLSM | interactive worksheet grid; optional formatted print pages | custom OOXML grid |
| XLS/ODS | LibreOffice formatted print pages | original download only |
| PPTX/PPTM/PPSX | formatted pages by default; switch to slide viewer | custom OOXML slide viewer |
| PPT/ODP | LibreOffice formatted pages | original download only |
| CSV/TSV | interactive table | interactive table |
| TXT, JSON, XML, Markdown, code | plain text with font and wrap controls | same |
| PNG, JPG, GIF, WebP, BMP, AVIF | integrated image view, zoom and rotate | same, browser format support applies |
| Other | store/download original | store/download original |

No external viewer is embedded. Office layout depends on installed fonts and LibreOffice's format compatibility. Spreadsheet formatted pages are print layouts rather than interactive grids. Charts, SmartArt, macros, encrypted files and presentation animation are not guaranteed. Original documents are never changed by the reader. Local page previews are capped at 48 MiB; cloud previews also at 48 MiB. Other custom parsers have additional limits. View-only, no full-fidelity editing.

## Deploy the hosted web version (cloud access from any device)

Install Node 22 and run:

```sh
npm install
npm run build
npm test
npx wrangler login
npx wrangler d1 create hr-drive
```

Insert the resulting D1 database ID into `wrangler.toml`, then run `npx wrangler d1 execute hr-drive --remote --file=schema.sql`. Set the following Worker secrets using `npx wrangler secret put NAME`:

- `DRIVE_ACCESS_KEY`: strong random password, at least 24 characters.
- `DRIVE_ENCRYPTION_KEY`: base64 of 32 random bytes. Keep a separate secure backup; changing or losing it prevents recovery of existing chunks.
- `TELEGRAM_BOT_TOKEN`: token from BotFather.
- `TELEGRAM_CHAT_ID`: numeric ID of a private channel where the bot can send documents.

`npm run deploy` builds and deploys. Open your resulting Worker HTTPS URL. Enter the access key under Cloud settings. No bot token is sent to the browser. A local install can also access the hosted cloud: set environment variable `HR_CLOUD_GATEWAY` to the HTTPS Worker origin **before** starting the local app. The local app proxies only the allowed cloud API paths to this fixed gateway. Local viewing does not automatically upload files.

Hosted PDF.js and its worker/assets are bundled from the pinned npm package at build time, not loaded from a CDN. The container in which this release was developed could not reach the npm registry; the hosted PDF.js bundle and browser rendering have not been executed here. GitHub Actions is configured to build the assets. Hosted Office previews are limited; full LibreOffice rendering is currently local-only. An internet-hosted full-fidelity Office renderer would require a separately secured compute service, not simply Cloudflare Workers.

## Shared cloud protocol

The preserved Worker and D1 schema split each original into 8 MiB chunks, deduplicate by SHA-256, encrypt each chunk with AES-GCM on the Worker, and store encrypted chunks in a private Telegram channel. The file manifest indexes chunks and allows reconstruction. The maximum logical file is 2 GiB; this is not one Telegram message. Live 2 GiB uploads have not been tested. Normal hosted cloud previews/downloads have memory limits; large downloads require compatible direct-to-disk browser support. Telegram is not a guaranteed archival service; back up D1 metadata and the key independently. Worker-side encryption is not end-to-end encryption against the gateway itself. The existing Android prototype uses the same protocol; redesigned One Read-style Android app remains a separate next phase.

## GitHub

Create a new private repository, e.g. `hr-read-cloud`, then from the extracted directory run:

```sh
git init -b main
git add .
git commit -m "HR Read 2.0 integrated document workspace"
git remote add origin https://github.com/YOUR_USERNAME/hr-read-cloud.git
git push -u origin main
```

Do not commit secrets or real documents. GitHub Actions (`.github/workflows/web.yml`) builds the hosted bundle and tests the native rendering host. Existing Android CI is retained. The web workflow publishes an Actions artifact; it does not auto-deploy. Source includes JSZip license; PDF.js license is included by the build script. PDFium, pypdfium2, Pillow and LibreOffice have their own open-source terms. No claim of proprietary engine ownership is made.

## Tests

`npm test` runs Worker tests with simulated Telegram and SQLite; `python tests/test_rendering.py` uses real local PDFium/LibreOffice conversions (requires Python test dependencies python-docx, openpyxl, python-pptx and reportlab). See `TEST-RESULTS.md`. The website, local UI and Android app have not been verified on a real user device, and real cloud deployment remains pending.

## Version 2.1 — reader update

Open multiple documents in separate tabs, return to the library and resume your open tabs. Page-based documents retain page number, zoom and fit mode during the current session. The page rail renders thumbnails in groups of 12. Hosted worksheet previews support merged cells and basic alignment; hosted slide text inherits additional placeholder properties. Full-fidelity Office pages remain local-only and depend on LibreOffice and fonts. This is a read-only release, not an editing suite. Cloud configuration is unchanged from 2.0.
