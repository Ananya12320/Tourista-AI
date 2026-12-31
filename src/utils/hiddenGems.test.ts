import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractCityKey,
  findHiddenGemsNear,
  getCrowdBadgeStyle,
  isHiddenGemsQuery,
  matchesExploreFilter,
  normalizeCrowdLevel,
} from './hiddenGems.js';

test('normalizeCrowdLevel handles variants safely', () => {
  assert.equal(normalizeCrowdLevel('low'), 'Low');
  assert.equal(normalizeCrowdLevel('Medium'), 'Medium');
  assert.equal(normalizeCrowdLevel('BUSY'), 'High');
  assert.equal(normalizeCrowdLevel('unknown'), undefined);
});

test('getCrowdBadgeStyle returns green, yellow/amber, and red styles', () => {
  assert.match(getCrowdBadgeStyle('Low').bgClass, /emerald/);
  assert.match(getCrowdBadgeStyle('Medium').bgClass, /amber/);
  assert.match(getCrowdBadgeStyle('High').bgClass, /rose/);
});

test('matchesExploreFilter supports all four Explore filters', () => {
  const famous = { isHiddenGem: false, crowdLevel: 'High' as const };
  const hiddenLow = { isHiddenGem: true, crowdLevel: 'Low' as const };
  const hiddenMed = { isHiddenGem: true, crowdLevel: 'Medium' as const };

  assert.equal(matchesExploreFilter(famous, 'all'), true);
  assert.equal(matchesExploreFilter(famous, 'famous'), true);
  assert.equal(matchesExploreFilter(hiddenLow, 'famous'), false);
  assert.equal(matchesExploreFilter(hiddenLow, 'hidden'), true);
  assert.equal(matchesExploreFilter(famous, 'hidden'), false);
  assert.equal(matchesExploreFilter(hiddenLow, 'low-crowd'), true);
  assert.equal(matchesExploreFilter(hiddenMed, 'low-crowd'), false);
});

test('isHiddenGemsQuery detects hidden gem and low-crowd prompts', () => {
  assert.equal(isHiddenGemsQuery('less crowded places in Mysore'), true);
  assert.equal(isHiddenGemsQuery('hidden places near Mysore Palace'), true);
  assert.equal(isHiddenGemsQuery('offbeat spots in Goa'), true);
  assert.equal(isHiddenGemsQuery('book a flight to Delhi'), false);
});

test('extractCityKey normalizes aliases and findHiddenGemsNear enforces 10 km limit', () => {
  assert.equal(extractCityKey('Mysore Palace'), 'mysore');
  assert.equal(extractCityKey('Bangalore'), 'bengaluru');
  assert.equal(extractCityKey('Kodagu'), 'coorg');

  const sample = [
    { name: 'Karanji Lake', city: 'Mysore', isHiddenGem: true, distanceKm: 2.5, crowdLevel: 'Low' as const },
    { name: 'Far Lake', city: 'Mysore', isHiddenGem: true, distanceKm: 18, crowdLevel: 'Low' as const },
    { name: 'Mysore Palace', city: 'Mysore', isHiddenGem: false, distanceKm: 0, crowdLevel: 'High' as const },
    { name: 'Fontainhas', city: 'Goa', isHiddenGem: true, distanceKm: 1.2, crowdLevel: 'Low' as const },
  ];

  const gems = findHiddenGemsNear(sample, 'Mysuru', 10);
  assert.equal(gems.length, 1);
  assert.equal(gems[0].name, 'Karanji Lake');
});
