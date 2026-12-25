import { PRODUCT_NAME } from './brand';

export const privacySections = [
  {
    title: 'Data minimization',
    items: [
      'You don’t need an account. You sign in to your own Apple Music account through MusicKit, and Showtape never stores your Apple credentials.',
      'Showtape shows public setlist.fm data and uses it to build your playlist. The server reuses a setlist from memory for one hour and may hold it until it is replaced or restarted; the app never writes it to disk.',
      'This alpha has no analytics, no advertising, and no Showtape user-account database.',
    ],
  },
  {
    title: 'Where data lives',
    items: [
      'Apple handles MusicKit sign-in, catalog search, and playlist creation under Apple’s own privacy terms. MusicKit keeps you signed in on this browser until you choose “Disconnect Apple Music” after an export or clear the site data.',
      'Setlist content comes from setlist.fm under its terms and privacy policy.',
      'Your host may log request metadata such as IP address and path. What gets logged, and for how long, depends on the deployment; the app does not log credential values on purpose.',
      'Your browser keeps up to eight recent setlist URLs or IDs and their parsed IDs in localStorage. You can clear them on the import step.',
      'While a playlist is being created, sessionStorage keeps its name, ID and address, the selected and remaining song IDs, and a note if Apple did not confirm the result. This is removed when the export finishes, and otherwise when you close the tab. After 30 minutes an unfinished export is no longer offered. When the remaining songs are known, you can add them with one click.',
    ],
  },
  {
    title: 'Network-only public alpha',
    items: [
      'There is no service worker, no offline access, and no background sync. Import, matching, authorization, and playlist creation all need a network connection.',
    ],
  },
] as const;

export const termsItems = [
  'Follow Apple’s and setlist.fm’s terms and policies.',
  'Use setlist.fm API access only for an allowed purpose, and keep the source attribution links the app shows.',
  'Avoid excessive API use or automated abuse.',
  'Accept that this public alpha depends on network access and third-party services, so imports, matching, authorization, and playlist creation may be unavailable or may fail.',
  'Accept that the tool comes as is, without warranty, and that the maintainers are not liable for data loss or service interruption beyond what applicable law allows.',
] as const;

export function renderPrivacyMarkdown(): string {
  const sections = privacySections
    .map(
      (section) => `## ${section.title}\n\n${section.items.map((item) => `- ${item}`).join('\n')}`
    )
    .join('\n\n');
  return `# Privacy\n\n${sections}\n\nFor formal terms, see TERMS.md.\n`;
}

export function renderTermsMarkdown(): string {
  return `# Terms of Use\n\nBy using ${PRODUCT_NAME}, you agree to:\n\n${termsItems
    .map((item) => `- ${item}`)
    .join('\n')}\n`;
}
