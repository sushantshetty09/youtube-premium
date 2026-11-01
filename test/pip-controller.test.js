import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createMockDocument, MockNode } from './mock-dom.js';

const mockDoc = createMockDocument();
global.document = mockDoc;
global.window = {
  documentPictureInPicture: {
    requestWindow: async ({ width, height }) => ({
      innerWidth: width,
      innerHeight: height,
      document: createMockDocument(),
      addEventListener: () => {},
      close: () => {}
    })
  },
  addEventListener: () => {},
  removeEventListener: () => {}
};
global.chrome = {
  runtime: {
    getURL: (p) => p
  },
  storage: {
    sync: {
      set: () => {}
    }
  }
};

const { PipController } = await import('../src/pip-controller.js');

describe('PipController', () => {
  it('detects Document Picture-in-Picture capability', () => {
    assert.strictEqual(PipController.isDocumentPipSupported(), true);
  });

  it('opens Document PiP and preserves aspect ratio', async () => {
    const controller = new PipController();
    const video = mockDoc.createElement('video');
    video.videoWidth = 1920;
    video.videoHeight = 1080;
    mockDoc.body.appendChild(video);

    const result = await controller.requestFloatingWindow(video, {
      defaultWidth: 800,
      keepAspectRatio: true
    });

    assert.strictEqual(result.type, 'documentPip');
    assert.strictEqual(result.window.innerWidth, 800);
    assert.strictEqual(result.window.innerHeight, 450); // 800 / (16/9)
  });

  it('restores video element to original place when closed', async () => {
    const controller = new PipController();
    const container = mockDoc.createElement('div');
    const siblingBefore = mockDoc.createElement('div');
    const siblingAfter = mockDoc.createElement('div');
    const video = mockDoc.createElement('video');

    container.appendChild(siblingBefore);
    container.appendChild(video);
    container.appendChild(siblingAfter);
    mockDoc.body.appendChild(container);

    await controller.requestFloatingWindow(video, { defaultWidth: 640, defaultHeight: 360 });

    // Video should have been moved into PiP window
    assert.strictEqual(video.parentNode !== container, true);

    // Call restore
    controller.restoreVideo();
    assert.strictEqual(video.parentNode, container);
    assert.strictEqual(video.nextSibling, siblingAfter);
  });
});
