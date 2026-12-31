import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KNOWN_LANDMARK_IMAGES,
  buildPlaceImageSearchQuery,
  isDisallowedGenericImageUrl,
  isValidPlaceImageUrl,
  lookupKnownPlaceImageUrl,
  normalizeWikimediaImageUrl,
  resolveDirectPlaceImageUrl,
} from './placeImages';

test('rejects all Unsplash placeholder URLs', () => {
  assert.equal(
    isDisallowedGenericImageUrl('https://images.unsplash.com/photo-1602216056096-3b40cc0c9944'),
    true,
  );
  assert.equal(
    isDisallowedGenericImageUrl('https://source.unsplash.com/1200x600/?Mysore%20Palace'),
    true,
  );
  assert.equal(
    isValidPlaceImageUrl('https://images.unsplash.com/photo-1582510003544-4d00b7f74220'),
    false,
  );
});

test('resolves exact Mysore landmarks to their own real Wikimedia images', () => {
  const palace = lookupKnownPlaceImageUrl('Mysore Palace', 'Mysore');
  const temple = lookupKnownPlaceImageUrl('Chamundeshwari Temple', 'Mysore');
  const gardens = lookupKnownPlaceImageUrl('Brindavan Gardens', 'Mysore');
  const cathedral = lookupKnownPlaceImageUrl("St. Philomena's Cathedral", 'Mysore');
  const zoo = lookupKnownPlaceImageUrl('Mysore Zoo', 'Mysore');

  assert.equal(palace, KNOWN_LANDMARK_IMAGES['mysore palace']);
  assert.equal(temple, KNOWN_LANDMARK_IMAGES['chamundeshwari temple']);
  assert.equal(gardens, KNOWN_LANDMARK_IMAGES['brindavan gardens']);
  assert.equal(cathedral, KNOWN_LANDMARK_IMAGES['st philomenas cathedral']);
  assert.equal(zoo, KNOWN_LANDMARK_IMAGES['mysore zoo']);

  assert.notEqual(palace, temple);
  assert.notEqual(temple, KNOWN_LANDMARK_IMAGES['taj mahal']);
  assert.notEqual(palace, KNOWN_LANDMARK_IMAGES['kerala backwaters']);
});

test('never reuses city monument photos for unrelated sub-places or restaurants', () => {
  assert.equal(lookupKnownPlaceImageUrl('Hotel Mylari', 'Mysore'), null);
  assert.equal(lookupKnownPlaceImageUrl('RRR Mess Mysore', 'Mysore'), null);
  assert.equal(
    resolveDirectPlaceImageUrl(
      'Hotel Mylari',
      'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944',
      'Mysore',
    ),
    null,
  );
});

test('resolveDirectPlaceImageUrl strips bad Unsplash primaryUrl and picks real place image', () => {
  const resolved = resolveDirectPlaceImageUrl(
    'Chamundeshwari Temple',
    'https://images.unsplash.com/photo-1524492412937-b28074a5d7da',
    'Mysore',
  );
  assert.equal(resolved, KNOWN_LANDMARK_IMAGES['chamundeshwari temple']);
});

test('buildPlaceImageSearchQuery builds "<place name> <city>" query accurately', () => {
  assert.equal(
    buildPlaceImageSearchQuery('Chamundeshwari Temple', 'Mysore'),
    'Chamundeshwari Temple Mysore',
  );
  assert.equal(buildPlaceImageSearchQuery('Mysore', 'Mysore'), 'Mysore');
  assert.equal(buildPlaceImageSearchQuery('Gokak Falls'), 'Gokak Falls');
});

test('normalizeWikimediaImageUrl normalizes thumb host and removes tracking query params', () => {
  assert.equal(
    normalizeWikimediaImageUrl(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg?utm_source=en.wikipedia.org',
    ),
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg',
  );
});
