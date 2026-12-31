import { Pinecone } from '@pinecone-database/pinecone';
import { Collection, Document, ObjectId } from 'mongodb';
import { DEFAULT_SEED_PLACES } from '../data/seedPlaces.js';
import { connectToDatabase, getCollections } from './mongodb.js';
import {
  NormalizedPlace,
  PineconePlaceRecord,
  buildMongoFallbackSearchTokens,
  buildPineconeRecord,
  chunkArray,
  escapeRegexLiteral,
  extractSearchHitIds,
  normalizeMongoPlaceDocument,
} from './pineconeHelpers.js';

const DEFAULT_NAMESPACE = '__default__';
const UPSERT_BATCH_SIZE = 96;
const PINECONE_TIMEOUT_MS = 6000;
const PINECONE_WRITE_TIMEOUT_MS = 15000;

interface CachedIndexMeta {
  host: string;
  mode: 'documents' | 'records';
  embedField: string;
  dimension?: number;
  metric?: string;
}

interface CachedPineconeState {
  client: Pinecone | null;
  apiKeyUsed: string | null;
  metaByIndex: Record<string, CachedIndexMeta>;
}

declare global {
  var __touristaPineconeCacheV2: CachedPineconeState | undefined;
}

const cache: CachedPineconeState = globalThis.__touristaPineconeCacheV2 ?? {
  client: null,
  apiKeyUsed: null,
  metaByIndex: {},
};
globalThis.__touristaPineconeCacheV2 = cache;

export interface PineconeHealthStatus {
  ok: boolean;
  status: 'connected' | 'unconfigured' | 'error';
  indexName: string;
  dimension?: number;
  metric?: string;
  totalRecordCount?: number;
  error?: string;
}

export function getPineconeConfig(): {
  apiKey: string | null;
  indexName: string;
} {
  const rawKey = process.env.PINECONE_API_KEY?.trim() || '';
  const apiKey =
    !rawKey || rawKey === 'MY_PINECONE_API_KEY' ? null : rawKey;

  const rawIndex = process.env.PINECONE_INDEX?.trim() || '';
  const indexName =
    !rawIndex || rawIndex === 'MY_PINECONE_INDEX' ? 'tourista-places' : rawIndex;

  return { apiKey, indexName };
}

function sanitizePineconeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Pinecone error');
  const { apiKey } = getPineconeConfig();
  if (apiKey && raw.includes(apiKey)) {
    return raw.split(apiKey).join('[redacted]');
  }
  return raw;
}

function getPineconeClient(): {
  client: Pinecone;
  indexName: string;
} {
  const { apiKey, indexName } = getPineconeConfig();
  if (!apiKey) {
    throw new Error(
      'PINECONE_API_KEY is missing. Please add it in Settings > Secrets.',
    );
  }

  if (!cache.client || cache.apiKeyUsed !== apiKey) {
    cache.client = new Pinecone({ apiKey });
    cache.apiKeyUsed = apiKey;
    cache.metaByIndex = {};
  }

  return {
    client: cache.client,
    indexName,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), ms),
    ),
  ]);
}

function inspectSchemaMetadata(indexModel: unknown): Omit<CachedIndexMeta, 'host'> {
  if (!indexModel || typeof indexModel !== 'object') {
    return { mode: 'records', embedField: 'chunk_text' };
  }

  const record = indexModel as Record<string, unknown>;
  const schema = record.schema as { fields?: Record<string, Record<string, unknown>> } | undefined;
  const fields = schema?.fields;

  if (fields && typeof fields === 'object') {
    const fieldKeys = Object.keys(fields);
    for (const key of fieldKeys) {
      const def = fields[key];
      if (def && typeof def === 'object' && 'embed' in def && def.embed && typeof def.embed === 'object') {
        const embedObj = def.embed as { metric?: string; dimension?: number };
        return {
          mode: 'documents',
          embedField: key,
          metric: typeof embedObj.metric === 'string' ? embedObj.metric : undefined,
          dimension: typeof embedObj.dimension === 'number' ? embedObj.dimension : undefined,
        };
      }
    }

    const hasLegacyVectorField = '_values' in fields || '_sparse_values' in fields;
    if (!hasLegacyVectorField && fieldKeys.length > 0) {
      return {
        mode: 'documents',
        embedField: fields.chunk_text ? 'chunk_text' : fieldKeys[0],
      };
    }
  }

  const dimension = typeof record.dimension === 'number' ? record.dimension : undefined;
  const metric = typeof record.metric === 'string' ? record.metric : undefined;
  return {
    mode: 'records',
    embedField: 'chunk_text',
    dimension,
    metric,
  };
}

async function resolveIndexMeta(client: Pinecone, indexName: string): Promise<CachedIndexMeta> {
  const existing = cache.metaByIndex[indexName];
  if (existing && existing.host) {
    return existing;
  }

  const model = await withTimeout(
    client.indexes.describe(indexName),
    PINECONE_TIMEOUT_MS,
    'Pinecone describeIndex',
  );
  const inspected = inspectSchemaMetadata(model);
  const meta: CachedIndexMeta = {
    host: model.host,
    ...inspected,
  };
  cache.metaByIndex[indexName] = meta;
  return meta;
}

export async function checkPineconeHealth(): Promise<PineconeHealthStatus> {
  const { apiKey, indexName } = getPineconeConfig();

  if (!apiKey) {
    return {
      ok: false,
      status: 'unconfigured',
      indexName,
      error:
        'PINECONE_API_KEY is missing. Add PINECONE_API_KEY and PINECONE_INDEX in Settings > Secrets.',
    };
  }

  try {
    const { client } = getPineconeClient();
    const meta = await resolveIndexMeta(client, indexName);

    const index = client.index<PineconePlaceRecord>({
      name: indexName,
      host: meta.host,
      namespace: DEFAULT_NAMESPACE,
    });
    const stats = await withTimeout(
      index.describeIndexStats(),
      PINECONE_TIMEOUT_MS,
      'Pinecone describeIndexStats',
    );

    return {
      ok: true,
      status: 'connected',
      indexName,
      dimension: meta.dimension ?? stats.dimension,
      metric: meta.metric ?? 'cosine',
      totalRecordCount: stats.totalRecordCount ?? 0,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      indexName,
      error: sanitizePineconeError(err),
    };
  }
}

export async function ensureSeedPlacesInMongo(
  placesCol: Collection<Document>,
): Promise<void> {
  const count = await placesCol.countDocuments();
  if (count > 0) return;

  const now = new Date();
  await placesCol.insertMany(
    DEFAULT_SEED_PLACES.map((place) => ({
      ...place,
      createdAt: now,
      updatedAt: now,
    })),
  );
}

export async function getMongoPlacesCount(): Promise<number> {
  try {
    const { db } = await connectToDatabase();
    const { places } = getCollections(db);
    await ensureSeedPlacesInMongo(places);
    return await places.countDocuments();
  } catch {
    return 0;
  }
}

async function upsertPineconeDocumentsOrRecords(
  client: Pinecone,
  indexName: string,
  meta: CachedIndexMeta,
  records: PineconePlaceRecord[],
): Promise<void> {
  const index = client.index<PineconePlaceRecord>({
    name: indexName,
    host: meta.host,
    namespace: DEFAULT_NAMESPACE,
  });

  if (meta.mode === 'documents') {
    await withTimeout(
      index.documents.upsert({ documents: records }),
      PINECONE_WRITE_TIMEOUT_MS,
      'Pinecone documents.upsert',
    );
    return;
  }

  try {
    await withTimeout(
      index.upsertRecords({ records }),
      PINECONE_WRITE_TIMEOUT_MS,
      'Pinecone upsertRecords',
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('documents API') || msg.includes('document schema')) {
      meta.mode = 'documents';
      await withTimeout(
        index.documents.upsert({ documents: records }),
        PINECONE_WRITE_TIMEOUT_MS,
        'Pinecone documents.upsert',
      );
      return;
    }
    throw err;
  }
}

export async function syncAllMongoPlacesToPinecone(): Promise<{
  syncedCount: number;
  indexName: string;
}> {
  const { client, indexName } = getPineconeClient();
  const { db } = await connectToDatabase();
  const { places, savedPlaces } = getCollections(db);

  await ensureSeedPlacesInMongo(places);

  const [placeDocs, savedDocs] = await Promise.all([
    places.find({}).toArray(),
    savedPlaces.find({}).limit(200).toArray(),
  ]);

  const seenIds = new Set<string>();
  const records: PineconePlaceRecord[] = [];

  for (const doc of [...placeDocs, ...savedDocs]) {
    const normalized = normalizeMongoPlaceDocument(doc as Record<string, unknown>);
    if (!normalized) continue;
    if (seenIds.has(normalized.mongoId)) continue;
    seenIds.add(normalized.mongoId);
    records.push(buildPineconeRecord(normalized));
  }

  if (records.length === 0) {
    return { syncedCount: 0, indexName };
  }

  const meta = await resolveIndexMeta(client, indexName);
  const batches = chunkArray(records, UPSERT_BATCH_SIZE);
  for (const batch of batches) {
    await upsertPineconeDocumentsOrRecords(client, indexName, meta, batch);
  }

  return {
    syncedCount: records.length,
    indexName,
  };
}

export async function upsertSinglePlaceToPinecone(
  doc: Record<string, unknown>,
): Promise<{ synced: boolean; error?: string }> {
  const { apiKey, indexName } = getPineconeConfig();
  if (!apiKey || !indexName) {
    return { synced: false, error: 'Pinecone not configured' };
  }

  const normalized = normalizeMongoPlaceDocument(doc);
  if (!normalized) {
    return { synced: false, error: 'Invalid place record' };
  }

  try {
    const { client } = getPineconeClient();
    const meta = await resolveIndexMeta(client, indexName);
    const record = buildPineconeRecord(normalized);
    await upsertPineconeDocumentsOrRecords(client, indexName, meta, [record]);
    return { synced: true };
  } catch (err) {
    const safeErr = sanitizePineconeError(err);
    console.warn('[Pinecone] Single-place sync failed:', safeErr);
    return { synced: false, error: safeErr };
  }
}

async function fetchMongoPlacesByIds(ids: string[]): Promise<NormalizedPlace[]> {
  if (ids.length === 0) return [];
  const { db } = await connectToDatabase();
  const { places, savedPlaces } = getCollections(db);

  const objectIds: ObjectId[] = [];
  for (const id of ids) {
    if (ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id)) {
      objectIds.push(new ObjectId(id));
    }
  }

  const orClauses: Document[] = [{ id: { $in: ids } }, { slug: { $in: ids } }];
  if (objectIds.length > 0) {
    orClauses.unshift({ _id: { $in: objectIds } });
  }

  const [placeDocs, savedDocs] = await Promise.all([
    places.find({ $or: orClauses }).toArray(),
    savedPlaces.find({ $or: orClauses }).toArray(),
  ]);

  const byId = new Map<string, NormalizedPlace>();
  for (const doc of [...placeDocs, ...savedDocs]) {
    const rawDoc = doc as Record<string, unknown>;
    const normalized = normalizeMongoPlaceDocument(rawDoc);
    if (!normalized) continue;
    byId.set(normalized.mongoId, normalized);
    if (typeof rawDoc.id === 'string') {
      byId.set(rawDoc.id, normalized);
    }
    if (typeof rawDoc.slug === 'string') {
      byId.set(rawDoc.slug, normalized);
    }
  }

  const ordered: NormalizedPlace[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const match = byId.get(id);
    if (match && !seen.has(match.mongoId)) {
      seen.add(match.mongoId);
      ordered.push(match);
    }
  }
  return ordered;
}

async function searchPlacesInMongoFallback(
  query: string,
  topK = 5,
): Promise<NormalizedPlace[]> {
  const { db } = await connectToDatabase();
  const { places, savedPlaces } = getCollections(db);
  await ensureSeedPlacesInMongo(places);

  const tokens = buildMongoFallbackSearchTokens(query);
  if (tokens.length === 0) {
    return [];
  }

  const regexList = tokens.map((token) => new RegExp(escapeRegexLiteral(token), 'i'));
  const orFilter: Document[] = [];
  for (const rx of regexList) {
    orFilter.push(
      { name: rx },
      { city: rx },
      { location: rx },
      { type: rx },
      { category: rx },
      { description: rx },
    );
  }

  const [placeDocs, savedDocs] = await Promise.all([
    places.find({ $or: orFilter }).limit(topK).toArray(),
    savedPlaces.find({ $or: orFilter }).limit(topK).toArray(),
  ]);

  const results: NormalizedPlace[] = [];
  const seen = new Set<string>();
  for (const doc of [...placeDocs, ...savedDocs]) {
    const normalized = normalizeMongoPlaceDocument(doc as Record<string, unknown>);
    if (!normalized || seen.has(normalized.mongoId)) continue;
    seen.add(normalized.mongoId);
    results.push(normalized);
    if (results.length >= topK) break;
  }

  return results;
}

export async function searchPlacesWithPineconeOrFallback(
  query: string,
  topK = 5,
): Promise<{
  source: 'pinecone' | 'mongodb-fallback' | 'none';
  places: NormalizedPlace[];
}> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { source: 'none', places: [] };
  }

  const { apiKey, indexName } = getPineconeConfig();
  if (apiKey && indexName) {
    try {
      const { client } = getPineconeClient();
      const meta = await resolveIndexMeta(client, indexName);
      const index = client.index<PineconePlaceRecord>({
        name: indexName,
        host: meta.host,
        namespace: DEFAULT_NAMESPACE,
      });

      let response: unknown;
      if (meta.mode === 'documents') {
        response = await withTimeout(
          index.documents.search({
            scoreBy: [{ type: 'embed', field: meta.embedField, query: trimmed }],
            topK,
            includeFields: ['name', 'city', 'type'],
          }),
          PINECONE_TIMEOUT_MS,
          'Pinecone documents.search',
        );
      } else {
        response = await withTimeout(
          index.searchRecords({
            query: {
              inputs: { text: trimmed },
              topK,
            },
            fields: ['name', 'city', 'type', 'chunk_text'],
          }),
          PINECONE_TIMEOUT_MS,
          'Pinecone searchRecords',
        );
      }

      const ids = extractSearchHitIds(response);
      if (ids.length > 0) {
        const docs = await fetchMongoPlacesByIds(ids);
        if (docs.length > 0) {
          return { source: 'pinecone', places: docs };
        }
      }
    } catch (err) {
      console.warn(
        '[Pinecone] Search failed, falling back to MongoDB search:',
        sanitizePineconeError(err),
      );
    }
  }

  try {
    const fallbackDocs = await searchPlacesInMongoFallback(trimmed, topK);
    if (fallbackDocs.length > 0) {
      return { source: 'mongodb-fallback', places: fallbackDocs };
    }
  } catch (err) {
    console.warn('[MongoDB] Fallback place search skipped:', sanitizePineconeError(err));
  }

  return { source: 'none', places: [] };
}
