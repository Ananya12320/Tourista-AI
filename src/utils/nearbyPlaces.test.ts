import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonFromText,
  extractPlaceSearchQuery,
  formatInrPrice,
  getFallbackImageCategory,
  haversineDistanceKm,
  sanitizeNearbyPlacesData,
} from './nearbyPlaces';

test('extractPlaceSearchQuery detects explicit nearby places requests and leaves normal place names for Place Card chat flow', () => {
  assert.equal(extractPlaceSearchQuery('places near Gokak'), 'Gokak');
  assert.equal(extractPlaceSearchQuery('nearby places near Gokak Falls'), 'Gokak Falls');
  assert.equal(extractPlaceSearchQuery('nearby places in Belagavi'), 'Belagavi');

  assert.equal(extractPlaceSearchQuery('Gokak'), null);
  assert.equal(extractPlaceSearchQuery('Goa'), null);
  assert.equal(extractPlaceSearchQuery('Taj Mahal'), null);
  assert.equal(extractPlaceSearchQuery('What is the average daily budget for a 2-day Goa trip?'), null);
  assert.equal(extractPlaceSearchQuery('Plan a 5-day itinerary for Coorg'), null);
  assert.equal(extractPlaceSearchQuery('hello'), null);
  assert.equal(extractPlaceSearchQuery('hi'), null);
});

test('haversineDistanceKm computes realistic distances and rejects invalid coordinates', () => {
  // Belagavi to Gokak (~56 km straight line)
  const km = haversineDistanceKm(15.8497, 74.4977, 16.1687, 74.824);
  assert.ok(km !== null && km > 45 && km < 70, `expected ~50-60 km, got ${km}`);
  assert.equal(haversineDistanceKm(null, 74.5, 16.1, 74.8), null);
  assert.equal(haversineDistanceKm(999, 74.5, 16.1, 74.8), null);
});

test('formatInrPrice formats numbers and strings with ₹ first', () => {
  assert.equal(formatInrPrice(0), 'Free');
  assert.equal(formatInrPrice('Free'), 'Free');
  assert.equal(formatInrPrice(500), '₹500 ($6)');
  assert.equal(formatInrPrice('₹300 – ₹600 ($4 – $7)'), '₹300 – ₹600 ($4 – $7)');
});

test('getFallbackImageCategory classifies attraction types accurately', () => {
  assert.equal(getFallbackImageCategory('Gokak Falls waterfall'), 'waterfall');
  assert.equal(getFallbackImageCategory('Yellamma Temple Saundatti'), 'temple');
  assert.equal(getFallbackImageCategory('Baga Beach Goa'), 'beach');
  assert.equal(getFallbackImageCategory('Belagavi Fort heritage'), 'heritage');
  assert.equal(getFallbackImageCategory('Veg restaurant meals'), 'food');
});

test('sanitizeNearbyPlacesData safely handles valid, partial, and malformed payloads', () => {
  assert.equal(sanitizeNearbyPlacesData(null, 'Gokak'), null);
  assert.equal(sanitizeNearbyPlacesData({ found: false }, 'xyz'), null);
  assert.equal(sanitizeNearbyPlacesData({ mainPlace: { name: 'Gokak' }, nearbyPlaces: [] }, 'Gokak'), null);

  const valid = sanitizeNearbyPlacesData(
    {
      mainPlace: {
        name: 'Gokak',
        region: 'Karnataka',
        description: 'Known for Gokak Falls and Karadantu sweets.',
        lat: 16.1687,
        lng: 74.824,
        imageUrl: 'invalid-url',
      },
      nearbyPlaces: [
        {
          name: 'Gokak Falls',
          distanceFromMainKm: '6',
          entryFeeInr: 0,
          bestTimeToVisit: 'Jul – Dec',
        },
      ],
      restaurants: [
        {
          name: 'Shree Sagar',
          diet: 'veg only',
          famousFood: 'Karadantu & Masala Dosa',
          costForTwoInr: 400,
          rating: 4.3,
        },
      ],
      needs: {
        hotels: true,
        petrolPump: { available: true, note: 'On main road' },
      },
    },
    'Gokak',
  );

  assert.ok(valid !== null);
  assert.equal(valid.mainPlace.imageUrl, '');
  assert.equal(valid.nearbyPlaces[0].entryFeeInr, 'Free');
  assert.equal(valid.restaurants[0].diet, 'Veg');
  assert.equal(valid.restaurants[0].costForTwoInr, '₹400 ($5)');
  assert.equal(valid.needs.hotels.available, true);
  assert.equal(valid.needs.hospital.available, true);
});

test('extractJsonFromText parses raw, fenced, and wrapped JSON safely', () => {
  assert.deepEqual(extractJsonFromText('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJsonFromText('Here is JSON:\n```json\n{"b":2}\n```'), { b: 2 });
  assert.deepEqual(extractJsonFromText('Result: {"c":3} done'), { c: 3 });
  assert.equal(extractJsonFromText('not json'), null);
});
