'use client';

import type { ChangeEvent, KeyboardEvent } from 'react';
import { StatusText } from '@/ui/StatusText';
import type { AppleMusicTrack } from '@/client/music/types';

interface SearchControlsProps {
  inputId: string;
  searchQuery: string;
  searching: boolean;
  onSearchQueryChange: (value: string) => void;
  onSearch: () => void;
  onCancel: () => void;
}

function handleQueryChange(
  event: ChangeEvent<HTMLInputElement>,
  onSearchQueryChange: (value: string) => void
) {
  onSearchQueryChange(event.target.value);
}

function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>, onSearch: () => void) {
  // Enter also confirms a word while typing with an input method, for example in Japanese.
  if (event.key === 'Enter' && !event.nativeEvent.isComposing) onSearch();
}

function TrackSearchControls(props: SearchControlsProps) {
  const { inputId, searchQuery, searching, onSearchQueryChange, onSearch, onCancel } = props;

  return (
    <>
      <label htmlFor={inputId} className="input-label">
        Search Apple Music
      </label>
      <div className="track-search-controls">
        <input
          id={inputId}
          type="search"
          value={searchQuery}
          onChange={(event) => {
            handleQueryChange(event, onSearchQueryChange);
          }}
          placeholder="Song name, artist…"
          onKeyDown={(event) => {
            handleSearchKeyDown(event, onSearch);
          }}
          autoFocus
          className="input search-input"
          autoComplete="off"
          enterKeyHint="search"
        />
        <button
          type="button"
          onClick={onSearch}
          disabled={searching}
          aria-label="Search Apple Music"
          aria-busy={searching}
          className="button button--secondary"
        >
          {searching ? 'Searching…' : 'Search'}
        </button>
        <button type="button" onClick={onCancel} className="button button--quiet">
          Cancel
        </button>
      </div>
    </>
  );
}

/** 225000 becomes "3:45". */
const formatDuration = (milliseconds: number): string => {
  const seconds = Math.round(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

interface SearchResultsProps {
  resultsId: string;
  searchResults: AppleMusicTrack[];
  onChoose: (track: AppleMusicTrack) => void;
}

function TrackSearchResults({ resultsId, searchResults, onChoose }: SearchResultsProps) {
  return (
    <ul id={resultsId} className="search-results-list" aria-label="Search results">
      {searchResults.map((track) => (
        <li key={track.id}>
          <button
            type="button"
            onClick={() => {
              onChoose(track);
            }}
            className="search-result-button"
          >
            <span>
              <strong>{track.name}</strong>
              <span className="match-result">
                {[
                  track.artistName,
                  track.albumName,
                  track.durationMs && formatDuration(track.durationMs),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>{' '}
            <span className="search-result-action">Use this recording</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function searchStatus(searching: boolean, hasSearched: boolean, failed: boolean, count: number) {
  if (searching) return 'Searching…';
  if (!hasSearched || failed) return null;
  if (count === 0) return 'No songs found. Try different keywords or check the spelling.';
  return `${count} ${count === 1 ? 'recording' : 'recordings'} found.`;
}

export interface TrackSearchPanelProps {
  index: number;
  searchQuery: string;
  searching: boolean;
  searchError: string | null;
  searchResults: AppleMusicTrack[];
  hasSearched: boolean;
  onSearchQueryChange: (value: string) => void;
  onSearch: () => void;
  onChoose: (track: AppleMusicTrack) => void;
  onCancel: () => void;
}

export function TrackSearchPanel(props: TrackSearchPanelProps) {
  const {
    index,
    searchQuery,
    searching,
    searchError,
    searchResults,
    hasSearched,
    onSearchQueryChange,
    onSearch,
    onChoose,
    onCancel,
  } = props;
  const inputId = `search-track-${index}`;
  const resultsId = `search-results-${index}`;

  return (
    <div
      className="track-search-panel"
      role="search"
      aria-label="Search Apple Music for a catalog track"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) onCancel();
      }}
    >
      <TrackSearchControls
        inputId={inputId}
        searchQuery={searchQuery}
        searching={searching}
        onSearchQueryChange={onSearchQueryChange}
        onSearch={onSearch}
        onCancel={onCancel}
      />
      <StatusText className="inline-status">
        {searchStatus(searching, hasSearched, searchError !== null, searchResults.length)}
      </StatusText>
      {searchError && !searching && (
        <p role="alert" className="error-text">
          Search failed. Check your connection and try again. Details: {searchError}
        </p>
      )}
      {searchResults.length > 0 ? (
        <TrackSearchResults
          resultsId={resultsId}
          searchResults={searchResults}
          onChoose={onChoose}
        />
      ) : null}
    </div>
  );
}
