import { MongoClient, type Db } from 'mongodb';

const TTS_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days in seconds (2,592,000s)
const AI_SUMMARY_TTL_SECONDS = 24 * 60 * 60; // 24 hours in seconds (86,400s)

declare global {
  var _tareeqMongoClientPromise: Promise<MongoClient> | undefined;
  var _tareeqMongoCooldownUntil: number | undefined;
  var _tareeqMongoTtsIndexEnsured: boolean | undefined;
  var _tareeqMongoAiSummaryIndexEnsured: boolean | undefined;
}

const MONGO_FAILURE_COOLDOWN_MS = 60_000;

/**
 * Returns a serverless-safe singleton MongoClient promise cached on `globalThis`
 * with a short connection timeout and failure cooldown so unreachable MongoDB
 * instances fail fast without blocking serverless execution.
 */
export function getMongoClientPromise(): Promise<MongoClient> {
  if (typeof window !== 'undefined') {
    throw new Error('MongoDB client must never be imported or called in browser bundles.');
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return Promise.reject(new Error('Missing MONGODB_URI environment variable.'));
  }

  if (
    globalThis._tareeqMongoCooldownUntil &&
    Date.now() < globalThis._tareeqMongoCooldownUntil
  ) {
    return Promise.reject(new Error('MongoDB temporarily skipped during cooldown.'));
  }

  if (!globalThis._tareeqMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 800,
      connectTimeoutMS: 800,
    });

    globalThis._tareeqMongoClientPromise = client.connect().catch((error) => {
      globalThis._tareeqMongoClientPromise = undefined;
      globalThis._tareeqMongoCooldownUntil = Date.now() + MONGO_FAILURE_COOLDOWN_MS;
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
 * Ensures required 30-day TTL index on `tts_cache.createdAt`.
 * Safe to call multiple times per process.
 */
export async function ensureTtsCacheIndexes(db: Db): Promise<void> {
  if (globalThis._tareeqMongoTtsIndexEnsured) {
    return;
  }

  try {
    await db.collection('tts_cache').createIndex(
      { createdAt: 1 },
      {
        name: 'tts_cache_createdAt_30d_ttl',
        expireAfterSeconds: TTS_CACHE_TTL_SECONDS,
      }
    );
    await db.collection('tts_cache').createIndex(
      { key: 1 },
      {
        name: 'tts_cache_key_unique',
        unique: true,
      }
    );
    globalThis._tareeqMongoTtsIndexEnsured = true;
  } catch {
    // Ignore index creation errors if permissions are restricted
  }
}

/**
 * Ensures required 24-hour TTL index on `ai_summaries.createdAt`.
 */
export async function ensureAiSummariesIndexes(db: Db): Promise<void> {
  if (globalThis._tareeqMongoAiSummaryIndexEnsured) {
    return;
  }

  try {
    await db.collection('ai_summaries').createIndex(
      { createdAt: 1 },
      {
        name: 'ai_summaries_createdAt_24h_ttl',
        expireAfterSeconds: AI_SUMMARY_TTL_SECONDS,
      }
    );
    await db.collection('ai_summaries').createIndex(
      { key: 1 },
      {
        name: 'ai_summaries_key_unique',
        unique: true,
      }
    );
    globalThis._tareeqMongoAiSummaryIndexEnsured = true;
  } catch {
    // Ignore index creation errors
  }
}
