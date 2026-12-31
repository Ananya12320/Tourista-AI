import { Collection, Db, Document, MongoClient, ServerApiVersion } from 'mongodb';
import { extractDatabaseName, normalizeMongoUri, sanitizeMongoError } from './validation.js';

interface CachedMongoState {
  clientPromise: Promise<MongoClient> | null;
  indexesEnsured: boolean;
  uriUsed: string | null;
}

declare global {
  var __touristaMongoCache: CachedMongoState | undefined;
}

const cache: CachedMongoState = globalThis.__touristaMongoCache ?? {
  clientPromise: null,
  indexesEnsured: false,
  uriUsed: null,
};
globalThis.__touristaMongoCache = cache;

export function getMongoUri(): string | null {
  const raw = process.env.MONGODB_URI?.trim();
  if (!raw || raw === 'MY_MONGODB_URI') {
    return null;
  }
  const normalized = normalizeMongoUri(raw);
  return normalized.uri;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (cache.indexesEnsured) return;
  try {
    await Promise.all([
      db.collection('users').createIndex({ uid: 1 }, { unique: true }),
      db.collection('users').createIndex({ email: 1 }, { sparse: true }),
      db.collection('userPrivateInfo').createIndex({ uid: 1 }, { unique: true }),
      db.collection('conversations').createIndex({ id: 1 }, { unique: true }),
      db.collection('conversations').createIndex({ ownerId: 1, updatedAt: -1 }),
      db.collection('messages').createIndex({ conversationId: 1, ownerId: 1, createdAt: 1 }),
      db.collection('trips').createIndex({ id: 1 }, { unique: true }),
      db.collection('trips').createIndex({ ownerId: 1, updatedAt: -1 }),
      db.collection('savedPlaces').createIndex({ id: 1 }, { unique: true }),
      db.collection('savedPlaces').createIndex({ ownerId: 1, createdAt: -1 }),
      db.collection('places').createIndex({ name: 1 }),
      db.collection('places').createIndex({ slug: 1 }, { unique: true, sparse: true }),
      db.collection('places').createIndex({ isHiddenGem: 1, city: 1 }),
      db.collection('photoHistory').createIndex({ id: 1 }, { unique: true }),
      db.collection('photoHistory').createIndex({ ownerId: 1, createdAt: -1 }),
    ]);
    cache.indexesEnsured = true;
  } catch (err) {
    console.warn('[MongoDB] Index creation deferred:', sanitizeMongoError(err));
  }
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing. Please add your MongoDB Atlas connection string in Settings > Secrets.',
    );
  }

  // If MONGODB_URI changed across env updates, reset the cached connection promise
  if (cache.clientPromise && cache.uriUsed !== uri) {
    const oldPromise = cache.clientPromise;
    cache.clientPromise = null;
    cache.indexesEnsured = false;
    void oldPromise.then((c) => c.close()).catch(() => {});
  }

  if (!cache.clientPromise) {
    const client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });

    cache.uriUsed = uri;
    cache.clientPromise = client.connect().catch((err) => {
      cache.clientPromise = null;
      cache.uriUsed = null;
      throw err;
    });
  }

  const client = await cache.clientPromise;
  const dbName = extractDatabaseName(
    uri,
    process.env.MONGODB_DB_NAME?.trim() || 'tourista_ai',
  );
  const db = client.db(dbName);
  void ensureIndexes(db);

  return { client, db };
}

export async function checkDatabaseHealth(): Promise<{
  ok: boolean;
  database: 'connected' | 'unconfigured' | 'error';
  error?: string;
}> {
  const raw = process.env.MONGODB_URI?.trim();
  if (!raw || raw === 'MY_MONGODB_URI') {
    return {
      ok: false,
      database: 'unconfigured',
      error:
        'MONGODB_URI is missing. Please add your MongoDB Atlas connection string in Settings > Secrets.',
    };
  }

  const normalized = normalizeMongoUri(raw);
  if (normalized.hasPlaceholder) {
    return {
      ok: false,
      database: 'error',
      error:
        'MONGODB_URI still contains placeholder brackets (like <db_password>). Replace the placeholder with your actual Atlas Database Access user password in Settings > Secrets.',
    };
  }

  try {
    const { db } = await connectToDatabase();
    await db.command({ ping: 1 });
    return {
      ok: true,
      database: 'connected',
    };
  } catch (err) {
    const msg = sanitizeMongoError(err);
    if (msg.toLowerCase().includes('bad auth') || msg.toLowerCase().includes('authentication failed')) {
      return {
        ok: false,
        database: 'error',
        error:
          'MongoDB Atlas authentication failed (bad auth). Verify your Database Access username and password in Atlas (not your Atlas account login password), ensure special characters are URL-encoded, and update MONGODB_URI in Settings > Secrets.',
      };
    }
    return {
      ok: false,
      database: 'error',
      error: `Unable to connect to MongoDB Atlas: ${msg}`,
    };
  }
}

export interface MongoCollections {
  users: Collection<Document>;
  userPrivateInfo: Collection<Document>;
  conversations: Collection<Document>;
  messages: Collection<Document>;
  trips: Collection<Document>;
  savedPlaces: Collection<Document>;
  places: Collection<Document>;
  photoHistory: Collection<Document>;
}

export function getCollections(db: Db): MongoCollections {
  return {
    users: db.collection('users'),
    userPrivateInfo: db.collection('userPrivateInfo'),
    conversations: db.collection('conversations'),
    messages: db.collection('messages'),
    trips: db.collection('trips'),
    savedPlaces: db.collection('savedPlaces'),
    places: db.collection('places'),
    photoHistory: db.collection('photoHistory'),
  };
}
