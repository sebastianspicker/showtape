'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/ui/error-message';
import { Button } from '@/ui/Button';
import { ErrorAlert } from '@/ui/ErrorAlert';
import { authorizeMusicKit, isMusicKitAuthorized } from '@/client/music/client';
import { describeMusicError } from '@/client/music/errors';

export interface AppleMusicAuthorizationProps {
  onAuthorized?: () => void;
  label?: string;
}

export function AppleMusicAuthorization({
  onAuthorized,
  label = 'Connect Apple Music',
}: AppleMusicAuthorizationProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Sign-in happens in another window. Continue with the options of the moment it finishes, and
  // not at all when the user has left this step meanwhile.
  const onAuthorizedRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    onAuthorizedRef.current = onAuthorized ?? null;
    return () => {
      onAuthorizedRef.current = null;
    };
  }, [onAuthorized]);
  // This replaces the button the user just pressed, so take over its focus.
  useEffect(() => {
    containerRef.current?.querySelector('button')?.focus();
  }, []);

  const authorize = async () => {
    setError(null);
    setLoading(true);
    try {
      await authorizeMusicKit();
      if (!(await isMusicKitAuthorized())) {
        throw new Error('Apple Music authorization was not confirmed. Try connecting again.');
      }
      onAuthorizedRef.current?.();
    } catch (authorizationError) {
      setError(
        describeMusicError(authorizationError) ??
          getErrorMessage(authorizationError, 'Authorization failed.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="connect-apple-music" ref={containerRef}>
      <Button onClick={() => void authorize()} loading={loading} loadingChildren="Connecting…">
        {label}
      </Button>
      {error ? <ErrorAlert message={error} /> : null}
    </div>
  );
}
