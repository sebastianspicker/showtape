'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/ui/Button';
import { getSafeAppleUrl } from './appleUrl';
import { DisconnectAppleMusic } from './DisconnectAppleMusic';
import type { CreatedPlaylist } from './usePlaylistExport';

interface SuccessExportStateProps {
  created: CreatedPlaylist;
  onStartAnother?: VoidFunction;
}

export function SuccessExportState({ created, onStartAnother }: SuccessExportStateProps) {
  const safeAppleUrl = getSafeAppleUrl(created.url);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      className="terminal-state terminal-state--success export-terminal"
      aria-labelledby="success-title"
    >
      <h3 id="success-title" ref={headingRef} tabIndex={-1}>
        Playlist created
      </h3>
      <p className="playlist-name">{created.name}</p>
      <p className="success-count">
        {created.count} {created.count === 1 ? 'song' : 'songs'} added, in the order you reviewed.
      </p>
      {safeAppleUrl ? null : (
        <p className="success-count">You find it in your Apple Music library.</p>
      )}
      <div className="step-actions">
        {safeAppleUrl ? (
          <a
            href={safeAppleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="button button--primary"
          >
            Open in Apple Music
          </a>
        ) : null}
        {onStartAnother ? (
          <Button variant={safeAppleUrl ? 'secondary' : 'primary'} onClick={onStartAnother}>
            Import another setlist
          </Button>
        ) : null}
        <DisconnectAppleMusic />
      </div>
    </section>
  );
}
