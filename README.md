<p align="center">
  <img src="assets/icon.png" width="128" height="128" alt="Canvas for Claude Icon" />
</p>

# Canvas for Claude

Transform [Claude.ai](https://claude.ai/) into a calm, ultra-responsive workspace with zero-lag rendering, per-chat wallpapers, bundled offline presets, wallpaper filters, one-click theme profiles, an `Alt+Shift+C` keyboard shortcut & floating quick toggle, custom page text colors, custom uploaded chat fonts, and customizable sidebar frosting.

---

## Features

- **Zero-Lag CSS-First Engine (`v3.0.0`)**: Streamlined pure-CSS rendering pipeline with O(1) DOM caching, dual observers, one-time composer pill binding, and zero heavy `:has()` layout scans during Claude streaming and typing.
- **Per-Chat & Route-Aware Wallpapers**: Assign unique wallpapers, filters, frosting, text colors, and fonts to individual conversations (`/chat/<id>`), projects (`/project/<id>`), and shared links (`/share/<id>`), or fall back to a **Global Default** on Home (`/`) and uncustomized chats.
- **Cross-Browser Compatibility**: Dedicated release packages for **Chromium** (Chrome, Brave, Edge, Opera, Vivaldi, Arc) and **Mozilla Firefox** (with full `browser_specific_settings.gecko`, `commands`, and `data_collection_permissions`).
- **Bundled Offline Presets**: Four built-in client-side wallpapers ready instantaneously with zero network delay — *Twilight Peaks*, *Cosmic Nebula*, *Misty Pines*, and *Northern Aurora (Animated GIF)*.
- **Local Media Uploads & Custom URLs**: Upload static images, animated GIFs, or looping videos (`MP4`, `WEBM`, `OGG`, `MOV`) directly from your computer, or paste any direct image/video URL with a live saved gallery.
- **Wallpaper Filters (Real-Time)**: Tune **Brightness** (`0%–200%`), **Contrast** (`0%–200%`), **Saturation** (`0%–200%`), and **Grayscale** (`0%–100%`) alongside **Image Opacity** (`0` to `1`), **Image Blur** (`0px` to `100px`), and **Gradient Opacity** (`0` to `1`), with a one-click **Reset Filters** control.
- **`Alt+Shift+C` Shortcut & On-Page Quick Toggle**: Press `Alt+Shift+C` anywhere or click the subtle floating **Canvas On / Off** glass pill directly on Claude.ai to toggle Canvas Mode without opening the popup (plus a popup switch to show or hide the floating pill).
- **Theme Profiles & Starter Themes**: Includes four curated one-click starter looks (**Frosted Minimal**, **Neon Glass**, **Warm Paper**, **Aurora Mono**) plus custom saved profiles that capture and restore your complete setup (wallpaper, filters, opacity, blur, gradient, sidebar frosting, text color, and font) globally or per-chat.
- **Sidebar Style & Frosting**: Switch between a completely transparent **Clean (`0%`)** sidebar or **Frosted (`1%–100%`)** glass tint & blur.
- **Custom Page Text Color & Uploaded Fonts**: Choose any page text hex color (preserving dialogs, code blocks, header scrims, and the composer) and upload `.woff2`, `.woff`, `.ttf`, or `.otf` font files loaded safely via binary `FontFace` (preserving monospace `<pre>`/`<code>` blocks and KaTeX math).
- **SPA & DOM Resilience**: Detects client-side route transitions (`pushState`, `replaceState`, `popstate`, Navigation API) and recovers automatically from React DOM updates via `MutationObserver`.
- **Per-Chat Wallpapers Manager**: View every customized chat by readable title and route ID, reset individual chats (`✕`), reset the active chat to default, or clear all overrides at once.

---

## Privacy & Permissions

**Canvas for Claude runs 100% client-side.**

- Zero telemetry, zero analytics, and zero external backend API calls.
- All preferences, per-chat mappings, saved backgrounds, uploaded fonts, and theme profiles are stored locally in `chrome.storage.local` / `browser.storage.local` (backed by `@plasmohq/storage` with a direct `storage.local` fallback, preserving existing `canvas_for_claude_config` data across upgrades).
- **Manifest permissions**:
  - `storage`: Stores settings, per-chat mappings, saved media, fonts, and theme profiles locally.
  - `unlimitedStorage`: Allows storing large uploaded wallpapers, GIFs, looping videos, and custom fonts without hitting the standard 10 MB local quota.
  - Host permission `https://claude.ai/*`: Injects the content script (`document_idle`) exclusively on Claude.ai.

---

## Browser Installation Guide

Download **`canvas-for-claude-v3.0.0.zip`** (for Chromium browsers) or **`canvas-for-claude-v3.0.0-firefox.zip`** (for Firefox) from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-for-Claude/releases) and **extract the ZIP** into a permanent folder on your computer (do not delete that folder afterward—or if updating locally, replace/extract into your folder and click **Reload** (`↻`) on the extension card).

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
1. Download **`canvas-for-claude-v3.0.0-firefox.zip`** from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-for-Claude/releases) (or build locally via `npm run build:firefox`).
2. Open `about:debugging#/runtime/this-firefox` in Firefox (for local unpacked testing) or install the signed add-on via Firefox Add-ons (AMO).
3. Click **Load Temporary Add-on…** and select `canvas-for-claude-v3.0.0-firefox.zip` (or `build/firefox-mv2-prod/manifest.json`).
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

- `background.ts`: Lightweight background service worker (MV3) / script (MV2) handling the `Alt+Shift+C` (`toggle-canvas`) browser command and syncing toolbar badge state.
- `content.ts`: Zero-lag content script managing backdrop injection, optical filters, floating quick toggle pill & toast feedback, `Alt+Shift+C` key listener, O(1) DOM recovery, one-time composer pill binding, SPA route persistence, per-chat visuals, sidebar frosting, custom text colors, custom fonts, and theme synchronization.
- `lib/types.ts`: Shared TypeScript contracts for config, per-chat entries, theme profiles, fonts, and runtime messages.
- `lib/presets.ts`: Bundled offline WebP/GIF preset wallpapers.
- `lib/profiles.ts`: Bundled starter theme profiles (*Frosted Minimal*, *Neon Glass*, *Warm Paper*, *Aurora Mono*), CSS backdrop filter builder, and profile sanitization/matching helpers.
- `lib/fonts.ts`: Font file validation, MIME normalization, `FileReader` data URL conversion, base64 decoding, and `FontFace` verification.
- `lib/routing.ts`: Per-chat route key resolution (`/chat/`, `/project/`, `/share/`) and chat title extraction.
- `lib/media.ts`: Media validation, video detection, and local `FileReader` data URL conversion.
- `lib/raw-storage.ts` & `lib/storage.ts`: Normalized configuration persistence via `@plasmohq/storage` and `chrome.storage.local`.
- `lib/styles.ts`: Pure-CSS transparency, configurable sidebar frosting, custom page text color overrides, custom uploaded font styling, rounded composer pill, and dark/light gradient definitions.
- `popup.tsx` & `popup.css`: Tabbed toolbar popup UI (**Backdrop**, **Filters & Style**, **Themes**) with **This Chat** / **Global Default** scope tabs, coalesced real-time sliders, quick toggle setting, text color picker, custom font uploader, theme profile manager, and Per-Chat Wallpapers Manager.
- `options.tsx` & `options.css`: Options and documentation viewer rendering `README.md`.
- `test/run-browser-tests.js`: End-to-end headless Chromium CDP suite validating Chromium MV3 & Firefox MV2 build compliance, popup + content integration, filters, keyboard shortcut + quick toggle, theme profiles, per-chat SPA routing, desktop/mobile sidebar & composer styling, streaming performance, and Options page rendering.

---

## License

Licensed under the MIT License. Copyright (c) 2026 Aryan Sinha (AryanTechie-007).
