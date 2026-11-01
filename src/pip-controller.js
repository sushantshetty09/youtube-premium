/**
 * Always Watch - PiP Controller
 * Manages Document Picture-in-Picture window creation, transferring the video,
 * styling, controls, aspect-ratio constraint, and fallback to native PiP.
 */

class PipController {
  constructor(options = {}) {
    this.options = options;
    this.currentPipWindow = null;
    this.activeVideo = null;
    this.originalParent = null;
    this.originalNextSibling = null;
    this.placeholder = null;
    this.isMuted = false;
    this.isStretch = false;
    this.keepAspect = true;
    this.onCloseCallback = options.onClose || (() => {});
  }

  static isDocumentPipSupported() {
    return typeof window !== 'undefined' && 'documentPictureInPicture' in window;
  }

  static isNativePipSupported() {
    return typeof document !== 'undefined' && 'pictureInPictureEnabled' in document;
  }

  /**
   * Request floating window for video element
   */
  async requestFloatingWindow(video, config = {}) {
    if (!video) throw new Error('No video element provided.');

    this.activeVideo = video;
    this.keepAspect = config.keepAspectRatio !== undefined ? config.keepAspectRatio : true;
    this.isStretch = config.stretchToFill !== undefined ? config.stretchToFill : false;

    // Prefer Document Picture-in-Picture API for full custom window controls & resizing
    if (PipController.isDocumentPipSupported() && config.preferredMode !== 'nativePip' && config.preferredMode !== 'inPageOverlay') {
      try {
        return await this.openDocumentPip(video, config);
      } catch (err) {
        console.warn('[Always Watch] Document PiP failed, attempting fallback:', err);
        // Fall back to next mechanism
      }
    }

    // Fall back to native Picture-in-Picture API
    if (PipController.isNativePipSupported() && config.preferredMode !== 'inPageOverlay') {
      try {
        return await this.openNativePip(video);
      } catch (err) {
        console.warn('[Always Watch] Native PiP failed, fallback to in-page overlay:', err);
      }
    }

    // Fall back to in-page overlay
    if (window.FloatingOverlay) {
      const overlay = new window.FloatingOverlay();
      return overlay.open(video, config);
    }

    throw new Error('Neither Document PiP, Native PiP, nor In-Page overlay could be initialized.');
  }

  async openDocumentPip(video, config = {}) {
    // Determine initial dimensions
    let initialWidth = config.rememberWindowSize && config.lastWidth ? config.lastWidth : (config.defaultWidth || 640);
    let initialHeight = config.rememberWindowSize && config.lastHeight ? config.lastHeight : (config.defaultHeight || 360);

    // If video aspect ratio is known and keepAspect is requested
    const videoAspect = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16 / 9);
    if (this.keepAspect && video.videoWidth && video.videoHeight && !config.lastHeight) {
      initialHeight = Math.round(initialWidth / videoAspect);
    }

    // Request Document Picture-in-Picture window
    const pipWindow = await window.documentPictureInPicture.requestWindow({
      width: initialWidth,
      height: initialHeight
    });

    this.currentPipWindow = pipWindow;

    // Copy stylesheet or link tags to PiP document for proper fonts and rendering
    [...(document.styleSheets || [])].forEach((sheet) => {
      try {
        const cssRules = [...sheet.cssRules].map((rule) => rule.cssText).join('');
        const style = pipWindow.document.createElement('style');
        style.textContent = cssRules;
        pipWindow.document.head.appendChild(style);
      } catch (e) {
        // Cross-origin stylesheet, link it directly
        if (sheet.href) {
          const link = pipWindow.document.createElement('link');
          link.rel = 'stylesheet';
          link.type = sheet.type;
          link.media = sheet.media;
          link.href = sheet.href;
          pipWindow.document.head.appendChild(link);
        }
      }
    });

    // Inject our PiP window stylesheet
    const pipStyleLink = pipWindow.document.createElement('link');
    pipStyleLink.rel = 'stylesheet';
    pipStyleLink.href = chrome.runtime.getURL('src/pip-window.css');
    pipWindow.document.head.appendChild(pipStyleLink);

    pipWindow.document.title = document.title ? `${document.title} - Always Watch` : 'Always Watch';

    if (config.theme === 'light') {
      pipWindow.document.body.classList.add('light-theme');
    }

    // Store original position and create placeholder in original DOM
    this.originalParent = video.parentNode;
    this.originalNextSibling = video.nextSibling;

    this.placeholder = document.createElement('div');
    this.placeholder.className = 'always-watch-placeholder';
    const rect = video.getBoundingClientRect();
    this.placeholder.style.width = rect.width ? `${rect.width}px` : '100%';
    this.placeholder.style.height = rect.height ? `${rect.height}px` : '360px';
    this.placeholder.innerHTML = `
      <div style="font-weight:600; margin-bottom:4px;">Playing in Always Watch window</div>
      <div style="font-size:12px; opacity:0.8;">Window is floating and freely resizable.</div>
      <button type="button" id="always-watch-return-btn">Return Video Here</button>
    `;

    const returnBtn = this.placeholder.querySelector('#always-watch-return-btn');
    returnBtn.addEventListener('click', () => {
      this.closeDocumentPip();
    });

    if (this.originalParent) {
      this.originalParent.insertBefore(this.placeholder, this.originalNextSibling);
    }

    // Build container in PiP Window
    const container = pipWindow.document.createElement('div');
    container.id = 'pip-container';

    // Top bar
    const topBar = pipWindow.document.createElement('div');
    topBar.className = 'pip-top-bar';
    topBar.innerHTML = `
      <div class="pip-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        <span>${document.title || 'Always Watch Player'}</span>
      </div>
      <button class="pip-btn" id="pip-close-btn" title="Return to page">
        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;

    // Video wrapper
    const videoWrapper = pipWindow.document.createElement('div');
    videoWrapper.id = 'video-wrapper';
    if (this.isStretch) {
      videoWrapper.classList.add('stretch-mode');
    }

    // Move video into PiP window
    videoWrapper.appendChild(video);

    // Bottom controls
    const controlsBar = pipWindow.document.createElement('div');
    controlsBar.className = 'pip-controls-bar';
    controlsBar.innerHTML = `
      <div class="pip-control-group">
        <button class="pip-btn" id="pip-play-btn" title="Play / Pause">
          <svg id="pip-play-icon" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
        </button>
        <button class="pip-btn" id="pip-mute-btn" title="Mute / Unmute">
          <svg id="pip-mute-icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
        </button>
      </div>
      <div class="pip-control-group">
        <button class="pip-btn" id="pip-aspect-btn" title="Toggle Aspect Ratio Lock">
          <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
        </button>
        <button class="pip-btn" id="pip-stretch-btn" title="Toggle Stretch to Fill">
          <svg viewBox="0 0 24 24"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
        </button>
        <button class="pip-btn" id="pip-fullscreen-btn" title="Fullscreen">
          <svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
        </button>
      </div>
    `;

    container.appendChild(topBar);
    container.appendChild(videoWrapper);
    container.appendChild(controlsBar);
    pipWindow.document.body.appendChild(container);

    // Setup wire-ups and event listeners
    const playBtn = controlsBar.querySelector('#pip-play-btn');
    const muteBtn = controlsBar.querySelector('#pip-mute-btn');
    const aspectBtn = controlsBar.querySelector('#pip-aspect-btn');
    const stretchBtn = controlsBar.querySelector('#pip-stretch-btn');
    const fsBtn = controlsBar.querySelector('#pip-fullscreen-btn');
    const closeBtn = topBar.querySelector('#pip-close-btn');

    const updatePlayState = () => {
      const isPaused = video.paused;
      playBtn.innerHTML = isPaused
        ? '<svg viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>'
        : '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    };

    const updateMuteState = () => {
      muteBtn.innerHTML = video.muted
        ? '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
        : '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    };

    video.addEventListener('play', updatePlayState);
    video.addEventListener('pause', updatePlayState);
    video.addEventListener('volumechange', updateMuteState);
    updatePlayState();
    updateMuteState();

    playBtn.addEventListener('click', () => {
      if (video.paused) {
        video.play().catch(e => console.warn('[Always Watch] Play error:', e));
      } else {
        video.pause();
      }
    });

    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
    });

    aspectBtn.addEventListener('click', () => {
      this.keepAspect = !this.keepAspect;
      aspectBtn.classList.toggle('active', this.keepAspect);
      if (this.keepAspect && video.videoWidth && video.videoHeight) {
        const aspect = video.videoWidth / video.videoHeight;
        const curWidth = pipWindow.innerWidth;
        const targetHeight = Math.round(curWidth / aspect);
        if (typeof pipWindow.resizeTo === 'function') {
          pipWindow.resizeTo(curWidth, targetHeight);
        }
      }
    });
    if (this.keepAspect) aspectBtn.classList.add('active');

    stretchBtn.addEventListener('click', () => {
      this.isStretch = !this.isStretch;
      videoWrapper.classList.toggle('stretch-mode', this.isStretch);
      stretchBtn.classList.toggle('active', this.isStretch);
    });
    if (this.isStretch) stretchBtn.classList.add('active');

    fsBtn.addEventListener('click', () => {
      if (!pipWindow.document.fullscreenElement) {
        container.requestFullscreen().catch((err) => {
          console.warn('[Always Watch] Fullscreen request error:', err);
        });
      } else {
        pipWindow.document.exitFullscreen().catch((err) => {
          console.warn('[Always Watch] Exit fullscreen error:', err);
        });
      }
    });

    closeBtn.addEventListener('click', () => {
      pipWindow.close();
    });

    // Save window dimensions on resize
    let resizeTimer = null;
    pipWindow.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (config.rememberWindowSize && chrome.storage && chrome.storage.sync) {
          chrome.storage.sync.set({
            lastWidth: pipWindow.innerWidth,
            lastHeight: pipWindow.innerHeight
          });
        }
      }, 500);
    });

    // Cleanup when PiP window is closed
    pipWindow.addEventListener('pagehide', () => {
      this.restoreVideo();
      this.currentPipWindow = null;
      this.onCloseCallback();
    });

    return { type: 'documentPip', window: pipWindow };
  }

  async openNativePip(video) {
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
    }
    const pipWindow = await video.requestPictureInPicture();

    const onLeave = () => {
      video.removeEventListener('leavepictureinpicture', onLeave);
      this.onCloseCallback();
    };
    video.addEventListener('leavepictureinpicture', onLeave);

    return { type: 'nativePip', window: pipWindow };
  }

  closeDocumentPip() {
    if (this.currentPipWindow) {
      this.currentPipWindow.close();
    } else {
      this.restoreVideo();
    }
  }

  restoreVideo() {
    if (this.activeVideo && this.originalParent) {
      if (this.originalNextSibling && this.originalNextSibling.parentNode === this.originalParent) {
        this.originalParent.insertBefore(this.activeVideo, this.originalNextSibling);
      } else {
        this.originalParent.appendChild(this.activeVideo);
      }
    }

    if (this.placeholder && this.placeholder.parentNode) {
      this.placeholder.parentNode.removeChild(this.placeholder);
      this.placeholder = null;
    }
  }
}

if (typeof window !== 'undefined') {
  window.PipController = PipController;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PipController };
}

// ES Module export for test suites
export { PipController };
