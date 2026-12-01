import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.window = { addEventListener() {} };
window.parent = window;

const { state } = await import('../../frontend/modules/state.js');
const { setImage } = await import('../../frontend/modules/workspace.js');

test('a late image decode cannot replace a newer mobile image', async () => {
  const previousImageClass = globalThis.Image;
  const previous = {
    imgB64: state.imgB64, originalB64: state.originalB64, imgEl: state.imgEl,
    imgW: state.imgW, imgH: state.imgH,
  };
  const pending = [];
  globalThis.Image = class {
    naturalWidth = 100;
    naturalHeight = 80;
    set src(value) { this.source = value; pending.push(this); }
  };
  try {
    const older = setImage('older', { original: 'older' });
    const newer = setImage('newer', { original: 'newer' });
    pending[1].onload();
    assert.ok(await newer);
    pending[0].onload();
    assert.equal(await older, null);
    assert.equal(state.imgB64, 'newer');
    assert.equal(state.originalB64, 'newer');
  } finally {
    globalThis.Image = previousImageClass;
    Object.assign(state, previous);
  }
});
