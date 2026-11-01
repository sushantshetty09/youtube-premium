/**
 * Always Watch - Video Detector
 * Traverses standard DOM, Shadow DOM, dynamically inserted elements (MutationObserver),
 * and handles SPA navigation events (YouTube, etc.).
 */

class VideoDetector {
  constructor(options = {}) {
    this.onVideoFound = options.onVideoFound || (() => {});
    this.onVideoRemoved = options.onVideoRemoved || (() => {});
    this.detectedVideos = new Set();
    this.observer = null;
    this.checkInterval = null;
  }

  start() {
    this.scan();

    // Observe standard DOM changes
    this.observer = new MutationObserver((mutations) => {
      let shouldScan = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0 || m.removedNodes.length > 0) {
          shouldScan = true;
          break;
        }
      }
      if (shouldScan) {
        this.scan();
      }
    });

    this.observer.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true
    });

    // Handle SPA events (YouTube, Twitch, etc.)
    window.addEventListener('yt-navigate-finish', () => this.scan(), true);
    window.addEventListener('popstate', () => this.scan(), true);
    window.addEventListener('hashchange', () => this.scan(), true);

    // Periodic sweep for lazily loaded players or canvas/video swaps
    this.checkInterval = setInterval(() => this.scan(), 2500);
  }

  stop() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.detectedVideos.clear();
  }

  /**
   * Traverses a root element and recursively scans shadow roots.
   */
  findVideos(root = document) {
    const videos = [];

    const traverse = (node) => {
      if (!node) return;

      // Check if node is a video
      if (node.nodeName === 'VIDEO') {
        videos.push(node);
      }

      // Check shadow root if open or available
      if (node.shadowRoot) {
        traverse(node.shadowRoot);
      }

      // Check children
      if (node.children) {
        for (let i = 0; i < node.children.length; i++) {
          traverse(node.children[i]);
        }
      }
    };

    traverse(root);
    return videos;
  }

  /**
   * Filter out hidden, tiny, or placeholder videos (e.g., ads tracking pixels or 1x1 audio wrappers)
   */
  isValidVideo(video) {
    if (!video || !video.isConnected) return false;

    // Check size heuristics if rendered
    const rect = video.getBoundingClientRect();
    const hasDimensions = (rect.width > 30 && rect.height > 30) || (video.videoWidth > 30 && video.videoHeight > 30);
    const hasSource = Boolean(video.currentSrc || video.src || video.srcObject || video.querySelector('source'));

    // Even if rect is 0 (e.g. hidden tab or initially collapsed player), if it has source or duration it may be valid
    return hasSource || hasDimensions || video.readyState > 0 || !video.paused;
  }

  scan() {
    const currentVideos = this.findVideos(document);
    const validCurrent = new Set();

    for (const v of currentVideos) {
      if (this.isValidVideo(v)) {
        validCurrent.add(v);
        if (!this.detectedVideos.has(v)) {
          this.detectedVideos.add(v);
          this.onVideoFound(v);
        }
      }
    }

    // Check for removed videos
    for (const v of this.detectedVideos) {
      if (!validCurrent.has(v) || !v.isConnected) {
        this.detectedVideos.delete(v);
        this.onVideoRemoved(v);
      }
    }
  }

  getActiveOrPrimaryVideo() {
    // 1. Look for currently playing video
    for (const v of this.detectedVideos) {
      if (!v.paused && !v.ended && v.readyState > 2) {
        return v;
      }
    }

    // 2. Look for largest visible video
    let largest = null;
    let maxArea = 0;
    for (const v of this.detectedVideos) {
      const rect = v.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > maxArea) {
        maxArea = area;
        largest = v;
      }
    }

    if (largest) return largest;

    // 3. Fallback to first detected video
    const it = this.detectedVideos.values().next();
    return it.value || null;
  }
}

// Expose on window for content script usage and tests
if (typeof window !== 'undefined') {
  window.VideoDetector = VideoDetector;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { VideoDetector };
}

// ES Module export for test suites
export { VideoDetector };
