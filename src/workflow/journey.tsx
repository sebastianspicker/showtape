import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { getSetlistSignature, type Setlist } from '@/domain/setlist';
import type { MatchRow } from '@/workflow/matching/model';

export type JourneyStepId = 'import' | 'preview' | 'matching' | 'export';

export interface JourneyStep {
  id: JourneyStepId;
  number: number;
  railLabel: string;
}

/** The four stages of the Showtape journey, in order, with their rail copy. */
export const JOURNEY_STEPS: readonly JourneyStep[] = [
  { id: 'import', number: 1, railLabel: 'Import' },
  { id: 'preview', number: 2, railLabel: 'Preview' },
  { id: 'matching', number: 3, railLabel: 'Match' },
  { id: 'export', number: 4, railLabel: 'Export' },
];

function journeyStep(id: JourneyStepId): JourneyStep {
  return JOURNEY_STEPS.find((step) => step.id === id) ?? (JOURNEY_STEPS[0] as JourneyStep);
}

export function JourneyRail({ current }: { current: JourneyStepId }) {
  const currentNumber = journeyStep(current).number;
  return (
    <nav className="workflow-rail" aria-label="Playlist creation progress">
      <ol>
        {JOURNEY_STEPS.map((step) => {
          const isCurrent = step.number === currentNumber;
          const isComplete = step.number < currentNumber;

          return (
            <li
              key={step.number}
              className={[
                'workflow-rail__step',
                isCurrent ? 'workflow-rail__step--current' : '',
                isComplete ? 'workflow-rail__step--complete' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="workflow-rail__label">{step.railLabel}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

interface StepHeaderProps {
  title: string;
  /** Optional lede below the title; a list renders as event details kept whole per item. */
  context?: string | readonly string[];
  /**
   * Set the title as the handwritten setlist heading (the artist name). The stage name is then
   * announced before it, since the visible heading no longer says which stage this is.
   */
  setlistTitle?: string;
  headingRef?: RefObject<HTMLElement | null>;
}

/** The rail already shows the stage, so the header carries only the title and its context. */
export function StepHeader({ title, context, setlistTitle, headingRef }: StepHeaderProps) {
  return (
    <header className={setlistTitle ? 'step-header step-header--setlist' : 'step-header'}>
      <h2 ref={headingRef as RefObject<HTMLHeadingElement | null>} tabIndex={-1}>
        {setlistTitle ? <span className="sr-only">{setlistTitle}: </span> : null}
        {title}
      </h2>
      {context?.length ? (
        <p className="step-context">
          {typeof context === 'string'
            ? context
            : context.map((part, index) => (
                <span key={`${index}-${part}`}>
                  <span className="step-context__part">{part}</span>
                  {index < context.length - 1 ? ' · ' : null}
                </span>
              ))}
        </p>
      ) : null}
    </header>
  );
}

/** What the user set on the export step; kept so that going back does not undo it. */
export interface ExportOptions {
  /** Empty means the default name. */
  playlistName: string;
  dedupeTracks: boolean;
  /** The playlist already created from this setlist, so that a second one needs a confirmation. */
  createdName?: string;
}

export type ExportActivity = 'idle' | 'writing' | 'done';

const DEFAULT_EXPORT_OPTIONS: ExportOptions = { playlistName: '', dedupeTracks: false };

export interface Journey {
  step: JourneyStepId;
  /** Attach to the heading of the current step for focus management. */
  headingRef: RefObject<HTMLElement | null>;
  /**
   * A copy of the current setlist's match rows, synced from the lazily loaded matching stage so
   * Back/forward navigation keeps the user's choices. Cleared when a different setlist is imported.
   */
  matchDraft: MatchRow[] | null;
  saveMatchDraft: (rows: MatchRow[]) => void;
  exportOptions: ExportOptions;
  saveExportOptions: (options: ExportOptions) => void;
  /** While Apple Music is being written to, the browser's Back button must not hide the outcome. */
  setExportActivity: (activity: ExportActivity) => void;
  /** Preview an imported setlist. Choices carry over only when it is the same setlist again. */
  previewImported: (setlist?: Setlist) => void;
  /** Return to import and keep the choices in case the same setlist is imported again. */
  showImport: () => void;
  showPreview: () => void;
  showMatching: () => void;
  showExport: (rows: MatchRow[]) => void;
  /** Return to import and drop the kept match choices. */
  restart: () => void;
  /** Replace a step from browser history whose data is gone with the one shown instead. */
  correctStep: (step: JourneyStepId) => void;
}

const isJourneyStep = (value: unknown): value is JourneyStepId =>
  JOURNEY_STEPS.some((step) => step.id === value);

/** Records the step in the current history entry and keeps what Next.js stores there. */
function stampEntry(step: JourneyStepId): void {
  const state = window.history.state as Record<string, unknown> | null;
  if (state?.showtapeStep !== step)
    window.history.replaceState({ ...state, showtapeStep: step }, '');
}

export function useJourney(): Journey {
  const [step, setStep] = useState<JourneyStepId>('import');
  const [matchDraft, setMatchDraft] = useState<MatchRow[] | null>(null);
  const [exportOptions, setExportOptions] = useState(DEFAULT_EXPORT_OPTIONS);
  const [exportActivity, setActivity] = useState<ExportActivity>('idle');
  const importedSignatureRef = useRef<string | null>(null);
  const stepRef = useRef<JourneyStepId>('import');
  const writingRef = useRef(false);
  const headingRef = useRef<HTMLElement | null>(null);
  const isFirstRender = useRef(true);

  // Move focus after step changes so keyboard and screen-reader users reach the new content.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    // Defer until React has rendered the next step.
    const id = requestAnimationFrame(() => {
      const el = headingRef.current;
      if (el) {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        el.focus({ preventScroll: true });
      }
    });
    return () => {
      cancelAnimationFrame(id);
    };
  }, [step]);

  const setExportActivity = useCallback((activity: ExportActivity) => {
    writingRef.current = activity === 'writing';
    setActivity(activity);
  }, []);

  /** Each step is a browser history entry, so Back leads to the previous step, not off the page. */
  const goTo = useCallback(
    (next: JourneyStepId) => {
      if (writingRef.current) return;
      if (next !== stepRef.current) {
        // Next.js may have rewritten the current entry, for example after a click on the logo.
        stampEntry(stepRef.current);
        window.history.pushState({ showtapeStep: next }, '');
      }
      stepRef.current = next;
      setExportActivity('idle');
      setStep(next);
    },
    [setExportActivity]
  );

  useEffect(() => {
    const followHistory = (event: PopStateEvent) => {
      if (writingRef.current) {
        window.history.pushState({ showtapeStep: stepRef.current }, '');
        return;
      }
      if (event.state === null) {
        // A fragment such as the skip link's "#main" adds an entry but does not change the step.
        stampEntry(stepRef.current);
        return;
      }
      const stored = (event.state as { showtapeStep?: unknown } | null)?.showtapeStep;
      stepRef.current = isJourneyStep(stored) ? stored : 'import';
      setExportActivity('idle');
      setStep(stepRef.current);
    };
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, [setExportActivity]);

  const correctStep = useCallback((shown: JourneyStepId) => {
    stampEntry(shown);
    stepRef.current = shown;
    setStep(shown);
  }, []);

  // Reloading or closing the page loses the choices, and during a write also its outcome.
  const hasUnsavedWork = step === 'matching' || (step === 'export' && exportActivity !== 'done');
  useEffect(() => {
    if (!hasUnsavedWork) return;
    const confirmLeaving = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', confirmLeaving);
    return () => window.removeEventListener('beforeunload', confirmLeaving);
  }, [hasUnsavedWork]);

  const saveMatchDraft = useCallback((rows: MatchRow[]) => {
    setMatchDraft(rows);
  }, []);
  const forgetChoices = useCallback(() => {
    setMatchDraft(null);
    setExportOptions(DEFAULT_EXPORT_OPTIONS);
  }, []);
  const previewImported = useCallback(
    (setlist?: Setlist) => {
      const signature = setlist ? getSetlistSignature(setlist) : null;
      if (signature === null || signature !== importedSignatureRef.current) forgetChoices();
      importedSignatureRef.current = signature;
      goTo('preview');
    },
    [forgetChoices, goTo]
  );
  const showImport = useCallback(() => goTo('import'), [goTo]);
  const showPreview = useCallback(() => goTo('preview'), [goTo]);
  const showMatching = useCallback(() => goTo('matching'), [goTo]);
  const showExport = useCallback(
    (rows: MatchRow[]) => {
      setMatchDraft(rows);
      goTo('export');
    },
    [goTo]
  );
  const restart = useCallback(() => {
    forgetChoices();
    goTo('import');
  }, [forgetChoices, goTo]);

  return {
    step,
    headingRef,
    matchDraft,
    saveMatchDraft,
    exportOptions,
    saveExportOptions: setExportOptions,
    setExportActivity,
    previewImported,
    showImport,
    showPreview,
    showMatching,
    showExport,
    restart,
    correctStep,
  };
}
