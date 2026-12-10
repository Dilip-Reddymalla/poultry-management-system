/**
 * Offline audio cache for read-aloud clips.
 *
 * Audio files are fetched lazily on first play (so only used clips are stored)
 * and kept in the Cache API so they can be replayed while offline. If an entry
 * is missing or was cleared (e.g. browser storage eviction), the next play
 * detects the miss, re-downloads it, and stores it again.
 *
 * Each clip is materialized to a Blob URL so playback does not depend on the
 * network once cached.
 */

const CACHE_NAME = "poultry-audio-v1";

// key: original request URL -> Blob URL
const objectUrlCache = new Map<string, string>();

function canUseCache(): boolean {
  return typeof caches !== "undefined";
}

/**
 * Return a playable blob URL for the given clip request URL, fetching and
 * caching it on first use. Re-fetches if the cached copy is missing.
 */
export async function getAudioUrl(requestUrl: string): Promise<string> {
  const existing = objectUrlCache.get(requestUrl);
  if (existing) return existing;

  let response: Response | undefined;

  if (canUseCache()) {
    try {
      const cache = await caches.open(CACHE_NAME);
      response = await cache.match(requestUrl);
      if (!response || !response.ok) {
        response = await fetch(requestUrl);
        if (response.ok) {
          await cache.put(requestUrl, response.clone());
        }
      }
    } catch {
      response = undefined;
    }
  }

  if (!response) {
    response = await fetch(requestUrl);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  objectUrlCache.set(requestUrl, objectUrl);
  return objectUrl;
}

/** Forget a cached clip (used if a playback error points to a corrupt entry). */
export async function invalidateAudioUrl(requestUrl: string): Promise<void> {
  const existing = objectUrlCache.get(requestUrl);
  if (existing) {
    try {
      URL.revokeObjectURL(existing);
    } catch {
      // ignore
    }
    objectUrlCache.delete(requestUrl);
  }
  if (canUseCache()) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(requestUrl);
    } catch {
      // ignore
    }
  }
}
