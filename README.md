<p align="center">
  <img src="assets/icon.png" width="128" height="128" alt="Canvas for Claude Icon" />
</p>

# Canvas for Claude

Transform [Claude.ai](https://claude.ai/) into a calm, ultra-responsive workspace with zero-lag rendering, per-chat wallpapers, bundled offline presets, local image/GIF/video uploads, custom web URLs, customizable sidebar frosting, and real-time visual controls.

---

## Features

- **Zero-Lag CSS-First Engine (`v2.0`)**: Streamlined pure-CSS rendering pipeline with O(1) DOM caching, dual observers, one-time composer pill binding, and zero heavy `:has()` layout scans during Claude streaming and typing.
- **Per-Chat & Route-Aware Wallpapers**: Assign unique wallpapers and visual tuning to individual conversations (`/chat/<id>`), projects (`/project/<id>`), and shared links (`/share/<id>`), or fall back to a **Global Default** on Home (`/`) and uncustomized chats.
- **Cross-Browser Compatibility**: Dedicated release packages for **Chromium** (Chrome, Brave, Edge, Opera, Vivaldi, Arc) and **Mozilla Firefox** (with full `browser_specific_settings.gecko` & `data_collection_permissions`).
- **Bundled Offline Presets**: Four built-in client-side wallpapers ready instantaneously with zero network delay — *Twilight Peaks*, *Cosmic Nebula*, *Misty Pines*, and *Northern Aurora (Animated GIF)*.
- **Local Media Uploads**: Upload static images, animated GIFs, or looping videos (`MP4`, `WEBM`, `OGG`, `MOV`) directly from your computer. Files are converted locally to data URLs and persisted in extension storage.
- **Custom Web URLs & Saved Library**: Paste any direct image or video URL, apply it immediately, and manage your saved library with live thumbnail previews.
- **Real-Time Visual Controls**:
  - **Image Opacity** (`0` to `1`)
  - **Image Blur** (`0px` to `100px`)
  - **Gradient Opacity** (`0` to `1`)
  - **Sidebar Style & Frosting** (`Clean` at `0%` for a completely transparent sidebar, or `Frosted` `1%–100%` to tune glass tint & blur)
- **Theme-Aware Claude Integration**: Automatically adapts to Claude's dark and light modes, clears opaque page wrappers, preserves readable message bubbles and modals, keeps the prompt composer as a subtle translucent rounded pill without rectangular outer boxes, and syncs desktop and mobile sidebars.
- **SPA & DOM Resilience**: Detects client-side route transitions (`pushState`, `replaceState`, `popstate`, Navigation API) and recovers automatically from React DOM updates via `MutationObserver`.
- **Per-Chat Wallpapers Manager**: View every customized chat by readable title and route ID, reset individual chats (`✕`), reset the active chat to default, or clear all overrides at once.

---

## Privacy & Permissions

**Canvas for Claude runs 100% client-side.**

- Zero telemetry, zero analytics, and zero external backend API calls.
- All preferences, per-chat mappings, saved backgrounds, and uploaded media data URLs are stored locally in `chrome.storage.local` (backed by `@plasmohq/storage` with a direct `chrome.storage.local` fallback, preserving existing `canvas_for_claude_config` data across upgrades).
- **Manifest permissions**:
  - `storage`: Stores settings, per-chat mappings, and saved media locally.
  - `unlimitedStorage`: Allows storing large uploaded wallpapers, GIFs, and looping videos without hitting the standard 10 MB local quota.
  - Host permission `https://claude.ai/*`: Injects the content script (`document_idle`) exclusively on Claude.ai.

---

## Browser Installation Guide

Download **`canvas-for-claude-v2.0.zip`** (for Chromium browsers) or **`canvas-for-claude-v2.0-firefox.zip`** (for Firefox) from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-for-Claude/releases) and **extract the ZIP** into a permanent folder on your computer (do not delete that folder afterward—or if updating locally, replace/extract into your folder and click **Reload** (`↻`) on the extension card).

### Google Chrome
1. Go to `chrome://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder (containing `manifest.json`).
4. Pin **Canvas for Claude** from the Extensions toolbar menu and refresh `claude.ai`.

### Brave
1. Go to `brave://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Pin it from the Extensions toolbar menu and refresh `claude.ai`.

### Microsoft Edge
1. Go to `edge://extensions`
2. Enable **Developer mode** (left sidebar / top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Show it on the toolbar via the Extensions menu and refresh `claude.ai`.

### Opera / Opera GX
1. Go to `opera://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Pin it via the Extensions cube icon and refresh `claude.ai`.

### Vivaldi
1. Go to `vivaldi://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Refresh `claude.ai` and open the extension from the address bar.

### Arc (Chromium)
1. Go to `arc://extensions` (or `chrome://extensions`).
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Refresh `claude.ai` and open the extension from the toolbar / Site Control menu.

### Mozilla Firefox
1. Download **`canvas-for-claude-v2.0-firefox.zip`** from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-for-Claude/releases) (or build locally via `npm run build:firefox`).
2. Open `about:debugging#/runtime/this-firefox` in Firefox (for local unpacked testing) or install the signed add-on via Firefox Add-ons (AMO).
3. Click **Load Temporary Add-on…** and select `canvas-for-claude-v2.0-firefox.zip` (or `build/firefox-mv2-prod/manifest.json`).
4. Open or refresh `claude.ai`.

### Safari
- Not supported directly: the packaged builds target Chromium Manifest V3 (`chrome-mv3`) and Firefox WebExtension (`firefox-mv2`).

---

## Development & Verification

### Prerequisites

- Node.js 18 or later
- npm or pnpm

### Commands

```bash
# Install dependencies
npm install

# Start Plasmo dev server with live reload
npm run dev

# Type-check TypeScript sources
npm run typecheck

# Build production bundles (Chromium & Firefox)
npm run build
npm run build:firefox

# Run headless Chromium CDP verification & streaming lag benchmark suite
npm test

# Package release zips (Chromium + Firefox)
npm run package:all
```

### Architecture

- `content.ts`: Zero-lag content script managing backdrop injection, O(1) DOM recovery, one-time composer pill binding, SPA route persistence, sidebar frosting, and theme synchronization.
- `lib/types.ts`: Shared TypeScript contracts for config, per-chat entries, and runtime messages.
- `lib/presets.ts`: Bundled offline WebP/GIF preset wallpapers.
- `lib/routing.ts`: Per-chat route key resolution (`/chat/`, `/project/`, `/share/`) and chat title extraction.
- `lib/media.ts`: Media validation, video detection, and local `FileReader` data URL conversion.
- `lib/storage.ts`: Normalized configuration persistence via `@plasmohq/storage` and `chrome.storage.local`.
- `lib/styles.ts`: Pure-CSS transparency, configurable sidebar frosting, rounded composer pill, message readability, and dark/light gradient definitions.
- `popup.tsx` & `popup.css`: Toolbar popup UI with **This Chat** / **Global Default** scope tabs, presets, local upload, custom URLs, saved library, coalesced real-time visual sliders, Clean/Frosted sidebar controls, and Per-Chat Wallpapers Manager.
- `options.tsx` & `options.css`: Options and documentation viewer rendering `README.md`.
- `test/run-browser-tests.js`: End-to-end headless Chromium CDP suite validating Chromium MV3 & Firefox MV2 build compliance, popup + content integration, per-chat SPA routing, desktop/mobile sidebar & composer styling, streaming performance benchmark, and Options page rendering.

---

## License

Licensed under the MIT License. Copyright (c) 2026 Aryan Sinha (AryanTechie-007).
