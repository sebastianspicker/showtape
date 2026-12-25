# Changelog

This file records user-visible and maintainer-relevant changes. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Archived, 2026-12-07

Archived. The repository is no longer maintained; see ARCHIVE.md.

## Unreleased

Current root-package version: `0.3.0-alpha.1`, untagged and unpublished.

### Added

- The playlist can be named before it is created.
- Search results and chosen recordings show album and length.
- The browser's Back button follows the steps, and leaving unfinished work asks first.
- Apple Music can be disconnected after an export.
- A button leads to the next song that needs a choice.

- Public `/privacy` and `/terms` routes backed by maintained root documents.
- Showtape product metadata, web manifest icons, and browser mark.
- Visible setlist.fm source attribution using the validated response URL or the
  setlist.fm homepage fallback.
- A public-boundary check for local state and sensitive file patterns.
- Optional ordered duplicate removal and bounded session recovery for known
  partial track-add failures.

### Changed

- New design: a white setlist taped to a black stage, with a new wordmark and icon.
- A suggestion counts as a match only when title and artist agree. Other songs are
  left for you to choose.
- Matching again keeps the recordings and skips you chose yourself.
- Before sign-in, songs are searched in your browser's region instead of the US.
- An export reports success only after Apple Music confirmed every song. A sign-in
  Apple no longer accepts can be renewed, and an interrupted export then continues.
- A second playlist from the same setlist needs a confirmation, also when an earlier
  export was interrupted and the selection has changed since.
- Event dates are written as 7 Sep 2026.
- `NEXT_PUBLIC_APPLE_MUSIC_APP_ID` is gone; MusicKit never read it.
- `ALLOWED_ORIGIN` entries are normalized. If none is usable, no Apple token is issued.
- Per-client rate limits ignore `X-Real-IP`.
- `GET /api/health` answers 503 when the pages cannot be served.
- Node.js 22.13 or later is required. Next.js is at 16.5.

### Fixed

- After an import error, the next click on the import button was lost.
- Titles such as "50 ft. Queenie" were cut before the search.
- Unreachable Apple Music no longer blocks the matching step.

### Earlier in this version

- When `ALLOWED_ORIGIN` is set, the Apple developer token carries those origins
  in its `origin` claim, so Apple accepts the token only from them.
- The Apple developer token is signed with Node's built-in crypto; `jose` is now
  a development dependency only.
- With `TRUST_PROXY=1`, per-client rate limiting keys on the last
  `X-Forwarded-For` entry, the one the trusted proxy appends, instead of the
  first, client-supplied one. This assumes exactly one trusted proxy hop.
- Browser import history in the pre-v3 formats is no longer migrated; the old keys
  are removed when the app loads.
- Redesigned the web app and static demo around one taped-down setlist sheet.
- The matching stage shows why automatic matching or a manual search failed,
  after "Details:", and logs the reason to the browser console.
- A rejected setlist.fm API key (HTTP 401 or 403) is now treated like a missing
  key: logged on the server and shown as a retryable "temporarily unavailable"
  error instead of an input error.
- Unexpected API route errors and CSP artifact validation failures are logged on
  the server.
- Overrode `source-map-js` to 1.2.2 (GHSA-68fv-2mgg-jv7q).
- The documentation and privacy page no longer describe native clients, which
  are not part of this repository.
- Reconstructed the codebase around explicit boundaries: one module per API
  endpoint under `src/server/routes` with a single environment reader, one
  same-origin API caller in the browser, and one state owner per workflow stage.
  The HTTP contract, browser storage keys, and interface copy are unchanged.
- Updated Next.js to 16.3.8 (GHSA-vcvr-r3jv-pc5j) and restored the pnpm
  security overrides, which pnpm 9 had silently ignored in
  `pnpm-workspace.yaml`; they now live in `package.json`.
- Returning to matching after leaving it mid-run now resumes searching the
  songs that were still pending instead of leaving them stuck.
- The CSP build check ignores Next's runtime route cache, so restarting a
  build that has already served pages no longer fails closed.
- A missing `SETLISTFM_API_KEY` is logged server-side.
- Renamed the application from Setlist to Playlist to Showtape.
- Updated the web application to Next.js 16 and React 19.
- Replaced the removed demo route with a static workflow demo using bundled sample data.
- Browser import history now retains only user-entered URLs or IDs and parsed IDs.
- Setlist requests now have a 10 second total upstream deadline, coalesce identical
  in-flight IDs, validate the minimum response shape, and keep bounded 429 retry.
- API routes return structured error codes and apply documented rate-limit policy.
- MusicKit logic is split into token, client, catalog, and playlist modules.
- The application now uses one root Next.js package with explicit contracts,
  domain, server, client, workflow, and UI boundaries. Browser API calls are
  intentionally same-origin only.

### Fixed

- Catalog search, playlist creation and adding tracks use MusicKit v3's
  `api.music` call. The previous call path does not exist in MusicKit v3, so
  every live Apple Music request failed. When Apple refuses a write with an HTTP
  4xx status other than 408, Showtape now reports a definite failure instead of
  an unconfirmed one.
- Song titles with a word that ends in "ft" or "feat", such as
  "Left Behind - Live", are no longer cut short in the Apple Music search query.
- The duplicate-songs hint no longer says "No duplicates found" while duplicates
  are kept, and the review list shows each track once when duplicates are
  removed.
- After Apple Music leaves a playlist create unconfirmed, going back and
  returning to the export step in the same tab no longer offers a plain
  "Create playlist" again.
- Setlist IDs that differ only in letter case share one server cache entry.
- Reaching the export step again for a setlist with a known partial export
  that ran with duplicate removal turned on (for example after a reload) no
  longer discards that export.
- Primary buttons no longer force horizontal scrolling at a 320px width with
  enlarged text.
- Error messages from rejections without a message show the fallback text
  instead of "[object Object]".
- Ambiguous Apple Music create or add failures no longer offer an unsafe automatic
  retry that could duplicate playlists or tracks.
- Late setlist and matching responses no longer overwrite newer user work.
- Browser history, diagnostic, trace, key, report, and local tool paths are covered
  by the public repository boundary.
- API failure bodies, oversized upstream responses, timeout states, and cache bounds
  return deterministic errors.

## 0.2.1, 2026-03-22

### Added

- React Testing Library, jsdom, component tests, and CSP middleware tests.

### Fixed

- Accessible search-result names and dynamic loading status text.
- MusicKit initialization timeout settlement and development-only error logging.

## 0.2.0, 2026-03-22

### Added

- Content Security Policy and browser security headers.
- MusicKit client integration tests.

### Fixed

- Export resume writes now tolerate unavailable browser storage.
- Playlist response handling uses a declared MusicKit response type.

## 0.1.0

### Added

- Initial application, API handlers, documentation, and scripts.
