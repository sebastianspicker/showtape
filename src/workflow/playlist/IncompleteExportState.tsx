'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/ui/Button';
import { AppleMusicAuthorization } from './AppleMusicAuthorization';
import { getSafeAppleUrl } from './appleUrl';
import { DisconnectAppleMusic } from './DisconnectAppleMusic';

interface IncompleteExportActionsProps {
  hasUnknownProgress: boolean;
  safeAppleUrl: string | null;
  loading: boolean;
  needsAuth: boolean;
  onAuthorized: VoidFunction;
  onAddRemainingTracks: VoidFunction;
  onStartAnother?: VoidFunction;
}

function IncompleteExportActions({
  hasUnknownProgress,
  safeAppleUrl,
  loading,
  needsAuth,
  onAuthorized,
  onAddRemainingTracks,
  onStartAnother,
}: IncompleteExportActionsProps) {
  return (
    <div className="step-actions">
      {hasUnknownProgress ? null : needsAuth ? (
        <AppleMusicAuthorization
          onAuthorized={onAuthorized}
          label="Connect Apple Music and add remaining songs"
        />
      ) : (
        <Button
          onClick={onAddRemainingTracks}
          loading={loading}
          loadingChildren="Adding remaining songs…"
        >
          Add remaining songs
        </Button>
      )}
      {safeAppleUrl ? (
        <a
          href={safeAppleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="button button--secondary"
        >
          Open in Apple Music
        </a>
      ) : null}
      {onStartAnother ? (
        <Button variant="secondary" onClick={onStartAnother} disabled={loading}>
          Start another setlist
        </Button>
      ) : null}
      {needsAuth ? null : <DisconnectAppleMusic disabled={loading} />}
    </div>
  );
}

export interface IncompleteResumeState {
  progress: 'exact' | 'unknown';
  url?: string;
  remainingIds: string[];
}

export interface IncompleteExportStateProps {
  incompleteState: IncompleteResumeState;
  playlistName: string;
  songIds: string[];
  addTracksError: string | null;
  loading: boolean;
  needsAuth: boolean;
  onAuthorized: VoidFunction;
  onAddRemainingTracks: VoidFunction;
  onStartAnother?: VoidFunction;
}

export function IncompleteExportState({
  incompleteState,
  playlistName,
  songIds,
  addTracksError,
  loading,
  needsAuth,
  onAuthorized,
  onAddRemainingTracks,
  onStartAnother,
}: IncompleteExportStateProps) {
  const hasUnknownProgress = incompleteState.progress === 'unknown';
  const remainingCount = incompleteState.remainingIds.length;
  const addedCount = hasUnknownProgress ? null : Math.max(songIds.length - remainingCount, 0);
  const safeAppleUrl = getSafeAppleUrl(incompleteState.url);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      className="terminal-state terminal-state--warning export-terminal"
      aria-labelledby="partial-title"
    >
      <h3 id="partial-title" ref={headingRef} tabIndex={-1}>
        Playlist created; import incomplete
      </h3>
      <p className="playlist-name">{playlistName}</p>
      {hasUnknownProgress ? (
        <p>
          Apple Music did not report which songs were added. Automatic resume is unavailable because
          retrying could create duplicates.
        </p>
      ) : (
        <p>
          {addedCount} of {songIds.length} songs were added. {remainingCount}{' '}
          {remainingCount === 1 ? 'remains' : 'remain'}.
        </p>
      )}
      {addTracksError ? (
        <p role="alert" className="error-text">
          Finishing the import failed: {addTracksError}
        </p>
      ) : null}
      <IncompleteExportActions
        hasUnknownProgress={hasUnknownProgress}
        safeAppleUrl={safeAppleUrl}
        loading={loading}
        needsAuth={needsAuth}
        onAuthorized={onAuthorized}
        onAddRemainingTracks={onAddRemainingTracks}
        onStartAnother={onStartAnother}
      />
    </section>
  );
}
