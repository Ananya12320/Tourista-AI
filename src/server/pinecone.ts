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
import {
  isValidPlaceImageUrl,
  lookupKnownPlaceImageUrl,
  resolveDirectPlaceImageUrl,
} from '../utils/placeImages.js';
import { resolvePlaceImageUrl } from './placeImages.js';

const DEFAULT_NAMESPACE = '__default__';
const UPSERT_BATCH_SIZE = 96;
const PINECONE_TIMEOUT_MS = 2500;
const SEARCH_HARD_TIMEOUT_MS = 3000;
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

let seedSyncedThisProcess = false;

export async function ensureSeedPlacesInMongo(
  placesCol: Collection<Document>,
  forceSync = false,
): Promise<void> {
  if (seedSyncedThisProcess && !forceSync) {
    return;
  }

  const now = new Date();
  await placesCol.bulkWrite(
    DEFAULT_SEED_PLACES.map((place) => ({
      updateOne: {
        filter: { slug: place.slug },
        update: {
          $set: {
            name: place.name,
            city: place.city,
            type: place.type,
            description: place.description,
            bestTime: place.bestTime,
            bestTimeToVisit: place.bestTimeToVisit ?? place.bestTime,
            bestSeason: place.bestSeason ?? place.bestTime,
            budget: place.budget,
            country: place.country,
            location: place.location,
            imageUrl: place.imageUrl,
            popularActivities: place.popularActivities,
            isHiddenGem: place.isHiddenGem ?? false,
            crowdLevel: place.crowdLevel ?? (place.isHiddenGem ? 'Low' : 'High'),
            localTip: place.localTip ?? '',
            distanceKm: typeof place.distanceKm === 'number' ? place.distanceKm : 0,
            isIndoor: place.isIndoor ?? false,
            updatedAt: now,
          },
          $setOnInsert: {
            slug: place.slug,
            createdAt: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );

  seedSyncedThisProcess = true;
}

export async function listCatalogPlacesFromMongo(): Promise<NormalizedPlace[]> {
  try {
    const { db } = await connectToDatabase();
    const { places } = getCollections(db);
    await ensureSeedPlacesInMongo(places);
    const docs = await places.find({}).limit(100).toArray();
    const results: NormalizedPlace[] = [];
    for (const raw of docs) {
      const normalized = normalizeMongoPlaceDocument(raw as Record<string, unknown>);
      if (!normalized) continue;
      const directImage = resolveDirectPlaceImageUrl(
        normalized.name,
        normalized.imageUrl,
        normalized.city,
      );
      results.push({
        ...normalized,
        ...(directImage ? { imageUrl: directImage } : {}),
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function repairCollectionImages(
  col: Collection<Document>,
  limit: number,
): Promise<number> {
  const docs = await col.find({}).limit(limit).toArray();
  let updatedCount = 0;

  for (const doc of docs) {
    const name = typeof doc.name === 'string' ? doc.name.trim() : '';
    if (!name) continue;
    const city =
      typeof doc.city === 'string'
        ? doc.city.trim()
        : typeof doc.location === 'string'
          ? doc.location.trim()
          : '';
    const existing = typeof doc.imageUrl === 'string' ? doc.imageUrl.trim() : '';
    const known = lookupKnownPlaceImageUrl(name, city);
    const needsUpdate = !isValidPlaceImageUrl(existing) || (Boolean(known) && existing !== known);

    if (!needsUpdate) continue;

    const resolved = await resolvePlaceImageUrl(name, city, isValidPlaceImageUrl(existing) ? existing : null);
    const nextUrl = resolved ?? '';

    if (nextUrl !== existing) {
      await col.updateOne(
        { _id: doc._id },
        { $set: { imageUrl: nextUrl, updatedAt: new Date() } },
      );
      updatedCount += 1;
    }
  }

  return updatedCount;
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
  updatedImagesCount: number;
  indexName: string;
}> {
  const { client, indexName } = getPineconeClient();
  const { db } = await connectToDatabase();
  const { places, savedPlaces } = getCollections(db);

  await ensureSeedPlacesInMongo(places, true);
  const [repairedPlaces, repairedSaved] = await Promise.all([
    repairCollectionImages(places, 250),
    repairCollectionImages(savedPlaces, 200),
  ]);
  const updatedImagesCount = repairedPlaces + repairedSaved;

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
    return { syncedCount: 0, updatedImagesCount, indexName };
  }

  const meta = await resolveIndexMeta(client, indexName);
  const batches = chunkArray(records, UPSERT_BATCH_SIZE);
  for (const batch of batches) {
    await upsertPineconeDocumentsOrRecords(client, indexName, meta, batch);
  }

  return {
    syncedCount: records.length,
    updatedImagesCount,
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

  const runSearch = async (): Promise<{
    source: 'pinecone' | 'mongodb-fallback' | 'none';
    places: NormalizedPlace[];
  }> => {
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
          const docs = await withTimeout(
            fetchMongoPlacesByIds(ids),
            PINECONE_TIMEOUT_MS,
            'MongoDB fetchMongoPlacesByIds',
          );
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
      const fallbackDocs = await withTimeout(
        searchPlacesInMongoFallback(trimmed, topK),
        PINECONE_TIMEOUT_MS,
        'MongoDB fallback search',
      );
      if (fallbackDocs.length > 0) {
        return { source: 'mongodb-fallback', places: fallbackDocs };
      }
    } catch (err) {
      console.warn('[MongoDB] Fallback place search skipped:', sanitizePineconeError(err));
    }

    return { source: 'none', places: [] };
  };

  try {
    return await withTimeout(
      runSearch(),
      SEARCH_HARD_TIMEOUT_MS,
      'Place search (Pinecone/MongoDB)',
    );
  } catch (err) {
    console.warn('[Search] Exceeded 3s limit, continuing with Gemini:', sanitizePineconeError(err));
    return { source: 'none', places: [] };
  }
}

export async function listHiddenGemsFromMongo(options?: {
  city?: string;
  maxDistanceKm?: number;
  crowdLevel?: string;
}): Promise<NormalizedPlace[]> {
  const maxDistanceKm = options?.maxDistanceKm ?? 10;
  const cityFilter = options?.city?.trim().toLowerCase() || '';
  const crowdFilter = options?.crowdLevel?.trim().toLowerCase() || '';

  const seedFallback = (): NormalizedPlace[] =>
    DEFAULT_SEED_PLACES.filter((p) => {
      if (!p.isHiddenGem) return false;
      if (typeof p.distanceKm === 'number' && p.distanceKm > maxDistanceKm) return false;
      if (cityFilter) {
        const hay = `${p.city} ${p.location} ${p.name}`.toLowerCase();
        if (!hay.includes(cityFilter)) return false;
      }
      if (crowdFilter && (p.crowdLevel || 'Low').toLowerCase() !== crowdFilter) return false;
      return true;
    }).map((p) => ({
      mongoId: p.slug,
      name: p.name,
      city: p.city,
      type: p.type,
      description: p.description,
      bestTime: p.bestTime,
      bestTimeToVisit: p.bestTimeToVisit ?? p.bestTime,
      bestSeason: p.bestSeason ?? p.bestTime,
      budget: p.budget,
      country: p.country,
      location: p.location,
      imageUrl: p.imageUrl,
      popularActivities: p.popularActivities,
      isHiddenGem: true,
      crowdLevel: p.crowdLevel ?? 'Low',
      localTip: p.localTip,
      distanceKm: p.distanceKm,
      isIndoor: p.isIndoor,
    }));

  try {
    const { db } = await connectToDatabase();
    const { places } = getCollections(db);
    await ensureSeedPlacesInMongo(places);

    const filter: Document = { isHiddenGem: true };
    if (cityFilter) {
      const rx = new RegExp(escapeRegexLiteral(cityFilter), 'i');
      filter.$or = [{ city: rx }, { location: rx }, { name: rx }];
    }
    const docs = await withTimeout(
      places.find(filter).limit(50).toArray(),
      PINECONE_TIMEOUT_MS,
      'MongoDB listHiddenGems',
    );
    const results: NormalizedPlace[] = [];
    for (const raw of docs) {
      const norm = normalizeMongoPlaceDocument(raw as Record<string, unknown>);
      if (!norm) continue;
      if (typeof norm.distanceKm === 'number' && norm.distanceKm > maxDistanceKm) continue;
      if (crowdFilter && (norm.crowdLevel || '').toLowerCase() !== crowdFilter) continue;
      const directImage = resolveDirectPlaceImageUrl(norm.name, norm.imageUrl, norm.city);
      results.push({ ...norm, ...(directImage ? { imageUrl: directImage } : {}) });
    }
    return results.length > 0 ? results : seedFallback();
  } catch {
    return seedFallback();
  }
}

export async function listIndoorAlternativesFromMongo(cityOrDest: string): Promise<NormalizedPlace[]> {
  const clean = cityOrDest.trim().toLowerCase();
  const seedMatches = DEFAULT_SEED_PLACES.filter((p) => {
    if (!p.isIndoor) return false;
    if (!clean) return true;
    const hay = `${p.city} ${p.location} ${p.name}`.toLowerCase();
    return (
      hay.includes(clean) ||
      (clean.includes('mysur') && hay.includes('mysor')) ||
      (clean.includes('bangal') && hay.includes('bengal')) ||
      (clean.includes('kodag') && hay.includes('coorg'))
    );
  }).map((p) => ({
    mongoId: p.slug,
    name: p.name,
    city: p.city,
    type: p.type,
    description: p.description,
    bestTime: p.bestTime,
    bestTimeToVisit: p.bestTimeToVisit ?? p.bestTime,
    budget: p.budget,
    country: p.country,
    location: p.location,
    imageUrl: p.imageUrl,
    popularActivities: p.popularActivities,
    isHiddenGem: p.isHiddenGem,
    crowdLevel: p.crowdLevel,
    localTip: p.localTip,
    distanceKm: p.distanceKm,
    isIndoor: true,
  }));

  try {
    const { db } = await connectToDatabase();
    const { places } = getCollections(db);
    await ensureSeedPlacesInMongo(places);
    const docs = await withTimeout(
      places.find({ isIndoor: true }).limit(40).toArray(),
      PINECONE_TIMEOUT_MS,
      'MongoDB listIndoorAlternatives',
    );
    const matched: NormalizedPlace[] = [];
    for (const raw of docs) {
      const norm = normalizeMongoPlaceDocument(raw as Record<string, unknown>);
      if (!norm) continue;
      const hay = `${norm.city} ${norm.location || ''} ${norm.name}`.toLowerCase();
      if (
        !clean ||
        hay.includes(clean) ||
        (clean.includes('mysur') && hay.includes('mysor')) ||
        (clean.includes('bangal') && hay.includes('bengal')) ||
        (clean.includes('kodag') && hay.includes('coorg'))
      ) {
        matched.push(norm);
      }
    }
    return matched.length > 0 ? matched : seedMatches;
  } catch {
    return seedMatches;
  }
}

export async function findPlaceByNameInMongoOrPinecone(
  placeName: string,
  city?: string,
): Promise<NormalizedPlace | null> {
  const cleanName = placeName.trim();
  if (!cleanName || cleanName.toLowerCase() === 'unknown') return null;

  const searchSeed = (): NormalizedPlace | null => {
    const lower = cleanName.toLowerCase();
    const hit = DEFAULT_SEED_PLACES.find(
      (p) =>
        p.name.toLowerCase() === lower ||
        p.name.toLowerCase().includes(lower) ||
        lower.includes(p.name.toLowerCase()),
    );
    if (!hit) return null;
    return {
      mongoId: hit.slug,
      name: hit.name,
      city: hit.city,
      type: hit.type,
      description: hit.description,
      bestTime: hit.bestTime,
      bestTimeToVisit: hit.bestTimeToVisit ?? hit.bestTime,
      bestSeason: hit.bestSeason ?? hit.bestTime,
      budget: hit.budget,
      country: hit.country,
      location: hit.location,
      imageUrl: hit.imageUrl,
      popularActivities: hit.popularActivities,
      isHiddenGem: hit.isHiddenGem,
      crowdLevel: hit.crowdLevel,
      localTip: hit.localTip,
      distanceKm: hit.distanceKm,
      isIndoor: hit.isIndoor,
    };
  };

  try {
    const query = city ? `${cleanName} ${city}` : cleanName;
    const res = await searchPlacesWithPineconeOrFallback(query, 5);
    const lowerName = cleanName.toLowerCase();
    const exactOrClose = res.places.find(
      (p) =>
        p.name.toLowerCase() === lowerName ||
        p.name.toLowerCase().includes(lowerName) ||
        lowerName.includes(p.name.toLowerCase()),
    );
    if (exactOrClose) return exactOrClose;
  } catch {
    // Fall through to seed check
  }

  return searchSeed();
}
