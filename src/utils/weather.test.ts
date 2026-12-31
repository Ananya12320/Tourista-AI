import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDefaultItinerary,
  buildTripDateList,
  buildWeatherAlert,
  classifyWeatherCode,
  diffItineraryDay,
  getSeasonalWeatherEstimate,
} from './weather.js';

test('buildWeatherAlert triggers above 60% rain or >= 36C heat', () => {
  assert.equal(buildWeatherAlert(2, 55, 29), null);
  const rain = buildWeatherAlert(2, 65, 28);
  assert.equal(rain?.type, 'rain');
  assert.match(rain?.message || '', /Day 2/);

  const heat = buildWeatherAlert(3, 10, 38);
  assert.equal(heat?.type, 'extreme-heat');
  assert.match(heat?.message || '', /Day 3/);
});

test('classifyWeatherCode maps WMO codes cleanly', () => {
  assert.equal(classifyWeatherCode(0).weatherKind, 'sunny');
  assert.equal(classifyWeatherCode(61).weatherKind, 'rain');
  assert.equal(classifyWeatherCode(95).weatherKind, 'storm');
});

test('getSeasonalWeatherEstimate clearly labels fallback source', () => {
  const monsoonGoa = getSeasonalWeatherEstimate('Goa', '2026-07-15', 1);
  assert.equal(monsoonGoa.source, 'seasonal-estimate');
  assert.equal(monsoonGoa.sourceLabel, 'Seasonal estimate');
  assert.equal(monsoonGoa.alert?.type, 'rain');

  const winterMysore = getSeasonalWeatherEstimate('Mysore', '2026-12-10', 1);
  assert.equal(winterMysore.alert, null);
});

test('buildTripDateList and buildDefaultItinerary produce bounded daily schedules', () => {
  const dates = buildTripDateList('2026-12-01', '2026-12-03');
  assert.deepEqual(dates, ['2026-12-01', '2026-12-02', '2026-12-03']);

  const itinerary = buildDefaultItinerary('Mysore', 12000, '2026-12-01', '2026-12-03');
  assert.equal(itinerary.length, 3);
  assert.ok(itinerary[0].activities.length >= 3);
});

test('diffItineraryDay flags swapped activities accurately', () => {
  const [day1] = buildDefaultItinerary('Mysore', 9000, '2026-07-01', '2026-07-01');
  const updated = {
    ...day1,
    activities: day1.activities.map((a, i) =>
      i === 2 ? { ...a, title: 'Jaganmohan Palace Art Gallery', isOutdoor: false } : a,
    ),
  };
  const diff = diffItineraryDay(day1, updated);
  assert.equal(diff[0].changed, false);
  assert.equal(diff[2].changed, true);
  assert.equal(diff[2].after, 'Jaganmohan Palace Art Gallery');
});
