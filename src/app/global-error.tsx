'use client';

import { getErrorMessage } from '@/ui/error-message';
import { ErrorBoundaryView } from '@/ui/ErrorBoundaryView';
import { PRODUCT_NAME } from '@/content/brand';
import '../styles/globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const message = getErrorMessage(error, 'An unexpected error occurred. You can try again.');

  return (
    <html lang="en">
      <body>
        <title>{`Error · ${PRODUCT_NAME}`}</title>
        <div className="setlist-sheet">
          <ErrorBoundaryView message={message} onReset={reset} />
        </div>
      </body>
    </html>
  );
}
