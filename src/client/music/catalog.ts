import { initMusicKit } from './client';
import { describeMusicError, musicHttpStatus } from './errors';
import type { AppleMusicTrack, MusicKitSearchResponse } from './types';
import { isValidAppleMusicTrack } from './types';

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_MAX_SIZE = 500;
const SEARCH_TIMEOUT_MS = 15_000;
const searchCache = new Map<string, { tracks: AppleMusicTrack[]; expires: number }>();

function evictSearchCache(): void {
  if (searchCache.size <= SEARCH_CACHE_MAX_SIZE) return;

  const now = Date.now();
  for (const [key, entry] of searchCache.entries()) {
    if (now > entry.expires) searchCache.delete(key);
  }

  if (searchCache.size > SEARCH_CACHE_MAX_SIZE) {
    const entries = [...searchCache.entries()].sort((a, b) => a[1].expires - b[1].expires);
    const deleteCount = Math.ceil(entries.length * 0.2);
    for (const [key] of entries.slice(0, deleteCount)) {
      searchCache.delete(key);
    }
  }
}

const isStorefront = (value: string | undefined): value is string =>
  value !== undefined && /^[a-z]{2}$/i.test(value);

/** Before sign-in MusicKit always reports "us", so the browser's region is the better guess. */
function browserStorefront(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region?.toLowerCase();
    return isStorefront(region) ? region : 'us';
  } catch {
    return 'us';
  }
}

type MusicKit = Awaited<ReturnType<typeof initMusicKit>>;
const accountStorefront = (music: MusicKit): string =>
  isStorefront(music.storefrontId) ? music.storefrontId.toLowerCase() : 'us';

/** Storefronts that supplied results, so an export can tell when the account uses another one. */
const searchedStorefronts = new Set<string>();

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Apple Music did not answer in time.')),
          SEARCH_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function toTracks(response: MusicKitSearchResponse | undefined): AppleMusicTrack[] {
  return (response?.results?.songs?.data ?? []).flatMap(({ id, attributes }) => {
    const track = {
      id,
      name: attributes?.name ?? '',
      artistName: attributes?.artistName,
      albumName: attributes?.albumName,
      durationMs: attributes?.durationInMillis,
    };
    return isValidAppleMusicTrack(track) ? [track] : [];
  });
}

async function searchStorefront(
  music: MusicKit,
  storefront: string,
  term: string,
  limit: number
): Promise<AppleMusicTrack[]> {
  const cacheKey = `${storefront}:${term}:${limit}`;
  const entry = searchCache.get(cacheKey);
  if (entry && Date.now() < entry.expires) return entry.tracks;

  evictSearchCache();

  const result = await withTimeout(
    music.api.music(`/v1/catalog/${storefront}/search`, {
      term,
      limit: String(limit),
      types: 'songs',
    })
  );
  const tracks = toTracks(result?.data as MusicKitSearchResponse | undefined);
  searchCache.set(cacheKey, { tracks, expires: Date.now() + SEARCH_CACHE_TTL_MS });
  searchedStorefronts.add(storefront);
  return tracks;
}

/** Search the account's storefront, or the browser's region before sign-in, with a bounded cache. */
export async function searchCatalog(term: string, limit = 5): Promise<AppleMusicTrack[]> {
  const music = await initMusicKit();
  const storefront = music.isAuthorized ? accountStorefront(music) : browserStorefront();
  try {
    try {
      return await searchStorefront(music, storefront, term, limit);
    } catch (error) {
      // Apple Music is not sold in every region a browser can report.
      if (music.isAuthorized || storefront === 'us' || musicHttpStatus(error) !== 404) throw error;
      return await searchStorefront(music, 'us', term, limit);
    }
  } catch (error) {
    const description = describeMusicError(error);
    throw description ? new Error(description, { cause: error }) : error;
  }
}

/**
 * The IDs the signed-in account cannot use because they were found in another region's catalog.
 * Empty when the regions agree, or when Apple does not answer: the export then goes ahead.
 */
export async function findUnavailableTracks(ids: readonly string[]): Promise<string[]> {
  const music = await initMusicKit();
  const storefront = accountStorefront(music);
  if ([...searchedStorefronts].every((searched) => searched === storefront)) return [];
  const unique = [...new Set(ids)];
  const available = new Set<string>();
  try {
    for (let start = 0; start < unique.length; start += 100) {
      const result = await withTimeout(
        music.api.music(`/v1/catalog/${storefront}/songs`, {
          ids: unique.slice(start, start + 100).join(','),
        })
      );
      const songs = (result?.data as { data?: Array<{ id?: unknown }> } | undefined)?.data;
      if (!Array.isArray(songs)) return [];
      for (const song of songs) if (typeof song.id === 'string') available.add(song.id);
    }
  } catch {
    return [];
  }
  return unique.filter((id) => !available.has(id));
}
