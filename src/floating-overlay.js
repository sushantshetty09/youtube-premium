/**
 * Always Watch - In-Page Draggable & Resizable Floating Overlay
 * Used as a fallback when Document Picture-in-Picture or OS windowing
 * is unavailable, providing an on-top floating player with complete freedom
 * of position, 8-direction corner/edge resizing, aspect ratio lock, and controls.
 */

class FloatingOverlay {
  constructor(options = {}) {
    this.options = options;
    this.overlayEl = null;
    this.activeVideo = null;
    this.originalParent = null;
    this.originalNextSibling = null;
    this.placeholder = null;
    this.keepAspect = true;
    this.isStretch = false;
    this.onCloseCallback = options.onClose || (() => {});

    // State for drag and resize
    this.isDragging = false;
    this.isResizing = false;
    this.resizeDirection = null;
    this.startX = 0;
    this.startY = 0;
    this.startWidth = 0;
    this.startHeight = 0;
    this.startLeft = 0;
    this.startTop = 0;

    this.onMouseMove = this.handleMouseMove.bind(this);
    this.onMouseUp = this.handleMouseUp.bind(this);
  }

  open(video, config = {}) {
    if (this.overlayEl) {
      this.close();
    }

    this.activeVideo = video;
    this.keepAspect = config.keepAspectRatio !== undefined ? config.keepAspectRatio : true;
    this.isStretch = config.stretchToFill !== undefined ? config.stretchToFill : false;

    // Create placeholder in original DOM
    this.originalParent = video.parentNode;
    this.originalNextSibling = video.nextSibling;

    this.placeholder = document.createElement('div');
    this.placeholder.className = 'always-watch-placeholder';
    const rect = video.getBoundingClientRect();
    this.placeholder.style.width = rect.width ? `${rect.width}px` : '100%';
    this.placeholder.style.height = rect.height ? `${rect.height}px` : '360px';
    this.placeholder.innerHTML = `
      <div style="font-weight:600; margin-bottom:4px;">Playing in Floating Overlay</div>
      <div style="font-size:12px; opacity:0.8;">Overlay is draggable and resizable.</div>
      <button type="button" id="always-watch-overlay-return-btn">Return Video Here</button>
    `;

    this.placeholder.querySelector('#always-watch-overlay-return-btn').addEventListener('click', () => {
      this.close();
    });

    if (this.originalParent) {
      this.originalParent.insertBefore(this.placeholder, this.originalNextSibling);
    }

    // Determine dimensions and coordinates
    const initialWidth = config.rememberWindowSize && config.lastWidth ? config.lastWidth : (config.defaultWidth || 560);
    const videoAspect = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16 / 9);
    let initialHeight = config.rememberWindowSize && config.lastHeight ? config.lastHeight : (config.defaultHeight || 315);
    if (this.keepAspect && (!config.rememberWindowSize || !config.lastHeight)) {
      initialHeight = Math.round(initialWidth / videoAspect);
    }

    let left = config.rememberWindowSize && config.lastLeft !== null && config.lastLeft !== undefined
      ? config.lastLeft
      : (window.innerWidth - initialWidth - 24);
    let top = config.rememberWindowSize && config.lastTop !== null && config.lastTop !== undefined
      ? config.lastTop
      : (window.innerHeight - initialHeight - 24);

    // Bound coordinates
    left = Math.max(10, Math.min(window.innerWidth - 100, left));
    top = Math.max(10, Math.min(window.innerHeight - 80, top));

    // Build Overlay Container
    const overlay = document.createElement('div');
    overlay.className = 'always-watch-overlay';
    if (config.theme === 'light') {
      overlay.classList.add('always-watch-theme-light');
    }
    overlay.style.width = `${initialWidth}px`;
    overlay.style.height = `${initialHeight}px`;
    overlay.style.left = `${left}px`;
    overlay.style.top = `${top}px`;

    // Header / Draggable Bar
    const header = document.createElement('div');
    header.className = 'always-watch-overlay-header';
    header.innerHTML = `
      <div class="always-watch-overlay-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        <span>Always Watch</span>
      </div>
      <div class="always-watch-overlay-actions">
        <button class="always-watch-icon-btn" id="overlay-min-btn" title="Return to page">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    `;

    // Video Container
    const videoContainer = document.createElement('div');
    videoContainer.className = 'always-watch-overlay-video-container';
    if (this.isStretch) {
      videoContainer.classList.add('stretch-mode');
    }
    videoContainer.appendChild(video);

    // Bottom Controls
    const controls = document.createElement('div');
    controls.className = 'always-watch-overlay-controls';
    controls.innerHTML = `
      <div class="always-watch-control-group">
        <button class="always-watch-icon-btn" id="overlay-play-btn" title="Play / Pause">
          <svg id="overlay-play-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
        </button>
        <button class="always-watch-icon-btn" id="overlay-mute-btn" title="Mute / Unmute">
          <svg id="overlay-mute-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
        </button>
      </div>
      <div class="always-watch-control-group">
        <button class="always-watch-icon-btn" id="overlay-aspect-btn" title="Toggle Aspect Ratio Lock">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
        </button>
        <button class="always-watch-icon-btn" id="overlay-stretch-btn" title="Toggle Stretch to Fill">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
        </button>
        <button class="always-watch-icon-btn" id="overlay-fs-btn" title="Fullscreen">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
        </button>
      </div>
    `;

    // 8-Directional Resize Handles
    const handles = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
    handles.forEach((dir) => {
      const handle = document.createElement('div');
      handle.className = `always-watch-resize-handle always-watch-resize-${dir}`;
      handle.dataset.direction = dir;
      overlay.appendChild(handle);

      handle.addEventListener('mousedown', (e) => this.startResize(e, dir));
    });

    overlay.appendChild(header);
    overlay.appendChild(videoContainer);
    overlay.appendChild(controls);
    document.body.appendChild(overlay);

    this.overlayEl = overlay;
    this.videoContainer = videoContainer;

    // Dragging logic
    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      this.isDragging = true;
      this.startX = e.clientX;
      this.startY = e.clientY;
      const b = overlay.getBoundingClientRect();
      this.startLeft = b.left;
      this.startTop = b.top;

      window.addEventListener('mousemove', this.onMouseMove);
      window.addEventListener('mouseup', this.onMouseUp);
      e.preventDefault();
    });

    // Control button handlers
    const playBtn = controls.querySelector('#overlay-play-btn');
    const muteBtn = controls.querySelector('#overlay-mute-btn');
    const aspectBtn = controls.querySelector('#overlay-aspect-btn');
    const stretchBtn = controls.querySelector('#overlay-stretch-btn');
    const fsBtn = controls.querySelector('#overlay-fs-btn');
    const minBtn = header.querySelector('#overlay-min-btn');

    const updatePlayState = () => {
      playBtn.innerHTML = video.paused
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    };

    const updateMuteState = () => {
      muteBtn.innerHTML = video.muted
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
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
      aspectBtn.style.color = this.keepAspect ? '#38bdf8' : '';
      if (this.keepAspect && video.videoWidth && video.videoHeight) {
        const aspect = video.videoWidth / video.videoHeight;
        const curW = this.overlayEl.offsetWidth;
        this.overlayEl.style.height = `${Math.round(curW / aspect)}px`;
      }
    });
    if (this.keepAspect) aspectBtn.style.color = '#38bdf8';

    stretchBtn.addEventListener('click', () => {
      this.isStretch = !this.isStretch;
      videoContainer.classList.toggle('stretch-mode', this.isStretch);
      stretchBtn.style.color = this.isStretch ? '#38bdf8' : '';
    });
    if (this.isStretch) stretchBtn.style.color = '#38bdf8';

    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        overlay.requestFullscreen().catch(e => console.warn('[Always Watch] Fullscreen error:', e));
      } else {
        document.exitFullscreen().catch(e => console.warn('[Always Watch] Exit fullscreen error:', e));
      }
    });

    minBtn.addEventListener('click', () => {
      this.close();
    });

    return { type: 'inPageOverlay', element: overlay };
  }

  startResize(e, direction) {
    this.isResizing = true;
    this.resizeDirection = direction;
    this.startX = e.clientX;
    this.startY = e.clientY;
    const b = this.overlayEl.getBoundingClientRect();
    this.startWidth = b.width;
    this.startHeight = b.height;
    this.startLeft = b.left;
    this.startTop = b.top;

    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    e.preventDefault();
    e.stopPropagation();
  }

  handleMouseMove(e) {
    if (this.isDragging && this.overlayEl) {
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      const newLeft = Math.max(0, Math.min(window.innerWidth - 60, this.startLeft + dx));
      const newTop = Math.max(0, Math.min(window.innerHeight - 40, this.startTop + dy));
      this.overlayEl.style.left = `${newLeft}px`;
      this.overlayEl.style.top = `${newTop}px`;
    } else if (this.isResizing && this.overlayEl) {
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      const dir = this.resizeDirection;
      const minW = 220;
      const minH = 140;

      let newW = this.startWidth;
      let newH = this.startHeight;
      let newLeft = this.startLeft;
      let newTop = this.startTop;

      if (dir.includes('e')) newW = Math.max(minW, this.startWidth + dx);
      if (dir.includes('s')) newH = Math.max(minH, this.startHeight + dy);
      if (dir.includes('w')) {
        const potentialW = this.startWidth - dx;
        if (potentialW >= minW) {
          newW = potentialW;
          newLeft = this.startLeft + dx;
        }
      }
      if (dir.includes('n')) {
        const potentialH = this.startHeight - dy;
        if (potentialH >= minH) {
          newH = potentialH;
          newTop = this.startTop + dy;
        }
      }

      // Constrain aspect ratio if locked and resizing corners
      if (this.keepAspect && this.activeVideo && this.activeVideo.videoWidth && this.activeVideo.videoHeight) {
        const aspect = this.activeVideo.videoWidth / this.activeVideo.videoHeight;
        if (dir === 'se' || dir === 'nw' || dir === 'ne' || dir === 'sw') {
          newH = Math.round(newW / aspect);
        }
      }

      this.overlayEl.style.width = `${newW}px`;
      this.overlayEl.style.height = `${newH}px`;
      this.overlayEl.style.left = `${newLeft}px`;
      this.overlayEl.style.top = `${newTop}px`;
    }
  }

  handleMouseUp() {
    if (this.isDragging || this.isResizing) {
      this.isDragging = false;
      this.isResizing = false;
      window.removeEventListener('mousemove', this.onMouseMove);
      window.removeEventListener('mouseup', this.onMouseUp);

      // Save geometry in storage
      if (this.overlayEl && chrome.storage && chrome.storage.sync) {
        const b = this.overlayEl.getBoundingClientRect();
        chrome.storage.sync.set({
          lastWidth: Math.round(b.width),
          lastHeight: Math.round(b.height),
          lastLeft: Math.round(b.left),
          lastTop: Math.round(b.top)
        });
      }
    }
  }

  close() {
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

    if (this.overlayEl && this.overlayEl.parentNode) {
      this.overlayEl.parentNode.removeChild(this.overlayEl);
      this.overlayEl = null;
    }

    this.onCloseCallback();
  }
}

if (typeof window !== 'undefined') {
  window.FloatingOverlay = FloatingOverlay;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FloatingOverlay };
}

// ES Module export for test suites
export { FloatingOverlay };
