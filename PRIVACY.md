# Privacy

## Data minimization

- You don’t need an account. You sign in to your own Apple Music account through MusicKit, and Showtape never stores your Apple credentials.
- Showtape shows public setlist.fm data and uses it to build your playlist. The server reuses a setlist from memory for one hour and may hold it until it is replaced or restarted; the app never writes it to disk.
- This alpha has no analytics, no advertising, and no Showtape user-account database.

## Where data lives

- Apple handles MusicKit sign-in, catalog search, and playlist creation under Apple’s own privacy terms. MusicKit keeps you signed in on this browser until you choose “Disconnect Apple Music” after an export or clear the site data.
- Setlist content comes from setlist.fm under its terms and privacy policy.
- Your host may log request metadata such as IP address and path. What gets logged, and for how long, depends on the deployment; the app does not log credential values on purpose.
- Your browser keeps up to eight recent setlist URLs or IDs and their parsed IDs in localStorage. You can clear them on the import step.
- While a playlist is being created, sessionStorage keeps its name, ID and address, the selected and remaining song IDs, and a note if Apple did not confirm the result. This is removed when the export finishes, and otherwise when you close the tab. After 30 minutes an unfinished export is no longer offered. When the remaining songs are known, you can add them with one click.

## Network-only public alpha

- There is no service worker, no offline access, and no background sync. Import, matching, authorization, and playlist creation all need a network connection.

For formal terms, see TERMS.md.
