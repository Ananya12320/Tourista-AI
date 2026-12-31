import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectionsUrl,
  buildUnsplashFallbackUrl,
  calculateDriveHours,
  formatDistanceSummary,
  parsePlaceDetectionJson,
  sanitizeDetectedPlaceName,
  shouldSkipPlaceDetection,
} from './placeCard';

test('shouldSkipPlaceDetection skips greetings and allows real place queries', () => {
  assert.equal(shouldSkipPlaceDetection('hi'), true);
  assert.equal(shouldSkipPlaceDetection('Thank you!'), true);
  assert.equal(shouldSkipPlaceDetection('hello'), true);
  assert.equal(shouldSkipPlaceDetection('Gokak Falls'), false);
  assert.equal(shouldSkipPlaceDetection('tell me about Hampi temple'), false);
  assert.equal(shouldSkipPlaceDetection('best time to visit Manali'), false);
  assert.equal(shouldSkipPlaceDetection('Paris'), false);
});

test('calculateDriveHours uses km / 40 with safe minimum', () => {
  assert.equal(calculateDriveHours(80), 2);
  assert.equal(calculateDriveHours(60), 1.5);
  assert.equal(calculateDriveHours(1), 0.1);
});

test('formatDistanceSummary formats km and drive hours accurately', () => {
  assert.equal(
    formatDistanceSummary(null),
    '___ km from your location • Approx ___ hr by car',
  );
  assert.equal(
    formatDistanceSummary(120),
    '120 km from your location • Approx 3 hr by car',
  );
  assert.equal(
    formatDistanceSummary(60),
    '60 km from your location • Approx 1.5 hr by car',
  );
});

test('buildDirectionsUrl prefers lat,lng and falls back to place name', () => {
  assert.equal(
    buildDirectionsUrl(27.1751, 78.0421, 'Taj Mahal'),
    'https://www.google.com/maps/dir/?api=1&destination=27.1751%2C78.0421',
  );
  assert.equal(
    buildDirectionsUrl(null, null, 'Taj Mahal'),
    'https://www.google.com/maps/dir/?api=1&destination=Taj%20Mahal',
  );
});

test('buildUnsplashFallbackUrl encodes place name with travel keyword', () => {
  assert.equal(
    buildUnsplashFallbackUrl('Gokak Falls'),
    'https://source.unsplash.com/1200x600/?Gokak%20Falls%2Ctravel',
  );
});

test('parsePlaceDetectionJson and sanitizeDetectedPlaceName handle edge cases', () => {
  assert.equal(parsePlaceDetectionJson('{"placeName": "Hampi"}'), 'Hampi');
  assert.equal(parsePlaceDetectionJson('```json\n{"placeName": "Manali"}\n```'), 'Manali');
  assert.equal(parsePlaceDetectionJson('{"placeName": null}'), null);
  assert.equal(sanitizeDetectedPlaceName('none'), null);
  assert.equal(sanitizeDetectedPlaceName(''), null);
});
