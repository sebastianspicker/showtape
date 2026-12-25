import { useEffect, useRef } from 'react';
import { Button } from '@/ui/Button';
import { StatusText } from '@/ui/StatusText';
import type { MatchRow } from './model';

export interface MatchingSummaryProps {
  matches: MatchRow[];
  matchedCount: number;
  settledCount: number;
  isSettled: boolean;
  canProceed: boolean;
  /** Moves to the next song that still needs a choice. */
  onNextOpen: () => void;
  onProceed: () => void;
}

function MatchingProgress({
  matches,
  matchedCount,
  settledCount,
  isSettled,
}: Pick<MatchingSummaryProps, 'matches' | 'matchedCount' | 'settledCount' | 'isSettled'>) {
  if (!isSettled) {
    return (
      <>
        Searching Apple Music · {settledCount} of {matches.length} checked
      </>
    );
  }
  const unresolved = matches.filter((match) => match.status === 'unmatched').length;
  const skipped = matches.filter((match) => match.status === 'skipped').length;
  return (
    <>
      <strong>
        {matchedCount} of {matches.length} selected
      </strong>
      {unresolved ? ` · ${unresolved} ${unresolved === 1 ? 'needs' : 'need'} a choice` : ''}
      {skipped ? ` · ${skipped} skipped` : ''}
    </>
  );
}

/** Above this share of the window, for example with enlarged text, the panel would hide the list. */
const MAX_STICKY_SHARE = 0.4;

/** Keeps focused rows clear of the sticky panel, whatever its height is. */
function useStickyClearance() {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const page = document.documentElement;
    const update = () => {
      const height = panel.offsetHeight;
      const sticky = height <= window.innerHeight * MAX_STICKY_SHARE;
      panel.style.position = sticky ? '' : 'static';
      page.style.scrollPaddingBottom = sticky ? `${height + 16}px` : '0px';
    };
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      page.style.scrollPaddingBottom = '';
    };
  }, []);
  return panelRef;
}

/** Sticky footer for the ledger: live progress on the left, the one next action on the right. */
export function MatchingSummary(props: MatchingSummaryProps) {
  const panelRef = useStickyClearance();
  const { isSettled, canProceed } = props;
  const hasOpenSongs = props.matches.some((match) => match.status === 'unmatched');
  return (
    <aside ref={panelRef} className="matching-summary-panel" aria-label="Matching summary">
      <StatusText className="matching-progress">
        <MatchingProgress {...props} />
      </StatusText>
      <div className="matching-proceed">
        {!canProceed && isSettled ? (
          <p className="support-text matching-help">Match at least one song to continue.</p>
        ) : null}
        {isSettled && hasOpenSongs ? (
          <Button variant="secondary" onClick={props.onNextOpen}>
            Next open song
          </Button>
        ) : null}
        <Button
          onClick={props.onProceed}
          disabled={!canProceed}
          title="Review the selected songs before creating the Apple Music playlist"
          className="proceed-button"
        >
          Review playlist
        </Button>
      </div>
    </aside>
  );
}
