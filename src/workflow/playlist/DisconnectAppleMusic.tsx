'use client';

import { useState } from 'react';
import { disconnectMusicKit } from '@/client/music/client';
import { Button } from '@/ui/Button';

/** MusicKit stays signed in on this browser, which matters on a shared one. */
export function DisconnectAppleMusic({ disabled = false }: { disabled?: boolean }) {
  const [status, setStatus] = useState<'connected' | 'working' | 'disconnected' | 'failed'>(
    'connected'
  );
  const disconnect = async () => {
    setStatus('working');
    try {
      await disconnectMusicKit();
      setStatus('disconnected');
    } catch {
      setStatus('failed');
    }
  };
  return (
    <div className="disconnect-apple-music">
      {status === 'disconnected' ? null : (
        <Button
          variant="quiet"
          disabled={disabled}
          loading={status === 'working'}
          onClick={() => void disconnect()}
        >
          Disconnect Apple Music
        </Button>
      )}
      <p role="status" className="support-text">
        {status === 'disconnected' ? 'Apple Music is disconnected on this browser.' : null}
        {status === 'failed' ? 'Could not disconnect. Try again.' : null}
      </p>
    </div>
  );
}
