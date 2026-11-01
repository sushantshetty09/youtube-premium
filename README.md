# Always Watch - Floating Resizable Video Player Extension

Always Watch is a Manifest V3 browser extension for Google Chrome and Microsoft Edge designed to elevate video watching on YouTube, live sports streaming services, Twitch, and any web video player into a fully resizable, floating, always-on-top window with custom playback controls.

---

## Key Features

1. **Automatic Video Detection**
   - Automatically detects `<video>` tags across standard DOM, open Shadow DOMs, dynamic mutations (SPAs), and iframes (`all_frames: true`).
   - Seamlessly handles YouTube navigation (`yt-navigate-finish`) and streaming player swaps without requiring page reload.
   - Non-intrusive floating "Always Watch" trigger button attached near detected videos.

2. **Document Picture-in-Picture & Custom Window**
   - Uses the cutting-edge **Document Picture-in-Picture API** (`window.documentPictureInPicture.requestWindow({ width, height })`) on modern Chromium browsers.
   - Window stays **always on top** of other applications, desktop software, and browser tabs.
   - Freely resizable to any custom dimension without default OS Picture-in-Picture size clamps.
   - Embedded custom controls: Play/Pause, Mute/Unmute, Aspect Ratio Lock, Stretch-to-Fill, Fullscreen, and Return Video to Page.

3. **Multi-Tier Robust Fallback Architecture**
   - **Tier 1 (Preferred):** Document Picture-in-Picture (OS-level always-on-top custom window).
   - **Tier 2:** In-Page Draggable & 8-Direction Resizable Floating Overlay with corner/edge resize handles.
   - **Tier 3:** Standard HTML5 Video Picture-in-Picture (`video.requestPictureInPicture()`).

4. **Prevent Unwanted Miniaturization**
   - Strips `autopictureinpicture` attributes that websites or mobile sites use to shrink video playback into unwanted tiny boxes.

5. **Privacy & Security First**
   - Manifest V3 architecture.
   - Requests minimal permissions: `storage`, `activeTab`, `scripting`.
   - **Zero tracking or telemetry:** All video handling and settings persistence occur 100% locally on your machine.

---

## Directory Structure

```text
├── .gitignore
├── LIMITATIONS.md             # Known technical limitations & mobile OS PiP analysis
├── PRIVACY.md                 # Privacy policy & data processing notice
├── README.md                  # Installation, testing guide, and documentation
├── icons/                     # Vector SVG and multi-resolution PNG icons (16, 32, 48, 128)
│   ├── icon.svg
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── manifest.json              # Extension Manifest V3 configuration
├── options/                   # Preferences and configuration page
│   ├── options.css
│   ├── options.html
│   └── options.js
├── package.json               # Package configuration & test runner scripts
├── popup/                     # Toolbar action popup
│   ├── popup.css
│   ├── popup.html
│   └── popup.js
├── src/                       # Core extension logic
│   ├── background.js          # Background service worker & shortcut coordinator
│   ├── content.css            # Styles for in-page buttons, overlays, and toasts
│   ├── content.js             # Content script coordinator & event bridge
│   ├── detector.js            # Video detection engine (DOM, Shadow DOM, SPAs)
│   ├── floating-overlay.js    # In-page draggable & 8-way resizable overlay
│   ├── pip-controller.js      # Document PiP & Native PiP window manager
│   └── pip-window.css         # Styling injected into the Document PiP window
├── test/                      # Automated unit test suite
│   ├── detector.test.js
│   ├── floating-overlay.test.js
│   ├── mock-dom.js
│   └── pip-controller.test.js
└── testbench/                 # Interactive local HTML simulator
    └── index.html
```

---

## Installation Instructions (Chrome / Edge Developer Mode)

### Google Chrome & Microsoft Edge:
1. Open your browser and navigate to:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
2. Enable the **Developer mode** toggle in the top-right corner.
3. Click the **Load unpacked** button in the top-left toolbar.
4. Select the `always-watch` project root directory containing `manifest.json`.
5. The **Always Watch** icon will appear in your browser extension toolbar. Pin it for quick access!

---

## Testing & Verification Steps

### 1. Verification with YouTube
1. Navigate to [https://www.youtube.com](https://www.youtube.com) and start playing any video.
2. Observe the small floating **Always Watch** button located in the corner of the YouTube video player.
3. Click the button (or press `Alt + P` or click the extension toolbar icon and hit "Watch in Floating Window").
4. The video will lift smoothly into a dedicated, always-on-top Document Picture-in-Picture window.
5. Resize the window freely by dragging any corner or edge.
6. Use the bottom controls:
   - Toggle **Play / Pause** and **Mute / Unmute**.
   - Click the **Aspect Ratio Lock** button to toggle between locked aspect ratio and free-form resizing.
   - Click the **Stretch to Fill** button to test fill mode.
   - Click the **Fullscreen** button to expand full monitor screen.
7. Click the **Return Video to Page** button (or close the window) — the video immediately returns to its exact spot on YouTube and resumes seamless playback without reloading the page.

### 2. Verification with a Live Sports Streaming Site
1. Navigate to a live sports broadcast or sports streaming site (e.g., ESPN, DAZN, BBC Sport, or YouTube Live stream).
2. Start the live stream.
3. Activate Always Watch via the floating button or popup.
4. Verify that real-time live frames and audio stream continuously in the floating window without lag or buffering interruption.
5. Test resizing the window to a compact mini-scoreboard mode or expanding it to an ultra-wide live sports dashboard mode.

### 3. Verification with Local Testbench Simulator
To test locally without internet access:
1. Open `testbench/index.html` directly in Chrome or Edge (`file:///path/to/testbench/index.html`).
2. Test the standard HTML5 video player, the live canvas sports simulator, and the Shadow DOM custom video component.

---

## Keyboard Shortcuts
- `Alt + P` (Mac: `Alt + P`): Instantly pop out the active video into the floating window or return it.
- Keyboard shortcuts can be customized anytime via `chrome://extensions/shortcuts`.

---

## Running Automated Tests
Run the built-in test suite:
```bash
npm test
```
All unit tests verify video detection, Shadow DOM traversal, Document PiP initialization, and in-page fallback overlay functionality.
