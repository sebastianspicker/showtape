'use client';

import { useEffect } from 'react';
import type { Setlist } from '@/domain/setlist';
import type { ExportActivity, ExportOptions } from '@/workflow/journey';
import type { MatchRow } from '@/workflow/matching/model';
import { ExportActionPanel } from './ExportActionPanel';
import { ExportReviewPanel, PlaylistNameField } from './ExportReviewPanel';
import { IncompleteExportState } from './IncompleteExportState';
import { SuccessExportState } from './SuccessExportState';
import { usePlaylistExport } from './usePlaylistExport';

export interface PlaylistExportWorkflowProps {
  setlist: Setlist;
  matchRows: MatchRow[];
  options?: ExportOptions;
  onOptionsChange?: (options: ExportOptions) => void;
  onActivityChange?: (activity: ExportActivity) => void;
  onBack?: () => void;
  onStartAnother?: () => void;
}

/** Presents the review, authorization, and terminal states of playlist export. */
export function PlaylistExportWorkflow({
  setlist,
  matchRows,
  options,
  onOptionsChange,
  onActivityChange,
  onBack,
  onStartAnother,
}: PlaylistExportWorkflowProps) {
  const state = usePlaylistExport({ setlist, matchRows, options, onOptionsChange });
  const activity: ExportActivity = state.loading ? 'writing' : state.created ? 'done' : 'idle';
  useEffect(() => {
    onActivityChange?.(activity);
  }, [activity, onActivityChange]);

  const selectedMatches = matchRows.filter((match) => match.appleTrack);
  // Review exactly what will be written: one row per track when duplicates are removed.
  const reviewedMatches = state.dedupeTracks
    ? selectedMatches.filter(
        (match, index) =>
          selectedMatches.findIndex((other) => other.appleTrack?.id === match.appleTrack?.id) ===
          index
      )
    : selectedMatches;

  if (state.created) {
    return <SuccessExportState created={state.created} onStartAnother={onStartAnother} />;
  }

  if (state.resumeState) {
    return (
      <IncompleteExportState
        incompleteState={state.resumeState}
        playlistName={state.resumeState.name ?? state.defaultName}
        songIds={state.songIds}
        addTracksError={state.addTracksError}
        loading={state.loading}
        needsAuth={state.needsAuth}
        onAuthorized={() => void state.authorized()}
        onAddRemainingTracks={() => void state.addRemaining()}
        onStartAnother={onStartAnother}
      />
    );
  }

  return (
    <div className="export-layout">
      <PlaylistNameField
        value={state.playlistName}
        defaultName={state.defaultName}
        disabled={state.loading}
        onChange={state.setPlaylistName}
      />
      <ExportActionPanel
        needsAuth={state.needsAuth}
        dedupeTracks={state.dedupeTracks}
        setDedupeTracks={state.setDedupeTracks}
        duplicateCount={state.duplicateCount}
        count={selectedMatches.length}
        loading={state.loading}
        error={state.error}
        createOutcomeUnknown={state.createOutcomeUnknown}
        onCreate={() => void state.create()}
        onAuthorized={() => void state.authorized()}
      />
      <ExportReviewPanel
        setlistArtist={setlist.artist}
        selectedMatches={reviewedMatches}
        loading={state.loading}
        onBack={onBack}
      />
    </div>
  );
}
