/** The HTTP status MusicKit v3 reports by putting the fetch Response on `error.data`. */
export function musicHttpStatus(error: unknown): number | null {
  const status = (error as { data?: { status?: unknown } } | null)?.data?.status;
  return typeof status === 'number' ? status : null;
}

/**
 * A sentence for a MusicKit failure. Its own messages are "Unauthorized" or, over HTTP/2, a bare
 * status number. Other errors keep their message, so the offline hint still recognizes them.
 */
export function describeMusicError(error: unknown): string | null {
  const status = musicHttpStatus(error);
  if (status === 429) return 'Apple Music is receiving too many requests. Try again in a minute.';
  if (status === 401 || status === 403)
    return 'Apple Music refused access. Connect again, and check that your subscription is active.';
  if (status !== null)
    return status >= 500
      ? 'Apple Music is not available right now. Try again later.'
      : `Apple Music could not complete the request (HTTP ${status}).`;
  const { message, reason } = (error ?? {}) as { message?: unknown; reason?: unknown };
  return reason === 'AUTHORIZATION_ERROR' || message === 'Unauthorized'
    ? 'Apple Music sign-in was cancelled or not completed.'
    : null;
}
