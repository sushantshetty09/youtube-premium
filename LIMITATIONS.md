# Always Watch - Known Limitations & Technical Details

While Always Watch strives to deliver an uncompromising floating video experience across all platforms and websites, certain browser engine and mobile operating system constraints exist.

---

### 1. Mobile Operating System (Android / iOS) Picture-in-Picture Restrictions

#### **The Core Limitation**
On mobile devices (e.g., Chrome on Android or Safari on iOS), the operating system strictly governs window management:
- Operating system windowing on mobile is sandboxed. True arbitrary, freely resizable multi-window desktop environments do not exist on stock mobile browser web layers.
- When an Android browser enters the background (e.g., home swipe or switching apps), the OS automatically triggers the native media session Picture-in-Picture window.
- The mobile OS dictates the maximum size and aspect ratio of this native PiP overlay. Web extensions and web pages cannot programmatically alter the native OS PiP window boundaries or inject arbitrary HTML buttons into the OS-level PiP frame.

#### **Mitigation Strategy in Always Watch**
1. **Attribute Scrubbing:** Always Watch removes the `autopictureinpicture` HTML attribute where detected to prevent websites from arbitrarily triggering unwanted mini PiP players without user consent.
2. **In-Page Floating Overlay Fallback:** While the browser remains visible (or on tablets/foldables with split-screen mode), Always Watch provides its draggable, 8-handle resizable in-page overlay with full custom controls.
3. **Document PiP on Supported Desktops/Chromebooks:** On desktop platforms (Chrome/Edge on Windows, macOS, Linux, ChromeOS), Always Watch leverages the **Document Picture-in-Picture API**, completely bypassing the native PiP limitations to give you an always-on-top, freely resizable window with custom controls.

---

### 2. Fullscreen & User Gesture Requirements
Modern browsers enforce security policies preventing web pages or extensions from entering Fullscreen without an **explicit transient user activation** (e.g., a mouse click or key press):
- You cannot programmatically force a video into fullscreen from background events or timers without user interaction.
- Always Watch provides dedicated Fullscreen buttons in the floating window controls and floating overlay, ensuring user gestures are directly preserved and respected.

---

### 3. Cross-Origin `<iframe>` Video Constraints
Many video embedding players (such as third-party sports embeds or social media widgets) reside inside cross-origin iframes without the `allow="picture-in-picture"` permission attribute:
- Always Watch uses `"all_frames": true` in `manifest.json`, ensuring our content script runs inside cross-origin iframes directly.
- However, if an iframe host specifies restrictive HTTP response headers (e.g. `Permissions-Policy: picture-in-picture=()`), standard Picture-in-Picture may be blocked by browser policy. Always Watch's In-Page Overlay fallback is employed in these edge scenarios.

---

### 4. DRM (Digital Rights Management) Encrypted Streams
Websites that utilize Widevine / PlayReady DRM with protected media pipelines (e.g., Netflix, certain premium live sports streams) restrict direct canvas frame capture or cross-window DOM mirroring:
- Always Watch retains playback continuity by migrating the active `<video>` element itself directly into the Document Picture-in-Picture window or overlay rather than cloning canvas frames, ensuring hardware DRM decryption pipelines remain intact and uninterrupted.
