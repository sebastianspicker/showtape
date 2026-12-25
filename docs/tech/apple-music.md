# Apple Music integration

## Account setup

Configure MusicKit in your Apple Developer account, create a MusicKit private
key, and set the three Apple variables described in
[deployment and configuration](../DEPLOYMENT.md). Apple keeps the current account
and key requirements in the
[Apple Music API documentation](https://developer.apple.com/documentation/applemusicapi).

## Token boundary

`src/server/apple-token/sign.ts` signs a one-hour ES256 developer token from the
server-only team ID, key ID, and private key, using Node's built-in crypto. When
`ALLOWED_ORIGIN` is set, the token carries those origins in its `origin` claim,
so other websites cannot reuse it. The browser reuses that token for
50 minutes to initialize MusicKit. MusicKit v3 reads no app ID.

MusicKit obtains the user's authorization token in the browser. Showtape never
sends the user token, playlist name, selected track IDs, or Apple responses
through its API routes.

## Browser operations and write safety

Before sign-in, the browser searches the catalog of the region in its language
setting, because MusicKit reports `us` until the user is authorized; afterwards it
uses the account's storefront. If the account turns out to be in another region,
the export first checks that every selected song exists there. A suggestion counts
as a match only when title and artist agree; anything else is left for the user.

The browser creates a library playlist after
explicit authorization, and adds selected songs in ordered batches of 100.
Catalog results stay in a bounded five-minute browser-memory cache.

Calls go through MusicKit v3's `music.api.music(path, query, options)`. Apple
answers a refused write with an HTTP 4xx status (other than 408); Showtape treats
that as definite, and a refused add-tracks batch keeps the exact remaining IDs
for one resumable operation. HTTP 401 and 403 mean that the sign-in is no longer
accepted. MusicKit would keep using it, so Showtape signs out and asks the user to
connect again. A transport failure, a timeout, or a 5xx is
ambiguous: Apple may have applied the write before the browser saw the response.
In that case Showtape asks you to inspect your library and does not retry
automatically. Both writes are recorded before they are sent, so a reload in
between keeps the warning too. If the selection has changed since, the export cannot
be continued, and creating another playlist needs a confirmation. An unconfirmed playlist create is remembered in the tab's
`sessionStorage`, so going back and returning to the export step keeps the
warning instead of offering a plain create; if the browser blocks that storage,
the warning lasts only while the export step stays open.

Live authorization and playlist writes need an Apple Music account and sit
outside the automated test boundary.
