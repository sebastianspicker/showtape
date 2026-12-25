'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type RefObject,
} from 'react';
import { isOk } from '@/contracts/api';
import type { Setlist } from '@/domain/setlist';
import { getErrorMessage } from '@/ui/error-message';
import { requestSetlist } from '@/client/showtape-api';
import {
  clearImportHistory,
  pushImportHistoryItem,
  readImportHistory,
  writeImportHistory,
  type ImportHistoryItem,
} from './importHistory';
import {
  classifyImportError,
  formatImportError,
  getInvalidInputError,
  isAbortError,
  LOAD_FAILURE,
  networkImportError,
  type ImportError,
} from './importErrors';

const subscribeToHydration = () => () => {};

export interface UseSetlistImportParams {
  /** Called after a setlist loaded successfully from a submit, retry, or history item. */
  onLoaded: (setlist: Setlist) => void;
  /** Called when the user goes back to import and keeps the loaded setlist. */
  onShowImport: () => void;
  /** Called when the user starts over with an empty import. */
  onRestart: () => void;
}

export interface SetlistImport {
  inputValue: string;
  setInputValue: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  setlist: Setlist | null;
  loading: boolean;
  /** User-facing error text, including retry guidance. */
  displayedError: string | null;
  /** The input itself is the problem, as opposed to the network or a service. */
  inputInvalid: boolean;
  retryable: boolean;
  history: ImportHistoryItem[];
  historyAnnouncement: string;
  submit: (event: FormEvent) => void;
  retry: () => void;
  selectHistoryItem: (item: ImportHistoryItem) => void;
  clearHistory: () => void;
  cancel: () => void;
  /** Stop loading without moving focus, because the user is on another step. */
  abortLoad: () => void;
  /** Return to import keeping the input and the loaded setlist. */
  backToImport: () => void;
  /** Return to import with a cleared input and no setlist. */
  reset: () => void;
}

/** Owns the input, the loaded setlist, its errors, and the recent-import history. */
export function useSetlistImport({
  onLoaded,
  onShowImport,
  onRestart,
}: UseSetlistImportParams): SetlistImport {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  );
  const [inputValue, setInputValueState] = useState('');
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);
  const [history, setHistory] = useState<ImportHistoryItem[]>(readImportHistory);
  const [historyAnnouncement, setHistoryAnnouncement] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const currentRequestRef = useRef(0);
  const requestCounterRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    currentRequestRef.current = 0;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
  }, []);

  useEffect(() => cancel, [cancel]);

  // The control that was used is disabled or removed, so focus would fall back to the page.
  const focusInput = useCallback(() => {
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const recordImport = useCallback((item: ImportHistoryItem) => {
    // Another tab may have imported or cleared something since this one was opened.
    const next = pushImportHistoryItem(readImportHistory(), item);
    setHistory(next);
    writeImportHistory(next);
  }, []);

  const load = useCallback(
    async (rawValue: string): Promise<Setlist | null> => {
      const trimmed = rawValue.trim();
      const validationError = getInvalidInputError(trimmed);
      setError(validationError);
      if (validationError) return null;
      setHistoryAnnouncement('');

      const requestId = ++requestCounterRef.current;
      currentRequestRef.current = requestId;
      abortControllerRef.current?.abort();
      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      setLoading(true);
      try {
        const result = await requestSetlist(trimmed, { signal: abortController.signal });
        if (currentRequestRef.current !== requestId) return null;
        if (!isOk(result)) {
          setError(classifyImportError(result.error));
          setSetlist(null);
          focusInput();
          return null;
        }
        setSetlist(result.value);
        recordImport({ input: trimmed, setlistId: result.value.id });
        return result.value;
      } catch (caught) {
        if (isAbortError(caught) || currentRequestRef.current !== requestId) return null;
        setError(networkImportError(getErrorMessage(caught, 'Network error.')));
        setSetlist(null);
        focusInput();
        return null;
      } finally {
        if (currentRequestRef.current === requestId) cancel();
      }
    },
    [cancel, focusInput, recordImport]
  );

  const loadAndAdvance = (value: string): void => {
    void load(value)
      .then((loaded) => {
        if (loaded) onLoaded(loaded);
      })
      .catch(() => {
        setError((current) => current ?? LOAD_FAILURE);
      });
  };

  return {
    inputValue,
    setInputValue: (value) => {
      setInputValueState(value);
      setError(null);
    },
    inputRef,
    setlist,
    loading,
    displayedError: formatImportError(error),
    inputInvalid: error?.code === 'invalid-input' || error?.code === 'not-found',
    retryable: error?.retryable ?? false,
    history: hydrated ? history : [],
    historyAnnouncement,
    submit: (event) => {
      event.preventDefault();
      if (getInvalidInputError(inputValue)) focusInput();
      loadAndAdvance(inputValue);
    },
    retry: () => {
      loadAndAdvance(inputValue);
    },
    selectHistoryItem: (item) => {
      setInputValueState(item.input);
      loadAndAdvance(item.input);
    },
    clearHistory: () => {
      setHistory([]);
      clearImportHistory();
      setHistoryAnnouncement('Recent imports cleared.');
      focusInput();
    },
    cancel: () => {
      cancel();
      focusInput();
    },
    abortLoad: cancel,
    backToImport: onShowImport,
    reset: () => {
      cancel();
      setInputValueState('');
      setSetlist(null);
      setError(null);
      onRestart();
    },
  };
}
