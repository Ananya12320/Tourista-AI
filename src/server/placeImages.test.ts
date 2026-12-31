import test from 'node:test';
import assert from 'node:assert/strict';
import { isRelevantImageResultTitle } from './placeImages.js';

test('isRelevantImageResultTitle accepts exact landmark pages and rejects city-wide fallback pages', () => {
  assert.equal(isRelevantImageResultTitle('Mysore Palace', 'Mysore Palace', 'Mysore'), true);
  assert.equal(
    isRelevantImageResultTitle('Chamundeshwari Temple', 'Chamundeshwari Temple', 'Mysore'),
    true,
  );
  assert.equal(
    isRelevantImageResultTitle('File:Brindavan Gardens Mysore.jpg', 'Brindavan Gardens', 'Mysore'),
    true,
  );
  // Restaurant in Mysore must NEVER match the city article "Mysore"
  assert.equal(isRelevantImageResultTitle('Mysore', 'Hotel Mylari', 'Mysore'), false);
  assert.equal(isRelevantImageResultTitle('Mysore Palace', 'Hotel Mylari', 'Mysore'), false);
  // Taj Mahal must NEVER match Chamundeshwari Temple
  assert.equal(
    isRelevantImageResultTitle('Taj Mahal', 'Chamundeshwari Temple', 'Mysore'),
    false,
  );
});
