'use client';

import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { ErrorAlert } from './ErrorAlert';

/**
 * A component whose code is fetched when it is first shown. Unlike React.lazy, a failed download
 * stays inside this place and can be retried, so the page around it keeps its state.
 */
export function deferred<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  loadingText: string
): ComponentType<Props> {
  let cached: ComponentType<Props> | null = null;
  return function Deferred(props: Props) {
    const [Loaded, setLoaded] = useState<ComponentType<Props> | null>(() => cached);
    const [failed, setFailed] = useState(false);
    const start = useCallback(() => {
      let current = true;
      load().then(
        (component) => {
          cached = component;
          if (current) setLoaded(() => component);
        },
        () => {
          if (current) setFailed(true);
        }
      );
      return () => {
        current = false;
      };
    }, []);
    useEffect(() => (cached ? undefined : start()), [start]);
    if (Loaded) return <Loaded {...props} />;
    return failed ? (
      <ErrorAlert
        message="This step could not be loaded. Check your connection; your choices are kept."
        onRetry={() => {
          setFailed(false);
          start();
        }}
      />
    ) : (
      <p role="status">{loadingText}</p>
    );
  };
}
