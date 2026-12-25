import type { RefObject } from 'react';
import { formatEventDate, type Setlist } from '@/domain/setlist';
import { Button } from '@/ui/Button';
import { deferred } from '@/ui/deferred';
import { SetlistAttribution } from '@/ui/SetlistAttribution';
import { StepHeader } from '@/workflow/journey';
import type { MatchRow } from './model';

// Loaded on demand so MusicKit and catalog search stay out of the first-load bundle.
const MatchingWorkflow = deferred(
  () => import('./MatchingWorkflow').then((module) => module.MatchingWorkflow),
  'Loading track matching…'
);

export interface MatchingStepProps {
  setlist: Setlist;
  draft: MatchRow[] | null;
  headingRef: RefObject<HTMLElement | null>;
  onBack: () => void;
  onDraftChange: (rows: MatchRow[]) => void;
  onProceed: (rows: MatchRow[]) => void;
}

export function MatchingStep({
  setlist,
  draft,
  headingRef,
  onBack,
  onDraftChange,
  onProceed,
}: MatchingStepProps) {
  return (
    <section className="workflow-section" aria-label="Confirm each song">
      <Button variant="quiet" onClick={onBack} className="back-button">
        Back to preview
      </Button>
      <StepHeader
        setlistTitle="Confirm each song"
        title={setlist.artist || 'Untitled setlist'}
        context={[setlist.venue, formatEventDate(setlist.eventDate)].filter(
          (part): part is string => Boolean(part)
        )}
        headingRef={headingRef}
      />
      <MatchingWorkflow
        setlist={setlist}
        initialDraft={draft}
        onMatchesChange={onDraftChange}
        onProceedToCreatePlaylist={onProceed}
      />
      <SetlistAttribution sourceUrl={setlist.sourceUrl} />
    </section>
  );
}
