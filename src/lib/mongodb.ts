import { MongoClient, type Db } from 'mongodb';

const PLACES_CACHE_TTL_SECONDS = 86400; // 24 hours

declare global {
  var _tareeqMongoClientPromise: Promise<MongoClient> | undefined;
  var _tareeqMongoIndexesEnsured: boolean | undefined;
}

/**
 * Returns a serverless-safe singleton MongoClient promise cached on `globalThis`
 * so Vercel warm lambdas reuse connections across invocations.
 */
export function getMongoClientPromise(): Promise<MongoClient> {
  if (typeof window !== 'undefined') {
    throw new Error('MongoDB client must never be imported or called in browser bundles.');
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }

  if (!globalThis._tareeqMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    // Cache the promise for warm lambdas, but drop it on failure so a later
    // invocation can reconnect (e.g. Atlas cluster was paused/restarted).
    globalThis._tareeqMongoClientPromise = client.connect().catch((error) => {
      globalThis._tareeqMongoClientPromise = undefined;
      throw error;
    });
  }

  return globalThis._tareeqMongoClientPromise;
}

/**
 * Returns the connected MongoDB database instance (defaults to `tareeq`).
 */
export async function getMongoDb(dbName = 'tareeq'): Promise<Db> {
  const client = await getMongoClientPromise();
  return client.db(dbName);
}

/**
 * Ensures required MongoDB indexes exist, including the 24-hour TTL index
 * on `places_cache.updatedAt`. Safe to call multiple times per process.
 */
export async function ensureIndexes(dbName = 'tareeq'): Promise<void> {
  if (globalThis._tareeqMongoIndexesEnsured) {
    return;
  }

  const db = await getMongoDb(dbName);
  await db.collection('places_cache').createIndex(
    { updatedAt: 1 },
    {
      name: 'places_cache_updatedAt_ttl',
      expireAfterSeconds: PLACES_CACHE_TTL_SECONDS,
    }
  );

  globalThis._tareeqMongoIndexesEnsured = true;
}
