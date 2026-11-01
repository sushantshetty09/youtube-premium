import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createMockDocument, MockNode } from './mock-dom.js';

// Setup mock global environment
const mockDoc = createMockDocument();
global.document = mockDoc;
global.window = {
  addEventListener: () => {},
  removeEventListener: () => {}
};
global.MutationObserver = class {
  observe() {}
  disconnect() {}
};

// Import detector
const { VideoDetector } = await import('../src/detector.js');

describe('VideoDetector', () => {
  it('detects standard video element in DOM', () => {
    const found = [];
    const detector = new VideoDetector({
      onVideoFound: (v) => found.push(v)
    });

    const container = mockDoc.createElement('div');
    mockDoc.body.appendChild(container);

    const video = mockDoc.createElement('video');
    video.src = 'https://example.com/test.mp4';
    container.appendChild(video);

    detector.scan();
    assert.strictEqual(found.length, 1);
    assert.strictEqual(found[0], video);
  });

  it('detects video inside Shadow DOM root', () => {
    const found = [];
    const detector = new VideoDetector({
      onVideoFound: (v) => found.push(v)
    });

    const host = mockDoc.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const shadowVideo = mockDoc.createElement('video');
    shadowVideo.src = 'https://example.com/shadow.mp4';
    shadow.appendChild(shadowVideo);
    mockDoc.body.appendChild(host);

    detector.scan();
    assert.ok(found.includes(shadowVideo), 'Should detect shadow DOM video');
  });

  it('cleans up removed video elements', () => {
    const removed = [];
    const detector = new VideoDetector({
      onVideoRemoved: (v) => removed.push(v)
    });

    const video = mockDoc.createElement('video');
    video.src = 'https://example.com/temp.mp4';
    mockDoc.body.appendChild(video);

    detector.scan();
    assert.strictEqual(detector.detectedVideos.has(video), true);

    mockDoc.body.removeChild(video);
    detector.scan();
    assert.strictEqual(detector.detectedVideos.has(video), false);
    assert.strictEqual(removed.includes(video), true);
  });

  it('selects the active playing video first', () => {
    const detector = new VideoDetector();
    const v1 = mockDoc.createElement('video');
    v1.paused = true;
    v1.videoWidth = 400;
    v1.videoHeight = 300;

    const v2 = mockDoc.createElement('video');
    v2.paused = false; // playing
    v2.readyState = 3;
    v2.videoWidth = 640;
    v2.videoHeight = 360;

    mockDoc.body.appendChild(v1);
    mockDoc.body.appendChild(v2);
    detector.scan();

    const active = detector.getActiveOrPrimaryVideo();
    assert.strictEqual(active, v2, 'Playing video should take precedence');
  });
});
