import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from 'next/font/google';
import Link from 'next/link';
import { PRODUCT_DESCRIPTION, PRODUCT_NAME } from '@/content/brand';
import { Wordmark } from '@/ui/Wordmark';
import '../styles/globals.css';

const condensed = IBM_Plex_Sans_Condensed({
  weight: '700',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-condensed',
});

const sans = IBM_Plex_Sans({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

const mono = IBM_Plex_Mono({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plex-mono',
});

/** Social images need an absolute address, which only a deployment with a known origin has. */
function siteOrigin(): URL | undefined {
  const first = process.env.ALLOWED_ORIGIN?.split(',')[0]?.trim();
  return first && URL.canParse(first) && first.startsWith('https://') ? new URL(first) : undefined;
}

const metadataBase = siteOrigin();
const images = metadataBase
  ? [{ url: '/icons/social.png', width: 1200, height: 630, alt: PRODUCT_NAME }]
  : undefined;

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s · ${PRODUCT_NAME}` },
  description: PRODUCT_DESCRIPTION,
  metadataBase,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/showtape-mark.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: PRODUCT_NAME,
    description: PRODUCT_DESCRIPTION,
    type: 'website',
    siteName: PRODUCT_NAME,
    images,
  },
  twitter: {
    card: images ? 'summary_large_image' : 'summary',
    title: PRODUCT_NAME,
    description: PRODUCT_DESCRIPTION,
    images,
  },
  appleWebApp: {
    capable: true,
    title: PRODUCT_NAME,
    statusBarStyle: 'black',
  },
};

export const viewport: Viewport = { themeColor: '#111111' };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${condensed.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <div className="setlist-sheet">
          <header className="site-header">
            <Link href="/" className="product-link" aria-label={`${PRODUCT_NAME} home`}>
              <Wordmark />
            </Link>
          </header>
          <div className="site-content">{children}</div>
        </div>
        <footer className="site-footer">
          <p>Public alpha · Network connection and Apple Music subscription required.</p>
          <nav aria-label="Project information">
            <a href="https://www.setlist.fm/">Setlist data: setlist.fm</a>
            {/* A new tab, because leaving the page would discard an unfinished setlist. */}
            <a href="/privacy" target="_blank">
              Privacy
            </a>
            <a href="/terms" target="_blank">
              Terms
            </a>
          </nav>
          <p>
            Apple and Apple Music are trademarks of Apple Inc., registered in the U.S. and other
            countries and regions.
          </p>
        </footer>
      </body>
    </html>
  );
}
