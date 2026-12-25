'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { buildSearchQuery, pickCatalogMatch } from '@/domain/matching';
import { flattenSetlistToEntries, getSetlistSignature, type Setlist } from '@/domain/setlist';
import { searchCatalog } from '@/client/music/catalog';
import type { AppleMusicTrack } from '@/client/music/types';
import { getErrorMessage } from '@/ui/error-message';
import { matchesReducer, rowsForRerun, toPendingRows, type MatchRow } from './model';

const MAX_CONCURRENT_SEARCHES = 5;
/** Enough results to look past karaoke, live, and cover versions of the same title. */
const CANDIDATES_PER_SONG = 10;
/** After this many failures in a row Apple Music is unreachable, not missing single songs. */
const MAX_CONSECUTIVE_FAILURES = 5;
const CATALOG_SEARCH_FAILED = 'Catalog search failed.';

type CatalogMatch = AppleMusicTrack | null;

/** Search once per distinct query within a run; repeated songs share the same request. */
async function searchEntry(
  entry: MatchRow['setlistEntry'],
  searches: Map<string, Promise<AppleMusicTrack[]>>
): Promise<CatalogMatch> {
  if (!/[\p{L}\p{N}]/u.test(entry.name)) return null;
  const query = buildSearchQuery(entry.name, entry.artist);
  const search = searches.get(query) ?? searchCatalog(query, CANDIDATES_PER_SONG);
  searches.set(query, search);
  return pickCatalogMatch(entry, await search);
}

/**
 * Owns the match rows for one setlist and fills them with automatic catalog suggestions using
 * replenishing workers. Starts one run per setlist content unless restored from a draft.
 */
export function useAutoMatch(setlist: Setlist, initialDraft?: MatchRow[] | null) {
  const [restoredDraft] = useState<MatchRow[] | null>(() => initialDraft ?? null);
  // A draft saved while a run was still in flight resumes searching its pending rows.
  const draftIsSettled =
    restoredDraft !== null && restoredDraft.every((row) => row.status !== 'pending');
  const [matches, dispatch] = useReducer(
    matchesReducer,
    null,
    () => restoredDraft ?? toPendingRows(flattenSetlistToEntries(setlist))
  );
  const [loadingSuggestions, setLoadingSuggestions] = useState(!draftIsSettled);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const runIdRef = useRef(0);
  const runIdCounter = useRef(0);
  const scheduledSignatureRef = useRef<string | null>(null);
  const matchesRef = useRef(matches);
  useLayoutEffect(() => {
    matchesRef.current = matches;
  }, [matches]);
  const signature = useMemo(() => getSetlistSignature(setlist), [setlist]);

  const invalidate = useCallback(() => {
    const nextRunId = runIdCounter.current + 1;
    runIdCounter.current = nextRunId;
    runIdRef.current = nextRunId;
  }, []);

  useEffect(() => invalidate, [invalidate]);

  /**
   * Searches the given row indices with replenishing workers; later runs supersede it. A row whose
   * search fails gets back its track from `previous`.
   */
  const searchRows = useCallback(
    async (rows: MatchRow[], indices: number[], previous: MatchRow[] = []) => {
      const runId = ++runIdCounter.current;
      runIdRef.current = runId;
      const isCurrent = () => runIdRef.current === runId;
      const searches = new Map<string, Promise<AppleMusicTrack[]>>();
      setSuggestionError(null);
      setLoadingSuggestions(true);
      let next = 0;
      let firstFailure: string | null = null;
      let consecutiveFailures = 0;
      const runWorker = async () => {
        while (isCurrent() && next < indices.length) {
          const index = indices[next++] as number;
          const entry = rows[index]?.setlistEntry;
          const earlier = previous[index];
          const samePlace =
            earlier?.setlistEntry.name === entry?.name &&
            earlier?.setlistEntry.artist === entry?.artist;
          let track: CatalogMatch = samePlace ? (earlier?.appleTrack ?? null) : null;
          let failure: string | null = null;
          try {
            if (entry && consecutiveFailures < MAX_CONSECUTIVE_FAILURES) {
              track = await searchEntry(entry, searches);
              consecutiveFailures = 0;
            }
          } catch (error) {
            consecutiveFailures += 1;
            failure = getErrorMessage(error, CATALOG_SEARCH_FAILED) || CATALOG_SEARCH_FAILED;
          }
          if (!isCurrent()) return;
          dispatch({ type: 'autoResult', index, track });
          // Keep the first reason: a configuration or MusicKit load failure fails every row alike.
          if (failure !== null && firstFailure === null) {
            firstFailure = failure;
            console.warn('Automatic matching failed:', failure);
            setSuggestionError(failure);
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(MAX_CONCURRENT_SEARCHES, indices.length) }, runWorker)
      );
      if (isCurrent()) setLoadingSuggestions(false);
    },
    []
  );

  const autoMatchAll = useCallback(async () => {
    const previous = matchesRef.current;
    const rows = rowsForRerun(flattenSetlistToEntries(setlist), previous);
    const open = rows.flatMap((row, index) => (row.status === 'pending' ? [index] : []));
    dispatch({ type: 'reset', rows });
    if (open.length === 0) {
      invalidate();
      setLoadingSuggestions(false);
      return;
    }
    await searchRows(rows, open, previous);
  }, [invalidate, searchRows, setlist]);

  useEffect(() => {
    if (draftIsSettled || scheduledSignatureRef.current === signature) return;
    let started = false;
    const timeoutId = window.setTimeout(() => {
      started = true;
      scheduledSignatureRef.current = signature;
      if (restoredDraft) {
        const pending = restoredDraft.flatMap((row, index) =>
          row.status === 'pending' ? [index] : []
        );
        void searchRows(restoredDraft, pending);
      } else {
        void autoMatchAll();
      }
    }, 0);
    return () => {
      window.clearTimeout(timeoutId);
      if (!started && scheduledSignatureRef.current === signature)
        scheduledSignatureRef.current = null;
      invalidate();
    };
  }, [signature, autoMatchAll, draftIsSettled, invalidate, restoredDraft, searchRows]);

  const choose = useCallback((index: number, track: AppleMusicTrack) => {
    dispatch({ type: 'choose', index, track });
  }, []);
  const skip = useCallback((index: number) => {
    dispatch({ type: 'skip', index });
  }, []);
  const skipUnmatched = useCallback(() => {
    dispatch({ type: 'skipUnmatched' });
  }, []);

  return {
    matches,
    loadingSuggestions,
    suggestionError,
    autoMatchAll,
    invalidate,
    choose,
    skip,
    skipUnmatched,
  };
}
