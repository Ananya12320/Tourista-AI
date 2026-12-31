import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampConfidence,
  shouldAskForClearerPhoto,
  validatePhotoBase64Input,
} from './photoToPlace.js';

test('validatePhotoBase64Input accepts valid JPEG and rejects SVG/corrupt data', () => {
  const sampleBase64 = Buffer.from('hello-image-bytes').toString('base64');
  const ok = validatePhotoBase64Input('image/jpeg', `data:image/jpeg;base64,${sampleBase64}`);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.mimeType, 'image/jpeg');
    assert.equal(ok.base64Data, sampleBase64);
  }

  const badMime = validatePhotoBase64Input('image/svg+xml', sampleBase64);
  assert.equal(badMime.ok, false);

  const empty = validatePhotoBase64Input('image/png', '');
  assert.equal(empty.ok, false);
});

test('shouldAskForClearerPhoto triggers below 50% confidence or unknown place', () => {
  assert.equal(shouldAskForClearerPhoto('Mysore Palace', 88), false);
  assert.equal(shouldAskForClearerPhoto('Mysore Palace', 42), true);
  assert.equal(shouldAskForClearerPhoto('Unknown', 90), true);
});

test('clampConfidence handles 0-1 and out-of-range values', () => {
  assert.equal(clampConfidence(0.84), 84);
  assert.equal(clampConfidence(150), 100);
  assert.equal(clampConfidence(-5), 0);
  assert.equal(clampConfidence('bad'), 0);
});
