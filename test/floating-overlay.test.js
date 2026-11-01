import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createMockDocument } from './mock-dom.js';

const mockDoc = createMockDocument();
global.document = mockDoc;
global.window = {
  innerWidth: 1920,
  innerHeight: 1080,
  addEventListener: () => {},
  removeEventListener: () => {}
};
global.chrome = {
  storage: {
    sync: {
      set: () => {}
    }
  }
};

const { FloatingOverlay } = await import('../src/floating-overlay.js');

describe('FloatingOverlay', () => {
  it('creates an in-page floating window overlay element', () => {
    const overlay = new FloatingOverlay();
    const video = mockDoc.createElement('video');
    video.videoWidth = 1280;
    video.videoHeight = 720;
    mockDoc.body.appendChild(video);

    const res = overlay.open(video, {
      defaultWidth: 640,
      keepAspectRatio: true
    });

    assert.strictEqual(res.type, 'inPageOverlay');
    assert.ok(mockDoc.body.children.includes(overlay.overlayEl), 'Overlay appended to document body');
    assert.strictEqual(overlay.overlayEl.style.width, '640px');
    assert.strictEqual(overlay.overlayEl.style.height, '360px'); // 640 / (16/9)
  });

  it('restores video upon closing overlay', () => {
    const overlay = new FloatingOverlay();
    const container = mockDoc.createElement('div');
    const video = mockDoc.createElement('video');
    container.appendChild(video);
    mockDoc.body.appendChild(container);

    overlay.open(video, { defaultWidth: 500, defaultHeight: 300 });
    assert.strictEqual(video.parentNode !== container, true);

    overlay.close();
    assert.strictEqual(video.parentNode, container);
  });
});
