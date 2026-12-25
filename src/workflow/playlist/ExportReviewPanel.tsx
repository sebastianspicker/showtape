'use client';

import { Button } from '@/ui/Button';
import type { MatchRow } from '@/workflow/matching/model';

/** Apple documents no limit; this keeps names readable in the library. */
const MAX_PLAYLIST_NAME_LENGTH = 200;

export interface PlaylistNameFieldProps {
  value: string;
  /** Used when the field is left empty. */
  defaultName: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function PlaylistNameField({
  value,
  defaultName,
  disabled,
  onChange,
}: PlaylistNameFieldProps) {
  return (
    <div className="playlist-name-field">
      <label className="input-label" htmlFor="playlist-name">
        Playlist name
      </label>
      <input
        id="playlist-name"
        className="input"
        type="text"
        value={value}
        placeholder={defaultName}
        maxLength={MAX_PLAYLIST_NAME_LENGTH}
        disabled={disabled}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}

export interface ExportReviewPanelProps {
  /** The headliner; a song's artist is shown only when it differs, as for covers. */
  setlistArtist: string;
  selectedMatches: MatchRow[];
  loading: boolean;
  onBack?: () => void;
}

export function ExportReviewPanel({
  setlistArtist,
  selectedMatches,
  loading,
  onBack,
}: ExportReviewPanelProps) {
  return (
    <section className="export-review" aria-label="Playlist review">
      <ol className="export-track-list" aria-label="Selected songs">
        {selectedMatches.map(({ appleTrack, setlistEntry }, index) => (
          <li key={`${appleTrack?.id ?? setlistEntry.name}-${index}`}>
            <span className="export-track-number">{index + 1}</span>
            <strong>{appleTrack?.name ?? setlistEntry.name}</strong>
            {appleTrack?.artistName && appleTrack.artistName !== setlistArtist ? (
              <span className="export-track-artist">{appleTrack.artistName}</span>
            ) : null}
          </li>
        ))}
      </ol>

      {onBack ? (
        <Button variant="quiet" onClick={onBack} disabled={loading} className="back-button">
          Back to matching
        </Button>
      ) : null}
    </section>
  );
}
