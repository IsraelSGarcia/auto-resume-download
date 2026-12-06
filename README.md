# Auto-Resume Downloads (Chrome & Firefox Extension)

A cross-browser extension (**Chrome Manifest V3** and **Firefox Manifest V2**) that automatically detects and resumes interrupted downloads with configurable retry strategies, exponential/progressive backoff, concurrent resume throttling, and cross-session persistence.

---

## Key Features

- **Cross-Browser Universal Core (`src/background/background.js`):**
  - Unified `BrowserAPI` abstraction layer detecting `browser` (Firefox MV2 background script) vs. `chrome` (Chrome MV3 service worker) with unified badge (`action` / `browserAction`), storage, downloads, notifications, and optional alarms APIs.
- **26 Resumable Interruption Reasons (`RESUMABLE_REASONS`):**
  - Handles network drops (`NETWORK_FAILED`, `NETWORK_TIMEOUT`, `NETWORK_DISCONNECTED`, `NETWORK_SERVER_DOWN`), server errors (`SERVER_FAILED`, `SERVER_CONTENT_LENGTH_MISMATCH`, `SERVER_UNREACHABLE`, etc.), transient file errors (`FILE_TRANSIENT_ERROR`, `FILE_FAILED`, `FILE_TOO_SHORT`), and browser crashes (`CRASH`).
- **Three Retry Strategies:**
  - **Aggressive (default):** `200ms` base retry interval with smart backoff on repeated failures.
  - **Progressive:** Stepped backoff sequence `[1000ms, 5000ms, 15000ms]`.
  - **Custom:** User-defined delay (`1000ms` default, configurable via popup/options).
- **Unlimited or Bounded Retries:** Supports unlimited retries (`maxRetries = -1` by default) or user-configured attempt limits.
- **Concurrency & Resource Guards (`PERFORMANCE_LIMITS`):** Caps concurrent resume operations at `3` (`MAX_CONCURRENT_RESUMES`) and tracks up to `100` downloads (`MAX_DOWNLOAD_TRACKING`) in `storage.local`.
- **Live Status Badge & Notifications:** Displays extension state (`✓` active, `↻` retrying, `✗` failed, disabled) on the toolbar icon and optional desktop notifications.
- **Popup & Options Pages:** Real-time download monitoring, retry counters, success statistics, force-retry controls, and full configuration UI (`src/popup/`, `src/options/`).
- **Universal Packaging Script (`package-universal.py`):** Builds and verifies both `auto-resume-download-chrome.zip` and `auto-resume-download-firefox.zip` from the single shared `src/` tree.

---

## Installation

### Chrome / Chromium (Manifest V3)
1. Clone or download this repository (or use the prebuilt `auto-resume-download-chrome.zip`).
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the project root directory (or drag and drop `auto-resume-download-chrome.zip`).

### Firefox (Manifest V2, v109.0+)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select `auto-resume-download-firefox.zip` (or build a fresh package via `python package-universal.py`).
   - Gecko Add-on ID: `auto-resume-downloads@extension.local` (`strict_min_version: 109.0`).

---

## Packaging & Build (`package-universal.py`)

Generate verified `.zip` packages for both browsers from the root directory:

```bash
python package-universal.py
```

The script validates required source files, copies `manifest.json` (Chrome) or `manifest-firefox.json` (Firefox, renamed to `manifest.json` inside the archive) alongside `src/`, builds `auto-resume-download-chrome.zip` and `auto-resume-download-firefox.zip`, and verifies archive contents.

---

## Project Structure

```text
auto-resume-download/
├── manifest.json                      # Chrome Manifest V3 configuration (service worker)
├── manifest-firefox.json              # Firefox Manifest V2 configuration (gecko >= 109.0)
├── package-universal.py               # Automated builder & verifier for Chrome/Firefox ZIPs
├── auto-resume-download-chrome.zip    # Built Chrome MV3 package
├── auto-resume-download-firefox.zip   # Built Firefox MV2 package
├── src/
│   ├── background/
│   │   └── background.js              # Universal background engine (BrowserAPI + retry manager)
│   ├── popup/
│   │   ├── popup.html                 # Toolbar popup markup
│   │   ├── popup.js                   # Popup state, live stats, and quick controls
│   │   └── popup.css                  # Popup styling
│   ├── options/
│   │   ├── options.html               # Extension settings page
│   │   └── options.js                 # Settings persistence & retry configuration
│   └── icons/                         # Extension icons (16, 48, 128 px PNG + SVG source)
├── docs/                              # Architecture guides, Firefox compatibility & fix logs
├── tests/                             # Verification scripts & interactive HTML test harnesses
└── README.md
```

---

## Permissions Explained

Both `manifest.json` and `manifest-firefox.json` request strictly four permissions:

| Permission | Purpose |
|---|---|
| `downloads` | Listen to `onCreated` / `onChanged` download events and call `downloads.resume()` |
| `storage` | Persist user settings, active download retry states, and statistics in `storage.local` |
| `notifications` | Display optional desktop alerts on retry/completion/failure |
| `alarms` | Schedule background retry timers reliably |

---

## Verification & Testing

Run the Node.js syntax and verification scripts in `tests/`:

```bash
node tests/test-syntax.js
node tests/verify-extension-loading.js
```

Interactive browser test pages (e.g., `tests/test-extension.html`, `tests/test-firefox-fixes.html`, `tests/test-service-worker-loading.html`) are also available in `tests/`.
