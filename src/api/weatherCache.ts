const CACHE_PREFIX = "weather-explorer-cache-v1:";
const MAX_CACHE_ENTRIES = 10;

interface CacheEntry<T> {
  data: T;
  savedAt: number;
}

export interface CacheReadResult<T> {
  entry: CacheEntry<T> | null;
  warning: string | null;
}

const READ_WARNING = "Saved weather data could not be read in this browser.";
const WRITE_WARNING = "Weather data could not be cached in this browser.";

export function readWeatherCache<T>(
  key: string,
  isData: (value: unknown) => value is T,
): CacheReadResult<T> {
  try {
    const stored = window.localStorage.getItem(CACHE_PREFIX + key);
    if (stored === null) return { entry: null, warning: null };
    // Browser storage is untrusted; validate both metadata and the payload.
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("savedAt" in parsed) ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt) ||
      parsed.savedAt > Date.now() ||
      !("data" in parsed) ||
      !isData(parsed.data)
    ) {
      throw new Error("Invalid cached weather data");
    }
    return {
      entry: { data: parsed.data, savedAt: parsed.savedAt },
      warning: null,
    };
  } catch (error) {
    console.error("Could not read the weather cache:", error);
    return { entry: null, warning: READ_WARNING };
  }
}

export function writeWeatherCache<T>(key: string, data: T): string | null {
  try {
    const storage = window.localStorage;
    const cacheKey = CACHE_PREFIX + key;
    const keys = Object.keys(storage).filter(
      (storedKey) =>
        storedKey.startsWith(CACHE_PREFIX) && storedKey !== cacheKey,
    );
    // Write first so a failed save does not discard an existing entry.
    storage.setItem(cacheKey, JSON.stringify({ data, savedAt: Date.now() }));
    if (keys.length >= MAX_CACHE_ENTRIES) {
      storage.removeItem(keys[0]);
    }
    return null;
  } catch (error) {
    console.error("Could not write the weather cache:", error);
    return WRITE_WARNING;
  }
}
