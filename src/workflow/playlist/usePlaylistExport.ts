'use client';

import { useMemo, useRef, useState } from 'react';
import { createSelectionSignature, dedupeTrackIdsOrdered } from '@/domain/matching';
import { buildPlaylistName, type Setlist } from '@/domain/setlist';
import { getErrorMessage } from '@/ui/error-message';
import { findUnavailableTracks } from '@/client/music/catalog';
import { addTracksToLibraryPlaylist, createLibraryPlaylist } from '@/client/music/playlist';
import { isMusicKitAuthorized } from '@/client/music/client';
import type { ExportOptions } from '@/workflow/journey';
import type { MatchRow } from '@/workflow/matching/model';
import {
  getAddProgress,
  readCreateUnknown,
  readResume,
  shouldDiscardResume,
  writeCreateUnknown,
  writeResume,
  type ResumeState,
} from './resume';

/** A finished export, with the name and size that were really written. */
export interface CreatedPlaylist {
  id: string;
  url?: string;
  name: string;
  count: number;
}

export interface UsePlaylistExportParams {
  setlist: Setlist;
  matchRows: MatchRow[];
  /** Options from an earlier visit to this step. */
  options?: ExportOptions;
  onOptionsChange?: (options: ExportOptions) => void;
}

export interface PlaylistExport {
  loading: boolean;
  error: string | null;
  /** An earlier export made, or may have made, a playlist: creating again needs a confirmation. */
  createOutcomeUnknown: boolean;
  addTracksError: string | null;
  needsAuth: boolean;
  /** Set only once Apple Music confirmed every track. */
  created: CreatedPlaylist | null;
  resumeState: ResumeState | null;
  /** The name in the field; an empty field means `defaultName`. */
  playlistName: string;
  defaultName: string;
  setPlaylistName: (value: string) => void;
  dedupeTracks: boolean;
  setDedupeTracks: (value: boolean) => void;
  selectedSongIds: string[];
  /** Repeated tracks in the selection, whether or not duplicates are being removed. */
  duplicateCount: number;
  songIds: string[];
  create: () => Promise<void>;
  addRemaining: () => Promise<void>;
  /** Continue the interrupted write after the user connected Apple Music. */
  authorized: () => Promise<void>;
}

const selectedIdsOf = (matchRows: MatchRow[]): string[] =>
  matchRows.flatMap((row) => (row.appleTrack ? [row.appleTrack.id] : []));

const earlierCreateMessage = (name: string | undefined): string =>
  `An earlier attempt may already have created this playlist${name ? ` as “${name}”` : ''}. Check your Apple Music library before creating it again.`;

const earlierPartialMessage = (name: string): string =>
  `An earlier export already created the playlist “${name}”, but not all of its songs were confirmed. It cannot be continued with a different selection. Check your Apple Music library before creating another playlist.`;
const earlierExportMessage = (name: string): string =>
  `You already created the playlist “${name}” from this setlist.`;

const hasName = (error: unknown, name: string): boolean =>
  error instanceof Error && error.name === name;
const needsAuthorization = (error: unknown): boolean =>
  (error as { needsAuthorization?: unknown } | null)?.needsAuthorization === true;

function unavailableMessage(ids: string[], matchRows: MatchRow[]): string {
  const names = [
    ...new Set(
      matchRows.flatMap((row) =>
        row.appleTrack && ids.includes(row.appleTrack.id) ? [row.setlistEntry.name] : []
      )
    ),
  ];
  return `Not available in your Apple Music region: ${names.join(', ')}. Go back to matching and choose another recording, or skip ${names.length === 1 ? 'it' : 'them'}.`;
}

/** Owns the state and exclusive Apple Music mutations for a single playlist export. */
export function usePlaylistExport({
  setlist,
  matchRows,
  options,
  onOptionsChange,
}: UsePlaylistExportParams): PlaylistExport {
  const [loading, setLoading] = useState(false);
  // An unconfirmed create survives Back/forward, so the page never offers a plain create again.
  const [earlierCreate] = useState(() => readCreateUnknown(setlist.id));
  const [created, setCreated] = useState<CreatedPlaylist | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [addTracksError, setAddTracksError] = useState<string | null>(null);
  const defaultName = buildPlaylistName(setlist);
  const [playlistName, setPlaylistNameState] = useState(options?.playlistName || defaultName);
  const [storedResume] = useState(() => readResume(setlist.id));
  // Restore the duplicate policy a stored partial export ran with, so remounting keeps it.
  const [dedupeTracks, setDedupeTracksState] = useState(() => {
    const ids = selectedIdsOf(matchRows);
    const ranWith = (dedupe: boolean): boolean => {
      const written = dedupe ? dedupeTrackIdsOrdered(ids) : ids;
      return (
        storedResume !== null &&
        !shouldDiscardResume(storedResume, createSelectionSignature(written, dedupe), written)
      );
    };
    return ranWith(true) || (!ranWith(false) && (options?.dedupeTracks ?? false));
  });
  const mutationInFlightRef = useRef(false);
  const selectedSongIds = useMemo(() => selectedIdsOf(matchRows), [matchRows]);
  const duplicateCount = useMemo(
    () => selectedSongIds.length - dedupeTrackIdsOrdered(selectedSongIds).length,
    [selectedSongIds]
  );
  const songIds = useMemo(
    () => (dedupeTracks ? dedupeTrackIdsOrdered(selectedSongIds) : selectedSongIds),
    [dedupeTracks, selectedSongIds]
  );
  const selectionSignature = useMemo(
    () => createSelectionSignature(songIds, dedupeTracks),
    [dedupeTracks, songIds]
  );
  const [resumeState, setResumeState] = useState<ResumeState | null>(() =>
    storedResume && !shouldDiscardResume(storedResume, selectionSignature, songIds)
      ? storedResume
      : null
  );
  // A record that does not fit the selection stays stored: its playlist exists all the same.
  const [error, setError] = useState<string | null>(() => {
    if (earlierCreate) return earlierCreateMessage(earlierCreate.name);
    if (storedResume && !resumeState)
      return earlierPartialMessage(storedResume.name ?? defaultName);
    return options?.createdName ? earlierExportMessage(options.createdName) : null;
  });
  const [createOutcomeUnknown, setCreateOutcomeUnknown] = useState(error !== null);

  const storeResume = (next: ResumeState | null) => {
    setResumeState(next);
    writeResume(setlist.id, next);
  };

  /** Adds the tracks, and reports success only after Apple Music confirmed all of them. */
  const addTracks = async (playlist: { id: string; url?: string; name: string }, ids: string[]) => {
    const record = { status: 'incomplete', ...playlist, selectionSignature } as const;
    // Stored before the request: after a reload in between, the outcome really is unknown.
    writeResume(setlist.id, {
      ...record,
      progress: 'unknown',
      remainingIds: [],
      attemptedIds: ids,
      storedAt: Date.now(),
    });
    try {
      await addTracksToLibraryPlaylist(playlist.id, ids);
      setCreated({ ...playlist, count: songIds.length });
      storeResume(null);
      onOptionsChange?.({ playlistName, dedupeTracks, createdName: playlist.name });
    } catch (addError) {
      storeResume({ ...record, ...getAddProgress(addError, ids), storedAt: Date.now() });
      setNeedsAuth(needsAuthorization(addError));
      setAddTracksError(getErrorMessage(addError, 'Adding tracks failed.'));
    }
  };

  const createPlaylist = async () => {
    setError(null);
    setCreateOutcomeUnknown(false);
    setAddTracksError(null);
    setNeedsAuth(false);
    setLoading(true);
    const stopBeforeCreate = (message: string) => {
      setError(message);
      setCreateOutcomeUnknown(
        readCreateUnknown(setlist.id) !== null ||
          readResume(setlist.id) !== null ||
          options?.createdName !== undefined
      );
    };
    try {
      if (!(await isMusicKitAuthorized())) {
        setNeedsAuth(true);
        return;
      }
      if (songIds.length === 0) {
        stopBeforeCreate('No tracks to add. Match at least one track first.');
        return;
      }
      const unavailable = await findUnavailableTracks(songIds);
      if (unavailable.length > 0) {
        stopBeforeCreate(unavailableMessage(unavailable, matchRows));
        return;
      }
    } catch (setupError) {
      stopBeforeCreate(getErrorMessage(setupError, 'Apple Music is not available.'));
      return;
    } finally {
      setLoading(false);
    }

    const name = playlistName.trim() || defaultName;
    setLoading(true);
    try {
      // Stored before the request, so a reload while it runs still warns about a second playlist.
      writeCreateUnknown(setlist.id, { name });
      const { id, url } = await createLibraryPlaylist(name);
      writeCreateUnknown(setlist.id, null);
      await addTracks({ id, url, name }, songIds);
    } catch (createError) {
      const outcomeUnknown = hasName(createError, 'AmbiguousMusicMutationError');
      writeCreateUnknown(setlist.id, outcomeUnknown ? { name } : null);
      setCreateOutcomeUnknown(outcomeUnknown);
      setNeedsAuth(hasName(createError, 'MusicAuthorizationError'));
      setError(getErrorMessage(createError, 'Failed to create playlist.'));
    } finally {
      setLoading(false);
    }
  };

  const addRemainingTracks = async () => {
    if (!resumeState) return;
    if (resumeState.progress === 'unknown') {
      setAddTracksError(
        'Cannot safely resume because Apple Music did not report which tracks remain.'
      );
      return;
    }
    if (resumeState.remainingIds.length === 0) return;
    setAddTracksError(null);
    setNeedsAuth(false);
    setLoading(true);
    try {
      const { id, url, name = defaultName, remainingIds } = resumeState;
      await addTracks({ id, url, name }, remainingIds);
    } finally {
      setLoading(false);
    }
  };

  const runExclusive = async (action: () => Promise<void>) => {
    if (mutationInFlightRef.current) return;
    mutationInFlightRef.current = true;
    try {
      await action();
    } finally {
      mutationInFlightRef.current = false;
    }
  };

  return {
    loading,
    error,
    createOutcomeUnknown,
    addTracksError,
    needsAuth,
    created,
    resumeState,
    playlistName,
    defaultName,
    setPlaylistName: (value) => {
      setPlaylistNameState(value);
      onOptionsChange?.({ ...options, playlistName: value, dedupeTracks });
    },
    dedupeTracks,
    setDedupeTracks: (value) => {
      setDedupeTracksState(value);
      onOptionsChange?.({ ...options, playlistName, dedupeTracks: value });
    },
    selectedSongIds,
    duplicateCount,
    songIds,
    create: () => runExclusive(createPlaylist),
    addRemaining: () => runExclusive(addRemainingTracks),
    authorized: async () => {
      setNeedsAuth(false);
      await runExclusive(resumeState ? addRemainingTracks : createPlaylist);
    },
  };
}
