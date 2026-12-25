'use client';

import { useEffect, useRef } from 'react';
import type { Setlist } from '@/domain/setlist';
import { isValidAppleMusicTrack } from '@/client/music/types';
import { MatchingLedger } from './MatchingLedger';
import { MatchingSummary } from './MatchingSummary';
import type { MatchRow } from './model';
import { useAutoMatch } from './useAutoMatch';
import { useTrackSearch } from './useTrackSearch';

export interface MatchingWorkflowProps {
  setlist: Setlist;
  onProceedToCreatePlaylist: (matches: MatchRow[]) => void;
  initialDraft?: MatchRow[] | null;
  onMatchesChange?: (matches: MatchRow[]) => void;
}

export function MatchingWorkflow({
  setlist,
  onProceedToCreatePlaylist,
  initialDraft,
  onMatchesChange,
}: MatchingWorkflowProps) {
  const {
    matches,
    loadingSuggestions,
    suggestionError,
    autoMatchAll,
    choose,
    skip,
    skipUnmatched,
  } = useAutoMatch(setlist, initialDraft);
  const {
    searchContext,
    setSearchQuery,
    openSearch,
    runSearch,
    chooseTrack,
    skipTrack,
    closeSearch,
  } = useTrackSearch({ matches, onChoose: choose, onSkip: skip });
  const matchedCount = matches.filter((match) => isValidAppleMusicTrack(match.appleTrack)).length;
  const settledCount = matches.filter((match) => match.status !== 'pending').length;
  const isSettled = settledCount === matches.length && !loadingSuggestions;
  const canProceed = matchedCount > 0 && isSettled;
  useEffect(() => {
    onMatchesChange?.(matches);
  }, [matches, onMatchesChange]);
  const sectionRef = useRef<HTMLElement>(null);
  const showNextOpenSong = () => {
    const buttons = [
      ...(sectionRef.current?.querySelectorAll<HTMLButtonElement>(
        '.matching-row--unmatched .matching-row-actions button:first-child'
      ) ?? []),
    ];
    // After the last visited open song, or from the top again.
    const next =
      buttons.find(
        (button) =>
          lastOpenRef.current &&
          lastOpenRef.current.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
      ) ?? buttons[0];
    lastOpenRef.current = next ?? null;
    next?.focus();
  };
  const lastOpenRef = useRef<HTMLButtonElement | null>(null);
  return (
    <section ref={sectionRef} aria-label="Match tracks" className="matching-section">
      <MatchingLedger
        matches={matches}
        setlistArtist={setlist.artist}
        loadingSuggestions={loadingSuggestions}
        suggestionError={suggestionError}
        onAutoMatchAll={() => {
          void autoMatchAll();
        }}
        onSkipUnmatched={skipUnmatched}
        searchContext={searchContext}
        onOpenSearch={openSearch}
        onSkip={skipTrack}
        onSearchQueryChange={setSearchQuery}
        onSearch={runSearch}
        onChoose={chooseTrack}
        onCancelSearch={closeSearch}
      />
      <MatchingSummary
        matches={matches}
        matchedCount={matchedCount}
        settledCount={settledCount}
        isSettled={isSettled}
        canProceed={canProceed}
        onNextOpen={showNextOpenSong}
        onProceed={() => {
          onProceedToCreatePlaylist(matches);
        }}
      />
    </section>
  );
}
