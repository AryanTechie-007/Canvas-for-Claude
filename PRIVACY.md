# Privacy Policy — Canvas for Claude

**Last updated:** November 30, 2026

**Canvas for Claude** is a 100% client-side browser extension designed with privacy as a core principle.

## Data Collection & Usage

- **No personal data collected:** Canvas for Claude does **not** collect, read, log, transmit, or sell your Claude conversations, prompts, AI responses, browsing history, IP address, cookies, or account details.
- **No analytics or telemetry:** The extension contains zero analytics SDKs, crash trackers, ads, or external API endpoints.
- **Local-only storage:** Your selected background URL, per-chat wallpaper mappings (including chat keys and local display titles), uploaded media and font files (stored locally as data URLs), saved backdrop gallery, custom theme profiles, and visual settings (image opacity, blur, brightness, contrast, saturation, grayscale, gradient opacity, sidebar frosting, quick toggle visibility, custom text color, and active font) are stored solely on your device in `chrome.storage.local` (or `browser.storage.local` in Firefox).

## Permissions Explained

- **`storage`**: Saves your selected backdrop, per-chat mappings, saved backgrounds list, uploaded fonts, theme profiles, and visual control preferences locally on your device.
- **`unlimitedStorage`**: Allows you to upload and store high-resolution local images, animated GIFs, looping videos (`MP4`, `WEBM`, `OGG`, `MOV`), and local font files without hitting the default 10 MB storage limit.
- **Host permission (`https://claude.ai/*`)**: Required solely so the extension's content script can render your chosen backdrop layer and apply transparent surface styling on Claude.ai pages.

## Contact

For privacy questions or security reports, open an issue at:
https://github.com/AryanTechie-007/Canvas-for-Claude/issues
