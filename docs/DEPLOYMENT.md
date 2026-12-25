# Deployment and configuration

## Configuration

For local development, copy `.env.example` to `.env`. In production, pass the
same values through the process environment and keep secrets out of the
repository, logs, and anything the browser can read.

| Variable            | Requirement                 | Purpose                                                                                             |
| ------------------- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| `SETLISTFM_API_KEY` | Required for live imports   | Server-side setlist.fm API key.                                                                     |
| `APPLE_TEAM_ID`     | Required for live Apple use | Apple Developer team used to sign the developer token.                                              |
| `APPLE_KEY_ID`      | Required for live Apple use | MusicKit private-key identifier.                                                                    |
| `APPLE_PRIVATE_KEY` | Required for live Apple use | PEM private key; literal `\n` sequences are accepted.                                               |
| `ALLOWED_ORIGIN`    | Recommended in production   | Comma-separated full origins such as `https://showtape.example`. Restricts the Apple token to them. |
| `TRUST_PROXY`       | Optional                    | Set to `1` only behind a proxy that writes `X-Forwarded-For` itself.                                |

Account setup and service-specific behavior are covered in the
[Apple Music integration](tech/apple-music.md) and
[setlist.fm integration](tech/setlistfm.md) guides.

The browser only ever calls this application's same-origin `/api` paths. There
is no alternate browser API URL and no independently deployable API service.

## Local operation

From the repository root:

```bash
cp .env.example .env
corepack pnpm@9.15.3 install --frozen-lockfile
corepack pnpm@9.15.3 dev
```

The app is available at `http://localhost:3000`. When `ALLOWED_ORIGIN` is unset,
API CORS permits only exact plain-HTTP origins on `localhost` or `127.0.0.1`.

## Running the live application

This repository supports one self-hosted Next.js process:

```bash
corepack pnpm@9.15.3 install --frozen-lockfile
corepack pnpm@9.15.3 build
corepack pnpm@9.15.3 start
```

Node.js 22.13 or later is required. `build` downloads the IBM Plex fonts from
Google Fonts, so it needs network access. The variables above must be available
to the running process. If `ALLOWED_ORIGIN` is also set during `build`, its first
entry becomes the address of the social preview image; without it, pages declare
no preview image.

`next start` listens on every network interface. Add `--hostname 127.0.0.1` or a
firewall rule so that only your reverse proxy reaches it.

The repository does not ship a container image, process supervisor, reverse
proxy, deployment workflow, monitoring setup, or rollback automation. Choose and
document those in your own environment.

### Reverse proxy requirements

Showtape has no login. Anyone who reaches the instance can use up your setlist.fm
quota and fetch short-lived Apple developer tokens, so restrict access at the proxy
if the instance is not meant for the public.

Terminate TLS before the Next.js process and preserve the request origin. Set
`ALLOWED_ORIGIN` to every browser origin that serves the page. The
list goes into the Apple developer token's `origin` claim, so Apple accepts the
token only from those origins; list every origin the page is served from (for
example both the apex and `www` host), or MusicKit fails there. When
`ALLOWED_ORIGIN` is unset, as in local development, the token has no `origin`
claim. If it is set but holds no usable origin, the token route logs the problem
and answers 503 instead of signing an unrestricted token.

Every page sends `Strict-Transport-Security: max-age=63072000; includeSubDomains`.
On an apex domain, browsers will then refuse plain HTTP for all of its subdomains
for two years, even after Showtape is gone. Use a dedicated subdomain, or override
the header at the proxy, if that does not suit you.

Leave `TRUST_PROXY` unset for direct deployments. Set `TRUST_PROXY=1` only when
the proxy appends to or overwrites `X-Forwarded-For` and clients cannot reach
Next.js directly; otherwise they can evade or influence per-client limiting.
`X-Real-IP` is ignored. Showtape keys on the last `X-Forwarded-For` entry, the one
the proxy appends, so it assumes exactly one trusted proxy hop in front of
Next.js. Behind a CDN plus a proxy, that entry is the CDN's address and every
client shares one bucket. Without a trusted client key, the routes stay
available but report:

```text
X-RateLimit-Policy: disabled-direct-no-trusted-client-key
```

An independent setlist.fm admission policy remains active in direct deployments.
After cache hits and identical in-flight IDs are coalesced, each process admits
at most 32 distinct upstream operations concurrently and 120 new operations per
minute. Retries stay within the admitted operation rather than spending another
admission.

Setlist caches and rate-limit buckets live in process memory. Restarts clear
them, and multiple processes do not share them.

### Health and integration checks

After deploying, check that the process is alive and its build is complete:

```bash
curl --fail --silent https://your-app.example.com/api/health
```

The route answers 503 when the pages do, for example after `next build` ran
without the manifest step. Success does not test setlist.fm or Apple. Before calling
the service operational, separately exercise a live setlist import, MusicKit
loading and authorization, catalog matching, playlist creation, and a playlist
track write in the target browser and account. When reviewing proxy logs, keep
authorization headers, tokens, account identifiers, and user data out of what
you share.

## Static demo

The GitHub Pages artifact is a separate, simulated workflow. Build it with:

```bash
corepack pnpm@9.15.3 demo:check
corepack pnpm@9.15.3 demo:build
```

`demo:check` creates and validates a temporary artifact without keeping it.
`demo:build` writes the ignored `dist/pages` directory. The artifact contains
only the allowlisted demo HTML, CSS, JavaScript, shared global stylesheet,
Showtape mark, and `.nojekyll`.
Its content-security policy and build check reject network access, MusicKit,
navigation, and persistent browser storage.

`.github/workflows/pages.yml` publishes the demo as this repository's GitHub
Pages project site at `https://sebastianspicker.github.io/showtape/`. Publication
is manual: dispatch the workflow on `main`. Both jobs reject other branches,
and pushes or pull requests do not trigger deployment. It validates the artifact
with `--check`, rebuilds
`dist/pages`, and deploys only that directory; the live Next.js app is never
published to Pages. The repository's Pages source must be set to GitHub Actions.

To regenerate the tour screenshots, run
`corepack pnpm@9.15.3 screenshots` (it needs a Playwright Chromium install and
rebuilds the demo artifact first).

## Verification boundary

CI runs automatically only for pull requests authored by `dependabot[bot]`,
or when dispatched manually. The author check uses the pull-request author,
so a human rerun of a Dependabot request remains eligible. Ordinary pushes and
human-authored pull requests do not run these jobs. Weekly Dependabot updates
cover npm packages and GitHub Actions; no update is merged automatically.

CI checks public-tree hygiene, formatting, linting, architecture boundaries,
types, the production build, and the static demo contract on Node.js 22 and 24. A
separate job checks production dependency advisories. It does not deploy the live
application or run a complete browser journey against either external service.

## Static documents and content security policy

Next.js runs with Turbopack. The home, privacy, and terms pages
are prerendered. `pnpm build` must finish both `next build` and
`scripts/generate-csp-manifest.mjs`; running `next build` alone leaves the build
incomplete.

The second step reads inline script bodies from the emitted HTML, hashes their
exact UTF-8 bytes, and writes `.next/csp-manifest.json` containing a schema
version, build ID, document digests, and deduplicated SHA-256 hashes. Available
static error documents are included. Missing expected pages, unsupported
extraction, static nonces, inline script attributes, and a policy larger than
8 KiB all fail the build.

The server validates the manifest against the build ID and the actual HTML at
startup and whenever a runtime module initializes. A failed validation returns a
plain-text, non-cacheable 503 for document requests. Deploy the whole `.next`
build — manifest and assets included — atomically; never edit or replace files
inside a running build. Restart after replacing an artifact, and roll back HTML,
assets, and manifest together.

Static inline scripts use the generated hashes. Each response also gets a fresh
server-generated nonce, which is forwarded to Next for runtime error rendering.
The proxy replaces inbound nonce and CSP headers. Script attributes are
prohibited, and the production script policy includes neither `unsafe-inline`
nor `unsafe-eval`. Existing inline style support is handled separately from the
script policy. Document responses use `private, no-store` plus explicit CDN
no-store headers, even though Next reuses prerendered HTML internally. Icons and
the web manifest carry no per-response content, so browsers may revalidate them.

This hybrid policy is application-specific. The
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy)
explains that nonces alone force dynamic rendering; Showtape's static scripts
depend on build-time hashes instead, not on a nonce in the static HTML. This
does not enable experimental SRI or change bundlers.

For every Next.js upgrade: read the bundled CSP and rendering guides, regenerate
the manifest, verify all emitted documents and the policy size, and test the
production build in Chromium and WebKit. Check hydration, navigation, error pages,
rejected injected scripts, fresh response nonces with identical HTML, and
fail-closed startup with missing or mismatched artifacts before you ship.
