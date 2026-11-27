import { ensureIndexes, getMongoDb } from '@/lib/mongodb';

const COLLECTION_NAME = 'places_cache';

export interface CachedNearbyPlacesDocument<T = unknown> {
  cellKey: string;
  payload: T;
  updatedAt: Date;
}

/**
 * Builds a deterministic spatial cache key quantized to ~110m grid cells (3 decimal places).
 */
export function buildSpatialCellKey(
  lat: number,
  lng: number,
  radius: number,
  status?: string | null
): string {
  const qLat = lat.toFixed(3);
  const qLng = lng.toFixed(3);
  const tierKey = status ?? 'all';
  return `places:${qLat}:${qLng}:${radius}:${tierKey}`;
}

/**
 * Fetches cached nearby places for a spatial cell key from MongoDB Atlas.
 * Returns null on cache miss or if MongoDB is unavailable.
 */
export async function getCachedNearbyPlaces<T = unknown>(
  cellKey: string
): Promise<T | null> {
  if (!process.env.MONGODB_URI) {
    return null;
  }

  try {
    await ensureIndexes();
    const db = await getMongoDb();
    const doc = await db
      .collection<CachedNearbyPlacesDocument<T>>(COLLECTION_NAME)
      .findOne({ cellKey });

    return doc ? doc.payload : null;
  } catch (error) {
    console.warn('[places-cache] Failed to read cache:', error);
    return null;
  }
}

/**
 * Upserts nearby places payload into MongoDB Atlas `places_cache` with `updatedAt`
 * for 24-hour TTL expiration.
 */
export async function setCachedNearbyPlaces<T = unknown>(
  cellKey: string,
  payload: T
): Promise<boolean> {
  if (!process.env.MONGODB_URI) {
    return false;
  }

  try {
    await ensureIndexes();
    const db = await getMongoDb();
    await db.collection<CachedNearbyPlacesDocument<T>>(COLLECTION_NAME).updateOne(
      { cellKey },
      {
        $set: {
          cellKey,
          payload,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
    return true;
  } catch (error) {
    console.warn('[places-cache] Failed to write cache:', error);
    return false;
  }
}
