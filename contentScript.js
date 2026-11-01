(() => {
  const DEFAULT_SETTINGS = {
    defaultWidth: 960,
    defaultHeight: 540,
    keepAspectRatio: true,
    stretchToFill: false,
    showFloatingButton: true,
    autoOpenOnPlay: false,
    theme: "dark",
    rememberWindowState: true,
    perSiteEnabled: {}
  };

  const state = {
    settings: { ...DEFAULT_SETTINGS },
    videos: new Set(),
    selectedVideo: null,
    pipWindow: null,
    pipVideoMirror: null,
    sourceVideo: null,
    floatingButtons: new Map(),
    resizeObserver: null,
    url: location.href,
    suppressAutoPiPNotice: false
  };

  const VIDEO_SELECTOR = "video";

  function withAspect(width, video, keepAspect) {
    if (!keepAspect || !video?.videoWidth || !video?.videoHeight) {
      return {
        width,
        height: Math.round((width * 9) / 16)
      };
    }

    const ratio = video.videoWidth / video.videoHeight;
    return {
      width,
      height: Math.round(width / ratio)
    };
  }

  async function loadSettings() {
    const data = await chrome.storage.sync.get("alwaysWatchSettings");
    state.settings = {
      ...DEFAULT_SETTINGS,
      ...(data.alwaysWatchSettings || {})
    };
  }

  function isCurrentSiteEnabled() {
    const host = location.hostname;
    const perSite = state.settings.perSiteEnabled || {};
    if (host in perSite) {
      return !!perSite[host];
    }
    return true;
  }

  function clearButton(video) {
    const button = state.floatingButtons.get(video);
    if (button) {
      button.remove();
      state.floatingButtons.delete(video);
    }
  }

  function isVideoVisible(video) {
    if (!video?.isConnected) return false;
    const rect = video.getBoundingClientRect();
    return rect.width > 120 && rect.height > 70;
  }

  function ensureButtonPosition(video) {
    const button = state.floatingButtons.get(video);
    if (!button || !isVideoVisible(video)) return;

    const rect = video.getBoundingClientRect();
    button.style.top = `${Math.max(8, rect.top + window.scrollY + 8)}px`;
    button.style.left = `${Math.max(8, rect.left + window.scrollX + rect.width - button.offsetWidth - 8)}px`;
  }

  function showToast(message) {
    const id = "always-watch-toast";
    let toast = document.getElementById(id);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = id;
      toast.style.cssText = [
        "position:fixed",
        "z-index:2147483647",
        "right:16px",
        "bottom:16px",
        "padding:10px 12px",
        "border-radius:8px",
        "font:12px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif",
        "background:rgba(20,20,20,.9)",
        "color:#fff",
        "max-width:340px",
        "box-shadow:0 8px 24px rgba(0,0,0,.35)"
      ].join(";");
      document.documentElement.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.display = "block";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
      toast.style.display = "none";
    }, 3800);
  }

  function registerVideo(video) {
    if (state.videos.has(video)) return;
    state.videos.add(video);

    video.addEventListener("play", () => {
      if (!isCurrentSiteEnabled()) return;
      if (state.settings.autoOpenOnPlay && !state.pipWindow && state.selectedVideo !== video) {
        state.selectedVideo = video;
        openFloatingWindow(video).catch((err) => {
          console.warn("Always Watch auto-open failed:", err);
        });
      }
    });

    video.addEventListener("enterpictureinpicture", () => {
      if (state.pipWindow && !state.suppressAutoPiPNotice) {
        showToast("Native Picture-in-Picture is active. Close it to keep using the custom resizable window.");
      }
    });

    video.addEventListener("leavepictureinpicture", () => {
      state.suppressAutoPiPNotice = false;
    });

    if (state.settings.showFloatingButton && isCurrentSiteEnabled()) {
      attachFloatingButton(video);
    }
  }

  function attachFloatingButton(video) {
    if (state.floatingButtons.has(video) || !isVideoVisible(video)) {
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Watch in resizable window";
    button.style.cssText = [
      "position:absolute",
      "z-index:2147483646",
      "padding:6px 10px",
      "border-radius:999px",
      "border:1px solid rgba(255,255,255,.3)",
      "background:rgba(20,20,20,.85)",
      "color:#fff",
      "font:12px -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif",
      "cursor:pointer"
    ].join(";");

    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.selectedVideo = video;
      openFloatingWindow(video).catch((err) => {
        console.error("Always Watch failed to open floating window", err);
      });
    });

    document.documentElement.appendChild(button);
    state.floatingButtons.set(video, button);
    ensureButtonPosition(video);
  }

  function scanVideos(root = document) {
    const videos = root.querySelectorAll?.(VIDEO_SELECTOR);
    videos?.forEach(registerVideo);

    const nodes = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (const node of nodes) {
      if (node.shadowRoot) {
        scanVideos(node.shadowRoot);
      }
    }
  }

  function setupObservers() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches?.(VIDEO_SELECTOR)) {
            registerVideo(node);
          }
          scanVideos(node);
        }
        for (const node of mutation.removedNodes) {
          if (node instanceof HTMLVideoElement) {
            clearButton(node);
            state.videos.delete(node);
          }
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    state.resizeObserver = new ResizeObserver(() => {
      for (const video of state.floatingButtons.keys()) {
        ensureButtonPosition(video);
      }
    });

    state.resizeObserver.observe(document.documentElement);

    window.addEventListener("scroll", () => {
      for (const video of state.floatingButtons.keys()) {
        ensureButtonPosition(video);
      }
    }, { passive: true });

    setInterval(() => {
      if (state.url !== location.href) {
        state.url = location.href;
        scanVideos(document);
      }
    }, 1200);
  }

  async function saveWindowState(width, height) {
    if (!state.settings.rememberWindowState) return;
    const current = await chrome.storage.sync.get("alwaysWatchSettings");
    const settings = {
      ...DEFAULT_SETTINGS,
      ...(current.alwaysWatchSettings || {})
    };
    settings.defaultWidth = width;
    settings.defaultHeight = height;
    await chrome.storage.sync.set({ alwaysWatchSettings: settings });
    state.settings = settings;
  }

  function createControlButton(label, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.style.cssText = "border:0;border-radius:8px;padding:6px 10px;cursor:pointer;background:#2c2c2c;color:#fff";
    btn.addEventListener("click", onClick);
    return btn;
  }

  async function tryDocumentPiP(video) {
    const dpip = window.documentPictureInPicture;
    if (!dpip?.requestWindow) {
      return null;
    }

    const baseWidth = state.settings.defaultWidth || DEFAULT_SETTINGS.defaultWidth;
    const size = withAspect(baseWidth, video, state.settings.keepAspectRatio);
    const pipWindow = await dpip.requestWindow({
      width: size.width,
      height: state.settings.defaultHeight || size.height
    });

    state.pipWindow = pipWindow;
    state.sourceVideo = video;

    const doc = pipWindow.document;
    doc.title = "Always Watch";
    doc.body.innerHTML = "";
    doc.body.style.margin = "0";
    doc.body.style.background = "#000";
    doc.body.style.display = "flex";
    doc.body.style.flexDirection = "column";

    const playerWrap = doc.createElement("div");
    playerWrap.style.cssText = "position:relative;flex:1;display:flex;align-items:center;justify-content:center;background:#000";

    const mirror = doc.createElement("video");
    mirror.autoplay = true;
    mirror.controls = false;
    mirror.muted = video.muted;
    mirror.playsInline = true;
    mirror.style.width = "100%";
    mirror.style.height = "100%";
    mirror.style.objectFit = state.settings.stretchToFill ? "fill" : "contain";

    if (typeof video.captureStream === "function") {
      mirror.srcObject = video.captureStream();
      state.pipVideoMirror = mirror;
    } else {
      throw new Error("captureStream is unavailable for this video");
    }

    const controls = doc.createElement("div");
    controls.style.cssText = [
      "display:flex",
      "gap:8px",
      "padding:8px",
      "align-items:center",
      "justify-content:center",
      state.settings.theme === "light" ? "background:#f4f4f4;color:#111" : "background:#121212;color:#fff"
    ].join(";");

    const playPause = createControlButton(video.paused ? "Play" : "Pause", async () => {
      if (video.paused) {
        await video.play();
        playPause.textContent = "Pause";
      } else {
        video.pause();
        playPause.textContent = "Play";
      }
    });

    const mute = createControlButton(video.muted ? "Unmute" : "Mute", () => {
      video.muted = !video.muted;
      mirror.muted = video.muted;
      mute.textContent = video.muted ? "Unmute" : "Mute";
    });

    const stretch = createControlButton(state.settings.stretchToFill ? "Keep ratio" : "Stretch", () => {
      const nextFill = mirror.style.objectFit !== "fill";
      mirror.style.objectFit = nextFill ? "fill" : "contain";
      stretch.textContent = nextFill ? "Keep ratio" : "Stretch";
    });

    const fullscreen = createControlButton("Fullscreen", async () => {
      try {
        if (!doc.fullscreenElement) {
          await playerWrap.requestFullscreen();
        } else {
          await doc.exitFullscreen();
        }
      } catch {
        showToast("Fullscreen was blocked. Please click the button directly in the floating player.");
      }
    });

    const resize = createControlButton("Resize +", () => {
      if (typeof pipWindow.resizeBy === "function") {
        pipWindow.resizeBy(120, 70);
      }
    });

    const returnBtn = createControlButton("Return", () => {
      closeFloatingWindow();
    });

    const closeBtn = createControlButton("Close", () => {
      closeFloatingWindow(true);
    });

    [playPause, mute, stretch, fullscreen, resize, returnBtn, closeBtn].forEach((btn) => {
      btn.style.background = state.settings.theme === "light" ? "#fff" : "#2c2c2c";
      btn.style.color = state.settings.theme === "light" ? "#111" : "#fff";
      controls.appendChild(btn);
    });

    playerWrap.appendChild(mirror);
    doc.body.appendChild(playerWrap);
    doc.body.appendChild(controls);

    video.addEventListener("play", () => {
      playPause.textContent = "Pause";
    });
    video.addEventListener("pause", () => {
      playPause.textContent = "Play";
    });

    pipWindow.addEventListener("pagehide", async () => {
      const width = Math.max(320, pipWindow.innerWidth || state.settings.defaultWidth);
      const height = Math.max(180, pipWindow.innerHeight || state.settings.defaultHeight);
      await saveWindowState(width, height);
      state.pipWindow = null;
      state.pipVideoMirror = null;
      state.sourceVideo = null;
    });

    return pipWindow;
  }

  async function fallbackToNativePiP(video) {
    if (!document.pictureInPictureEnabled || typeof video.requestPictureInPicture !== "function") {
      showToast("This browser/site does not allow Picture-in-Picture for this video.");
      return;
    }

    try {
      state.suppressAutoPiPNotice = true;
      await video.requestPictureInPicture();
      showToast("Using native Picture-in-Picture. Custom freeform resizing is limited by browser controls.");
    } catch (error) {
      console.error(error);
      showToast("Picture-in-Picture was blocked by the page or browser.");
    }
  }

  async function openFloatingWindow(videoArg) {
    if (!isCurrentSiteEnabled()) {
      showToast("Always Watch is disabled for this site.");
      return;
    }

    const video = videoArg || state.selectedVideo || [...state.videos].find(isVideoVisible);
    if (!video) {
      showToast("No playable video found on this page.");
      return;
    }

    state.selectedVideo = video;

    try {
      await tryDocumentPiP(video);
    } catch (error) {
      console.warn("Document PiP unavailable, using native PiP fallback:", error);
      await fallbackToNativePiP(video);
    }
  }

  async function closeFloatingWindow(closeNativePiP = false) {
    if (state.pipWindow && !state.pipWindow.closed) {
      state.pipWindow.close();
      state.pipWindow = null;
      state.pipVideoMirror = null;
      state.sourceVideo = null;
    }

    if (closeNativePiP && document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
      } catch {
        // Ignore close errors from host players.
      }
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message?.type) return;

    if (message.type === "alwaysWatch:open") {
      openFloatingWindow().then(() => sendResponse({ ok: true })).catch((error) => {
        sendResponse({ ok: false, error: String(error?.message || error) });
      });
      return true;
    }

    if (message.type === "alwaysWatch:close") {
      closeFloatingWindow(true).then(() => sendResponse({ ok: true }));
      return true;
    }

    if (message.type === "alwaysWatch:status") {
      sendResponse({
        ok: true,
        videoCount: state.videos.size,
        siteEnabled: isCurrentSiteEnabled(),
        hasFloatingWindow: !!state.pipWindow
      });
      return;
    }

    if (message.type === "alwaysWatch:refreshSettings") {
      loadSettings().then(() => {
        for (const [video] of state.floatingButtons) {
          clearButton(video);
        }
        if (state.settings.showFloatingButton && isCurrentSiteEnabled()) {
          scanVideos(document);
        }
        sendResponse({ ok: true });
      });
      return true;
    }
  });

  async function init() {
    await loadSettings();
    scanVideos(document);
    setupObservers();
  }

  init().catch((error) => {
    console.error("Always Watch failed to initialize", error);
  });
})();
