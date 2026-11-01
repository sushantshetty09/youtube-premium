/**
 * Always Watch - Content Script Coordinator
 * Injected on web pages to initialize video detection, attach floating action triggers,
 * handle prevention of unwanted automatic miniaturization, and listen for messages from popup/background.
 */

(function () {
  // Prevent duplicate execution in same execution frame
  if (window.__ALWAYS_WATCH_INITIALIZED__) return;
  window.__ALWAYS_WATCH_INITIALIZED__ = true;

  let currentSettings = {
    enabled: true,
    showFloatingButton: true,
    autoOpenOnPlay: false,
    keepAspectRatio: true,
    stretchToFill: false,
    rememberWindowSize: true,
    theme: 'dark',
    defaultWidth: 640,
    defaultHeight: 360,
    lastWidth: 640,
    lastHeight: 360,
    lastLeft: null,
    lastTop: null,
    preferredMode: 'auto',
    disabledSites: []
  };

  let detector = null;
  let pipController = null;
  let floatingOverlay = null;
  let activeFloatingMode = null; // 'documentPip' | 'inPageOverlay' | 'nativePip' | null
  const videoButtonMap = new Map();

  // Check if current site is disabled
  function isSiteDisabled() {
    const host = window.location.hostname;
    return !currentSettings.enabled || (currentSettings.disabledSites && currentSettings.disabledSites.includes(host));
  }

  // Show user feedback toast message
  function showToast(message, type = 'info') {
    const existing = document.querySelector('.always-watch-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `always-watch-toast always-watch-toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  // Prevent unwanted auto-miniaturization / default auto-PiP
  function setupAutoMiniaturizationPrevention(video) {
    try {
      // 1. Disable Chrome automatic picture-in-picture attribute if set
      if (video.hasAttribute('autopictureinpicture')) {
        video.removeAttribute('autopictureinpicture');
      }

      // 2. Intercept enterpictureinpicture if native PiP is triggered automatically without user intent
      // and redirect to custom floating window if appropriate
      video.addEventListener('enterpictureinpicture', (e) => {
        // If we didn't trigger nativePiP deliberately and documentPiP is supported,
        // we offer an upgrade notice or auto-upgrade
        if (activeFloatingMode !== 'nativePip' && PipController.isDocumentPipSupported()) {
          console.log('[Always Watch] Native PiP detected; offering upgrade to resizable Always Watch window.');
        }
      });
    } catch (e) {
      console.warn('[Always Watch] Error configuring PiP prevention:', e);
    }
  }

  // Position floating trigger button over or near video
  function attachFloatingButton(video) {
    if (videoButtonMap.has(video)) return;
    if (!currentSettings.showFloatingButton || isSiteDisabled()) return;

    const container = document.createElement('div');
    container.className = `always-watch-btn-container ${currentSettings.theme === 'light' ? 'always-watch-theme-light' : ''}`;

    const btn = document.createElement('button');
    btn.className = 'always-watch-floating-btn';
    btn.title = 'Watch in resizable floating window';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><polyline points="8 21 16 21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
      <span>Always Watch</span>
    `;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      launchFloatingWindow(video);
    });

    container.appendChild(btn);
    document.body.appendChild(container);

    const updatePosition = () => {
      if (!video.isConnected || !container.isConnected) return;
      const rect = video.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > window.innerHeight) {
        container.style.display = 'none';
        return;
      }
      container.style.display = 'flex';
      const top = Math.max(10, rect.top + window.scrollY + 12);
      const right = Math.max(10, (window.innerWidth - (rect.right + window.scrollX)) + 12);
      container.style.top = `${top}px`;
      container.style.right = `${right}px`;
    };

    updatePosition();

    // Recompute on scroll / resize
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition, { passive: true });

    // Store mapping for clean teardown
    videoButtonMap.set(video, { container, updatePosition });
  }

  function removeFloatingButton(video) {
    const entry = videoButtonMap.get(video);
    if (entry) {
      if (entry.container && entry.container.parentNode) {
        entry.container.parentNode.removeChild(entry.container);
      }
      window.removeEventListener('scroll', entry.updatePosition);
      window.removeEventListener('resize', entry.updatePosition);
      videoButtonMap.delete(video);
    }
  }

  function launchFloatingWindow(video) {
    if (isSiteDisabled()) {
      showToast('Always Watch is disabled on this site.', 'warn');
      return;
    }

    if (!video) {
      showToast('No video found to watch.', 'warn');
      return;
    }

    if (pipController) {
      pipController.restoreVideo();
    }
    if (floatingOverlay) {
      floatingOverlay.close();
    }

    pipController = new PipController({
      onClose: () => {
        activeFloatingMode = null;
      }
    });

    floatingOverlay = new FloatingOverlay({
      onClose: () => {
        activeFloatingMode = null;
      }
    });

    // Try PiP Controller first (handles Document PiP -> Native PiP -> Floating Overlay)
    pipController.requestFloatingWindow(video, currentSettings)
      .then((res) => {
        activeFloatingMode = res.type;
        if (res.type === 'nativePip') {
          showToast('Opened in Native PiP (Document PiP not supported on this platform/page).', 'info');
        }
      })
      .catch((err) => {
        console.warn('[Always Watch] PiP controller failed, launching In-Page Overlay fallback:', err);
        try {
          floatingOverlay.open(video, currentSettings);
          activeFloatingMode = 'inPageOverlay';
        } catch (overlayErr) {
          console.error('[Always Watch] All floating modes failed:', overlayErr);
          showToast('Failed to open floating window: ' + (err.message || 'Unknown error'), 'error');
        }
      });
  }

  // Handle auto-open on play if enabled
  function setupAutoOpen(video) {
    video.addEventListener('play', () => {
      if (currentSettings.autoOpenOnPlay && !activeFloatingMode && !isSiteDisabled()) {
        launchFloatingWindow(video);
      }
    });
  }

  // Initialize extension runtime
  async function init() {
    // Load settings from sync storage
    try {
      const stored = await chrome.storage.sync.get(null);
      if (stored) {
        currentSettings = { ...currentSettings, ...stored };
      }
    } catch (e) {
      console.warn('[Always Watch] Could not read storage:', e);
    }

    if (isSiteDisabled()) {
      return;
    }

    detector = new VideoDetector({
      onVideoFound: (video) => {
        setupAutoMiniaturizationPrevention(video);
        setupAutoOpen(video);
        if (currentSettings.showFloatingButton) {
          attachFloatingButton(video);
        }
        notifyBadgeCount();
      },
      onVideoRemoved: (video) => {
        removeFloatingButton(video);
        notifyBadgeCount();
      }
    });

    detector.start();

    // Listen for storage changes
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'sync') {
        for (const [k, v] of Object.entries(changes)) {
          currentSettings[k] = v.newValue;
        }

        // Refresh buttons
        if (!currentSettings.showFloatingButton || isSiteDisabled()) {
          for (const [video] of videoButtonMap) {
            removeFloatingButton(video);
          }
        } else {
          for (const video of detector.detectedVideos) {
            attachFloatingButton(video);
          }
        }
      }
    });

    // Listen for messages from popup or background
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'TRIGGER_PIP_ACTIVE') {
        const video = detector ? detector.getActiveOrPrimaryVideo() : document.querySelector('video');
        if (video) {
          launchFloatingWindow(video);
          sendResponse({ success: true, mode: activeFloatingMode });
        } else {
          sendResponse({ success: false, error: 'No video element detected.' });
        }
        return true;
      }

      if (request.action === 'GET_STATUS') {
        const videoCount = detector ? detector.detectedVideos.size : document.querySelectorAll('video').length;
        sendResponse({
          videoCount,
          activeFloatingMode,
          siteDisabled: isSiteDisabled(),
          settings: currentSettings
        });
        return true;
      }

      if (request.action === 'RESTORE_VIDEO') {
        if (pipController) pipController.restoreVideo();
        if (floatingOverlay) floatingOverlay.close();
        activeFloatingMode = null;
        sendResponse({ success: true });
        return true;
      }
    });
  }

  function notifyBadgeCount() {
    if (chrome.runtime && chrome.runtime.sendMessage && detector) {
      chrome.runtime.sendMessage({
        type: 'ALWAYS_WATCH_VIDEO_COUNT',
        count: detector.detectedVideos.size
      }, () => {
        if (chrome.runtime.lastError) {
          // tab might be unloaded
        }
      });
    }
  }

  // Kickoff
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
