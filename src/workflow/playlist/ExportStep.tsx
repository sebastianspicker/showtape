import type { RefObject } from 'react';
import type { Setlist } from '@/domain/setlist';
import { deferred } from '@/ui/deferred';
import { SetlistAttribution } from '@/ui/SetlistAttribution';
import { StepHeader, type ExportActivity, type ExportOptions } from '@/workflow/journey';
import type { MatchRow } from '@/workflow/matching/model';

// Loaded on demand so MusicKit stays out of the first-load bundle.
const PlaylistExportWorkflow = deferred(
  () => import('./PlaylistExportWorkflow').then((module) => module.PlaylistExportWorkflow),
  'Loading playlist export…'
);

export interface ExportStepProps {
  setlist: Setlist;
  matchRows: MatchRow[];
  headingRef: RefObject<HTMLElement | null>;
  options: ExportOptions;
  onOptionsChange: (options: ExportOptions) => void;
  onActivityChange: (activity: ExportActivity) => void;
  onBack: () => void;
  onStartAnother: () => void;
}

export function ExportStep({
  setlist,
  matchRows,
  headingRef,
  options,
  onOptionsChange,
  onActivityChange,
  onBack,
  onStartAnother,
}: ExportStepProps) {
  const count = matchRows.filter((row) => row.appleTrack).length;
  return (
    <section className="workflow-section export-section" aria-label="Export playlist">
      <StepHeader
        title="Save to Apple Music"
        context={`${setlist.artist} · ${count} ${count === 1 ? 'song' : 'songs'} selected`}
        headingRef={headingRef}
      />
      <PlaylistExportWorkflow
        setlist={setlist}
        matchRows={matchRows}
        options={options}
        onOptionsChange={onOptionsChange}
        onActivityChange={onActivityChange}
        onBack={onBack}
        onStartAnother={onStartAnother}
      />
      <SetlistAttribution sourceUrl={setlist.sourceUrl} />
    </section>
  );
}
