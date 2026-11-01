# Always Watch - Privacy Policy & Data Processing Notice

**Effective Date:** 2025

Always Watch is built from the ground up with a privacy-first, zero-telemetry architecture.

### 1. Local-Only Processing
All video detection, DOM mutation monitoring, window management, and aspect ratio calculations execute entirely within the local context of your web browser.

### 2. No Data Collection or Transmission
- **No Browsing History:** Always Watch never tracks or logs your browsing history or the URLs of websites you visit.
- **No Video Data or Identifiers:** Video URLs, titles, streams, playback progress, or video contents are never sent to any external server.
- **No Personal Identifiers:** No user accounts, cookies, IP addresses, or device fingerprints are recorded.
- **No Analytics or Trackers:** The extension contains zero tracking pixels, telemetry scripts, or 3rd-party analytics libraries.

### 3. Local Storage Usage
Always Watch utilizes the `chrome.storage.sync` (or `chrome.storage.local`) API solely to persist your chosen user preferences across your browser sessions:
- Floating window dimensions (width, height)
- Aspect ratio lock preference
- Theme preference (Dark or Light)
- Floating button visibility
- Auto-open on playback preference
- Per-site enable/disable lists

This data remains strictly within your browser profile and Google Chrome Sync (if enabled by you in your browser).
