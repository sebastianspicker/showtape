// The only place under src/server (besides security/) that reads process.env.
// Getters read lazily so tests and `next build` see the environment of the moment.

export type AppleSigningCredentials = { teamId: string; keyId: string; privateKeyPem: string };

export type AppleSigningConfig =
  ({ ok: true } & AppleSigningCredentials) | { ok: false; missing: string[] };

export function setlistFmApiKey(): string | null {
  return process.env.SETLISTFM_API_KEY?.trim() || null;
}

export function appleSigningCredentials(): AppleSigningConfig {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKeyPem = process.env.APPLE_PRIVATE_KEY?.trim();
  if (teamId && keyId && privateKeyPem) return { ok: true, teamId, keyId, privateKeyPem };
  const missing = [
    ['APPLE_TEAM_ID', teamId],
    ['APPLE_KEY_ID', keyId],
    ['APPLE_PRIVATE_KEY', privateKeyPem],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name as string);
  return { ok: false, missing };
}

/** The value a browser sends as `Origin` for this entry, or null when it names no web origin. */
function browserOrigin(entry: string): string | null {
  try {
    const url = new URL(entry);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}

let reportedOriginSetting: string | null = null;

/** Null means unset. An empty list means configured without any usable origin. */
export function allowedOrigins(): string[] | null {
  const configured = (process.env.ALLOWED_ORIGIN ?? '').trim();
  if (!configured) return null;
  const entries = configured
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const origins = entries.map(browserOrigin);
  const rejected = entries.filter((_, index) => origins[index] === null);
  if (rejected.length > 0 && reportedOriginSetting !== configured) {
    reportedOriginSetting = configured;
    console.error(
      `ALLOWED_ORIGIN has entries that are not full origins such as https://showtape.example: ${rejected.join(', ')}.`
    );
  }
  return [...new Set(origins.filter((origin): origin is string => origin !== null))];
}

export function trustProxy(): boolean {
  return process.env.TRUST_PROXY === '1';
}
