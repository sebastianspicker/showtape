import type { Metadata } from 'next';
import { termsItems } from '@/content/legal';
import { PRODUCT_NAME } from '@/content/brand';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <main id="main" className="main-content prose-page" tabIndex={-1}>
      <h1>Terms of use</h1>
      <p>By using {PRODUCT_NAME}, you agree to the following:</p>
      <ul>
        {termsItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </main>
  );
}
