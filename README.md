# Canvas for Claude

Transform [Claude.ai](https://claude.ai/) into a calm, customizable workspace with per-chat wallpapers, local image/GIF/video uploads, custom web URLs, and real-time visual controls.

## Features

- **Per-Chat & Route-Aware Wallpapers**: Assign unique wallpapers and visual tuning to individual conversations (`/chat/<id>`), projects (`/project/<id>`), and shared links (`/share/<id>`), or fall back to a **Global Default** on Home (`/`) and uncustomized chats.
- **Curated Presets**: Four built-in client-side wallpapers ready out of the box — *Twilight Peaks*, *Cosmic Nebula*, *Misty Pines*, and *Northern Aurora (Animated GIF)*.
- **Local Media Uploads**: Upload static images, animated GIFs, or looping videos (`MP4`, `WEBM`, `OGG`, `MOV`) directly from your computer. Files are converted locally to data URLs and persisted in extension storage.
- **Custom Web URLs & Saved Library**: Paste any direct image or video URL, apply it immediately, and manage your saved library with live thumbnail previews.
- **Real-Time Visual Controls**:
  - **Image Opacity** (`0` to `1`)
  - **Image Blur** (`0px` to `100px`)
  - **Gradient Opacity** (`0` to `1`)
- **Theme-Aware Claude Integration**: Automatically adapts to Claude's dark and light modes, clears opaque page wrappers, preserves readable message bubbles and modals, and gives the prompt composer a subtle translucent rounded pill surface.
- **SPA & DOM Resilience**: Detects client-side route transitions (`pushState`, `replaceState`, `popstate`, Navigation API) and recovers automatically from React DOM re-renders via `MutationObserver`.
- **Per-Chat Wallpapers Manager**: View every customized chat by readable title and route ID, reset individual chats (`✕`), reset the active chat to default, or clear all overrides at once.

## Privacy & Permissions

**Canvas for Claude runs 100% client-side.**

- Zero telemetry, zero analytics, and zero external backend API calls.
- All preferences, saved backgrounds, uploaded media data URLs, and per-chat mappings are stored locally in `chrome.storage.local` (backed by `@plasmohq/storage` with a direct `chrome.storage.local` fallback).
- **Manifest permissions**:
  - `storage`: Stores settings and per-chat wallpaper mappings locally.
  - `unlimitedStorage`: Allows storing large uploaded wallpapers, GIFs, and looping videos without hitting the standard 10 MB local quota.
  - Host permission `https://claude.ai/*`: Injects the content script (`document_idle`) exclusively on Claude.ai.

## Getting Started

### Load from Release

1. Download the latest release archive from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-for-Claude/releases) and extract it.
2. Open `chrome://extensions` in Google Chrome, Brave, Edge, or another Chromium-based browser.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder.
5. Open [claude.ai](https://claude.ai/) and click the **Canvas for Claude** toolbar icon.

### Build from Source

```bash
npm install
npm run build
```

Load `build/chrome-mv3-prod` via **Load unpacked** in `chrome://extensions`.

### Development & Verification

```bash
# Start Plasmo dev server with live reload
npm run dev

# Type-check TypeScript sources
npm run typecheck

# Run headless Chromium CDP verification suite
npm test
```

## Usage Tips

1. **This Chat vs Global Default**: Open any conversation on Claude.ai and launch the popup — **This Chat** is selected automatically so your changes apply only to that conversation. Switch to **Global Default** to style the home screen and all uncustomized chats.
2. **Video Wallpapers**: Uploaded or linked `.mp4`, `.webm`, `.ogg`, or `.mov` videos play muted in a seamless background loop (`autoplay`, `loop`, `muted`, `playsinline`).
3. **Readability Tuning**: Increase **Gradient Opacity** or **Image Blur** when using bright or high-contrast artwork to keep conversation text effortless to read.

## License

MIT © Aryan Sinha
