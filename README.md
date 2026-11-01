# Always Watch (Chrome/Edge Extension)

Always Watch keeps video visible in a resizable floating window while you continue browsing or using other apps.

## Folder structure

- `manifest.json` — Manifest V3 extension configuration
- `background.js` — service worker for default settings and active-tab lookup
- `contentScript.js` — video detection, floating button, Document PiP / PiP flow, controls, and error handling
- `popup.html`, `popup.css`, `popup.js` — toolbar popup and per-site toggle
- `options.html`, `options.css`, `options.js` — extension settings

## Features implemented

- Detects `<video>` elements on dynamic pages, SPAs (including YouTube navigation), and Shadow DOM trees.
- Runs in all frames (`all_frames: true`) to support video elements in same-origin iframes.
- Shows **Watch in resizable window** near visible videos (configurable).
- Popup action can open/close floating playback and enable/disable extension per site.
- Uses **Document Picture-in-Picture** API first for a customizable floating player window.
- Provides fallback to native **Picture-in-Picture** if Document PiP or capture stream is unavailable.
- Floating player controls include: play/pause, mute/unmute, close, return, fullscreen toggle, stretch/keep-ratio toggle, and resize button.
- Stores default/remembered size and settings in `chrome.storage.sync`.
- Local-only processing: no analytics, no browsing history collection, and no remote data transfer.

## Install (Chrome / Edge Developer Mode)

1. Clone or download this repository.
2. Open browser extension page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select `/home/runner/work/youtube-premium/youtube-premium`.
6. Pin the **Always Watch** extension from the toolbar.

## Testing steps

### YouTube
1. Open a YouTube video.
2. Hover near the video and click **Watch in resizable window** (or open from toolbar popup).
3. Verify floating player appears and can be resized.
4. Test controls: play/pause, mute, stretch/keep ratio, fullscreen, return, close.
5. Toggle site enablement in popup and verify behavior updates.

### Live sports/streaming site
1. Open a live stream page with `<video>` playback.
2. Trigger **Watch in resizable window**.
3. If Document PiP works, verify custom controls and resizing.
4. If blocked or unsupported, verify clear fallback message and native PiP behavior.

## Known limitations

- Browser/OS restrictions can force native Picture-in-Picture behavior in some mobile or background scenarios.
- On sites using DRM/protected streams, `captureStream()` may be blocked, so custom Document PiP mirroring may fail and fallback to native PiP is used when allowed.
- Cross-origin iframe internals are limited by browser security boundaries; the extension supports same-origin frame content and direct in-page videos.
- Fullscreen requests must come from explicit user interaction (browser policy).

## Privacy

Always Watch processes video state locally in the browser. It does not collect or transmit browsing history, video URLs, personal data, or analytics.
