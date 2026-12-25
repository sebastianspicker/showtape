'use client';

import { useEffect } from 'react';
import { ImportStep } from './import/ImportStep';
import { PreviewStep } from './import/PreviewStep';
import { useSetlistImport } from './import/useSetlistImport';
import { JourneyRail, useJourney } from './journey';
import { MatchingStep } from './matching/MatchingStep';
import { ExportStep } from './playlist/ExportStep';

/** Renders the journey rail and the one active stage of the Showtape journey. */
export function ShowtapeWorkflow() {
  const journey = useJourney();
  const importer = useSetlistImport({
    onLoaded: journey.previewImported,
    onShowImport: journey.showImport,
    onRestart: journey.restart,
  });
  const { setlist } = importer;
  const { headingRef, matchDraft: draft } = journey;
  // Browser history can name a step whose data is gone, for example after a reload.
  const step = !setlist
    ? 'import'
    : journey.step === 'export' && !draft
      ? 'matching'
      : journey.step;

  const { step: journeyStep, correctStep } = journey;
  useEffect(() => {
    if (step !== journeyStep) correctStep(step);
  }, [correctStep, journeyStep, step]);
  // An import still loading must not take over once the user has moved on.
  const { abortLoad } = importer;
  useEffect(() => {
    if (step !== 'import') abortLoad();
  }, [abortLoad, step]);

  const renderStep = () => {
    const importStep = <ImportStep importer={importer} headingRef={headingRef} />;
    if (!setlist || step === 'import') return importStep;
    if (step === 'preview') {
      return (
        <PreviewStep
          setlist={setlist}
          headingRef={headingRef}
          onChangeSetlist={importer.backToImport}
          onMatchSongs={journey.showMatching}
        />
      );
    }
    if (step === 'matching') {
      return (
        <MatchingStep
          setlist={setlist}
          draft={draft}
          headingRef={headingRef}
          onBack={journey.showPreview}
          onDraftChange={journey.saveMatchDraft}
          onProceed={journey.showExport}
        />
      );
    }
    if (!draft) return null;
    return (
      <ExportStep
        setlist={setlist}
        matchRows={draft}
        headingRef={headingRef}
        onBack={journey.showMatching}
        options={journey.exportOptions}
        onOptionsChange={journey.saveExportOptions}
        onActivityChange={journey.setExportActivity}
        onStartAnother={importer.reset}
      />
    );
  };

  return (
    <div className={`workflow-shell workflow-shell--${step}`}>
      <JourneyRail current={step} />
      <div className={`workflow-stage workflow-stage--${step}`}>{renderStep()}</div>
    </div>
  );
}
