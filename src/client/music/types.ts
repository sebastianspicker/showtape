/** Catalog track shape exposed by the concrete browser MusicKit adapter. */
export interface AppleMusicTrack {
  id: string;
  name: string;
  artistName?: string;
  albumName?: string;
  durationMs?: number;
}

export function isValidAppleMusicTrack(track: unknown): track is AppleMusicTrack {
  if (!track || typeof track !== 'object') return false;
  const id = (track as Record<string, unknown>).id;
  return typeof id === 'string' && id.trim().length > 0;
}

export interface MusicKitGlobal {
  configure(options: MusicKitConfigureOptions): Promise<MusicKitInstance> | MusicKitInstance | void;
  getInstance(): MusicKitInstance;
}

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal;
  }
}

export interface MusicKitConfigureOptions {
  developerToken: string;
  app: { name: string; build: string };
  storefrontId?: string;
}

export interface MusicKitInstance {
  authorize(): Promise<string>;
  unauthorize(): Promise<void>;
  isAuthorized: boolean;
  storefrontId: string;
  api: {
    music: (
      path: string,
      queryParameters?: Record<string, string>,
      options?: { fetchOptions?: RequestInit }
    ) => Promise<{ data?: unknown } | undefined>;
  };
}

export interface CreatePlaylistResult {
  id: string;
  url?: string;
}

export interface MusicKitSearchResponse {
  results?: {
    songs?: {
      data?: Array<{
        id?: unknown;
        attributes?: {
          name?: string;
          artistName?: string;
          albumName?: string;
          durationInMillis?: number;
        };
      }>;
    };
  };
}

export interface MusicKitPlaylistCreateResponse {
  data?: Array<{
    id: string;
    attributes?: { url?: string };
  }>;
}
