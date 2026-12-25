import type { DevTokenResponse } from '@/contracts/api';
import type { AppleSigningConfig } from '../config';
import { signDeveloperToken } from './sign';

// Visitors only see this message; the reason stays in the server log.
const UNAVAILABLE: DevTokenResponse = { error: 'Apple Music is temporarily unavailable.' };

export async function issueDeveloperToken(
  credentials: AppleSigningConfig,
  origins: readonly string[] | null = null
): Promise<DevTokenResponse> {
  if (!credentials.ok) {
    console.error(
      `Apple Developer Token is not configured. Missing env var(s): ${credentials.missing.join(', ')}.`
    );
    return UNAVAILABLE;
  }
  if (origins?.length === 0) {
    // Signing now would issue a token that works on every website, which nobody asked for.
    console.error('Apple Developer Token was not issued: ALLOWED_ORIGIN holds no usable origin.');
    return UNAVAILABLE;
  }
  try {
    return { token: signDeveloperToken({ ...credentials, origins }) };
  } catch (error) {
    console.error(
      'Apple Developer Token signing failed:',
      error instanceof Error ? error.message : String(error)
    );
    return UNAVAILABLE;
  }
}
