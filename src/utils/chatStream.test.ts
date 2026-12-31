import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_TIMEOUT_MS,
  PRIMARY_CHAT_MODEL,
  FALLBACK_CHAT_MODEL,
  formatSseEvent,
  getFriendlyAiError,
  isSimpleTravelQuestion,
  normalizeCacheKey,
  parseSseBuffer,
  shouldFetchPlaceOrTripContext,
} from './chatStream';

test('uses gemini-3.5-flash-lite as primary and gemini-helium as fallback model with 30s timeout', () => {
  assert.equal(PRIMARY_CHAT_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(FALLBACK_CHAT_MODEL, 'gemini-helium');
  assert.equal(CHAT_TIMEOUT_MS, 30_000);
});

test('normalizeCacheKey collapses whitespace and casing per language', () => {
  assert.equal(
    normalizeCacheKey('en', '  Best   beaches in   Goa  '),
    'en::best beaches in goa',
  );
  assert.notEqual(
    normalizeCacheKey('kn', 'Goa'),
    normalizeCacheKey('hi', 'Goa'),
  );
});

test('parseSseBuffer extracts complete events including status and keeps partial remainder', () => {
  const chunk1 =
    formatSseEvent({ type: 'status', text: 'Searching places...' }) +
    formatSseEvent({ type: 'meta', cached: false, model: PRIMARY_CHAT_MODEL }) +
    formatSseEvent({ type: 'delta', text: 'Hello ' }) +
    'data: {"type":"delta","te';

  const first = parseSseBuffer(chunk1);
  assert.equal(first.events.length, 3);
  assert.deepEqual(first.events[0], { type: 'status', text: 'Searching places...' });
  assert.deepEqual(first.events[1], {
    type: 'meta',
    cached: false,
    model: 'gemini-3.5-flash-lite',
  });
  assert.deepEqual(first.events[2], { type: 'delta', text: 'Hello ' });
  assert.equal(first.remainder, 'data: {"type":"delta","te');

  const second = parseSseBuffer(
    first.remainder + 'xt":"Goa!"}\n\n' + formatSseEvent({ type: 'done', reply: 'Hello Goa!' }),
  );
  assert.equal(second.events.length, 2);
  assert.deepEqual(second.events[0], { type: 'delta', text: 'Goa!' });
  assert.deepEqual(second.events[1], { type: 'done', reply: 'Hello Goa!' });
  assert.equal(second.remainder, '');
});

test('getFriendlyAiError maps raw errors into clear messages', () => {
  assert.match(getFriendlyAiError(new Error('Request timed out')), /30s timeout/i);
  assert.match(
    getFriendlyAiError(new Error('Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.')),
    /GEMINI_API_KEY/i,
  );
  assert.match(
    getFriendlyAiError(new Error('404 models/gemini-2.5-flash is no longer available')),
    /temporarily unavailable/i,
  );
  assert.match(getFriendlyAiError(new Error('429 RESOURCE_EXHAUSTED')), /rate limits/i);
  assert.match(getFriendlyAiError(new Error('Request failed with status 500.')), /server/i);
  assert.match(getFriendlyAiError(new Error('The AI model returned an empty response.')), /empty response/i);
  assert.match(getFriendlyAiError(new Error('Unknown glitch')), /Please try again/i);
});

test('isSimpleTravelQuestion identifies short queries', () => {
  assert.equal(isSimpleTravelQuestion('Top 3 places in Coorg?'), true);
  assert.equal(isSimpleTravelQuestion('a'.repeat(200)), false);
});

test('shouldFetchPlaceOrTripContext skips greetings and generic non-place advice', () => {
  assert.equal(shouldFetchPlaceOrTripContext('hi'), false);
  assert.equal(shouldFetchPlaceOrTripContext('thank you!'), false);
  assert.equal(shouldFetchPlaceOrTripContext('what should I pack for a trip?'), false);
  assert.equal(shouldFetchPlaceOrTripContext('Plan a 3-day trip to Mysore'), true);
  assert.equal(shouldFetchPlaceOrTripContext('places near Gokak'), true);
});
