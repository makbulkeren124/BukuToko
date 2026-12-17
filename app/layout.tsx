import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './globals.css';
import {
  buildSiteMetadata,
  buildStructuredDataJsonLd,
  resolveStaticSiteUrl,
} from '@/lib/metadata';

const staticSiteUrl = resolveStaticSiteUrl();

export const metadata = buildSiteMetadata(staticSiteUrl, '/');

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const jsonLd = buildStructuredDataJsonLd(staticSiteUrl);

  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAF9F6] text-[#2D2D2A]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
