import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMongoFallbackSearchTokens,
  buildPineconeRecord,
  chunkArray,
  escapeRegexLiteral,
  extractSearchHitIds,
  formatPlaceChunkText,
  formatPlacesRagContext,
  normalizeMongoPlaceDocument,
} from './pineconeHelpers';

test('formatPlaceChunkText combines all place fields in readable order', () => {
  const text = formatPlaceChunkText({
    name: 'Coorg (Kodagu)',
    city: 'Madikeri, Coorg',
    type: 'Hill Stations & Waterfalls',
    description: 'Misty coffee plantations and Abbey Falls.',
    bestTime: 'October to March',
    budget: '₹25,000 - ₹55,000 ($350 - $750)',
  });

  assert.equal(
    text,
    'Place: Coorg (Kodagu) | City: Madikeri, Coorg | Type: Hill Stations & Waterfalls | Description: Misty coffee plantations and Abbey Falls. | Best time to visit: October to March | Budget: ₹25,000 - ₹55,000 ($350 - $750)',
  );
});

test('normalizeMongoPlaceDocument and buildPineconeRecord preserve MongoDB _id and required metadata', () => {
  const fakeObjectId = {
    toString: () => '65f1a2b3c4d5e6f708192021',
  };
  const normalized = normalizeMongoPlaceDocument({
    _id: fakeObjectId,
    name: 'Goa',
    city: 'Goa',
    type: 'Beaches',
    description: 'Golden beaches and Portuguese heritage.',
    best_time: 'November to February',
    estimatedBudget: '₹35,000 - ₹75,000',
  });

  assert.ok(normalized);
  assert.equal(normalized.mongoId, '65f1a2b3c4d5e6f708192021');
  assert.equal(normalized.bestTime, 'November to February');

  const record = buildPineconeRecord(normalized);
  assert.equal(record._id, '65f1a2b3c4d5e6f708192021');
  assert.equal(record.name, 'Goa');
  assert.equal(record.city, 'Goa');
  assert.equal(record.type, 'Beaches');
  assert.equal(record.chunk_text.includes('Best time to visit: November to February'), true);
});

test('extractSearchHitIds safely extracts unique hit IDs from Pinecone searchRecords output', () => {
  const ids = extractSearchHitIds({
    result: {
      hits: [
        { _id: '65f1a2b3c4d5e6f708192021', _score: 0.92, fields: { name: 'Goa' } },
        { _id: '65f1a2b3c4d5e6f708192021', _score: 0.89, fields: { name: 'Goa' } },
        { _id: '65f1a2b3c4d5e6f708192022', _score: 0.85, fields: { name: 'Coorg' } },
        { _score: 0.1 },
      ],
    },
  });

  assert.deepEqual(ids, ['65f1a2b3c4d5e6f708192021', '65f1a2b3c4d5e6f708192022']);

  const docIds = extractSearchHitIds({
    matches: [
      { _id: '65f1a2b3c4d5e6f708192031', _score: 0.94, name: 'Jaipur' },
      { _id: '65f1a2b3c4d5e6f708192032', _score: 0.88, name: 'Manali' },
    ],
  });
  assert.deepEqual(docIds, ['65f1a2b3c4d5e6f708192031', '65f1a2b3c4d5e6f708192032']);
  assert.deepEqual(extractSearchHitIds(null), []);
});

test('buildMongoFallbackSearchTokens filters stop words and escapeRegexLiteral neutralizes regex operators', () => {
  const tokens = buildMongoFallbackSearchTokens('Tell me the best time to visit Jaipur palaces!');
  assert.deepEqual(tokens, ['jaipur', 'palaces']);
  assert.equal(escapeRegexLiteral('a+b*(c)?'), 'a\\+b\\*\\(c\\)\\?');
});

test('formatPlacesRagContext formats concise RAG prompt block and chunkArray batches cleanly', () => {
  const block = formatPlacesRagContext(
    [
      {
        mongoId: '1',
        name: 'Kyoto',
        city: 'Kyoto',
        type: 'Temples & Cultural',
        description: 'Fushimi Inari shrines',
        bestTime: 'March to May',
        budget: '₹1,00,000 - ₹2,00,000',
      },
    ],
    'pinecone',
  );
  assert.equal(block.includes('Retrieved verified travel place context (pinecone):'), true);
  assert.equal(block.includes('1. Kyoto'), true);
  assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});
