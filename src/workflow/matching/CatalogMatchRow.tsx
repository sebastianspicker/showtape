'use client';

import React from 'react';
import type { AppleMusicTrack } from '@/client/music/types';
import type { MatchRow, TrackSearchState } from './model';
import { TrackSearchPanel } from './TrackSearchPanel';

export interface CatalogMatchRowProps {
  row: MatchRow;
  index: number;
  /** The headliner; a song's artist is shown only when it differs, as for covers. */
  setlistArtist: string;
  isSearching: boolean;
  searchContext: TrackSearchState | null;
  onOpenSearch: (index: number) => void;
  onSkip: (index: number) => void;
  onSearchQueryChange: (value: string) => void;
  onSearch: (index: number) => Promise<void>;
  onChoose: (index: number, track: AppleMusicTrack) => void;
  onCancelSearch: () => void;
}

const STATUS_CLASS: Record<MatchRow['status'], string> = {
  matched: 'matching-row--matched',
  skipped: 'matching-row--skipped',
  pending: 'matching-row--pending',
  unmatched: 'matching-row--unmatched',
};

const trackNameOrFallback = (value: unknown, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

function MatchResult({ row }: Pick<CatalogMatchRowProps, 'row'>) {
  if (row.appleTrack) {
    const { name, artistName, albumName } = row.appleTrack;
    // Repeating an identical title would hide the ones that differ, such as live versions.
    const sameTitle = name.toLowerCase() === row.setlistEntry.name.toLowerCase();
    const details = [artistName, albumName].filter(Boolean).join(' · ');
    return (
      <span className="match-result">
        <span className="sr-only">Selected: </span>
        <b className={sameTitle && details ? 'sr-only' : undefined}>{name}</b>
        {details && !sameTitle ? ' · ' : ' '}
        {details}
      </span>
    );
  }
  if (row.status === 'pending') return <span className="match-result">Searching…</span>;
  if (row.status === 'skipped') return <span className="match-result">Skipped</span>;
  return (
    <span className="match-result">
      <b>Needs a choice</b>
    </span>
  );
}

function CatalogMatchRowComponent(props: CatalogMatchRowProps) {
  const {
    row,
    index,
    setlistArtist,
    isSearching,
    searchContext,
    onOpenSearch,
    onSkip,
    onSearchQueryChange,
    onSearch,
    onChoose,
    onCancelSearch,
  } = props;
  const changeButtonRef = React.useRef<HTMLButtonElement>(null);
  const name = trackNameOrFallback(row.setlistEntry.name, 'Untitled track');
  // The control that was used disappears, so keep the user's place in the list.
  const restoreFocus = (action: () => void) => {
    action();
    window.requestAnimationFrame(() => changeButtonRef.current?.focus());
  };
  return (
    <li className={`matching-row ${STATUS_CLASS[row.status]}`}>
      <div className="matching-row-main">
        <span className="matching-row-number">{index + 1}</span>
        <div className="matching-song">
          <strong>{name}</strong>
          {row.setlistEntry.artist && row.setlistEntry.artist !== setlistArtist ? (
            <span className="muted-inline">{row.setlistEntry.artist}</span>
          ) : null}
          <MatchResult row={row} />
        </div>
        <div className="matching-row-actions">
          <button
            ref={changeButtonRef}
            type="button"
            onClick={() => {
              onOpenSearch(index);
            }}
            aria-label={row.appleTrack ? `Change match for ${name}` : `Search a match for ${name}`}
            className={`button ${row.status === 'unmatched' ? 'button--secondary' : 'button--quiet'} button--compact`}
            disabled={row.status === 'pending'}
          >
            {row.appleTrack ? 'Change' : 'Search'}
          </button>
          {row.status !== 'skipped' && (
            <button
              type="button"
              onClick={() => {
                restoreFocus(() => {
                  onSkip(index);
                });
              }}
              aria-label={`Skip ${name}`}
              className="button button--quiet button--compact"
              disabled={row.status === 'pending'}
            >
              Skip
            </button>
          )}
        </div>
      </div>
      {isSearching && searchContext && (
        <TrackSearchPanel
          index={index}
          searchQuery={searchContext.searchQuery}
          searching={searchContext.searching}
          searchError={searchContext.searchError}
          searchResults={searchContext.searchResults}
          hasSearched={searchContext.hasSearched}
          onSearchQueryChange={onSearchQueryChange}
          onSearch={() => {
            void onSearch(index);
          }}
          onChoose={(track) => {
            restoreFocus(() => {
              onChoose(index, track);
            });
          }}
          onCancel={() => {
            restoreFocus(onCancelSearch);
          }}
        />
      )}
    </li>
  );
}

export const CatalogMatchRow = React.memo(CatalogMatchRowComponent);
