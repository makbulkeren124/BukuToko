import type { Metadata } from 'next';

export const APP_NAME = 'BukuToko';
export const APP_TITLE = 'BukuToko — Buku Log Harian Barang Masuk & Keluar';
export const APP_DESCRIPTION =
  'Buku log digital sederhana untuk mencatat barang masuk, barang keluar, serta rincian pembayaran tunai dan transfer bank toko secara rapi dan siap offline (PWA).';

export const SOCIAL_BOT_UA_RE =
  /WhatsApp|Barcelona|Meta-ExternalAgent|meta-externalfetcher|MetaInspector|Instagram|facebookexternalhit|facebookcatalog|Facebot|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview|Pinterest|redditbot|Mastodon|Misskey|Pleroma|Bluesky|Cardyb|Line|Viber|kakaotalk|Embedly|Iframely|vkShare|BitlyBot|Quora Link Preview|opengraph|Applebot|Googlebot|AdsBot-Google|Mediapartners-Google|bingbot|BingPreview|DuckDuckBot|YandexBot|Baiduspider/i;

export function resolveStaticSiteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

  if (raw) {
    try {
      return new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    } catch {
      // Abaikan URL tidak valid, gunakan fallback localhost
    }
  }
  return new URL('http://localhost:3000');
}

export function resolveRequestSiteUrl(hdrs: Headers): URL {
  const envUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) {
    try {
      return new URL(envUrl.startsWith('http') ? envUrl : `https://${envUrl}`);
    } catch {
      // Lanjut ke header request
    }
  }

  const forwardedHost = hdrs.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || hdrs.get('host')?.trim();

  if (host) {
    const isLocal =
      host.startsWith('localhost') ||
      host.startsWith('127.0.0.1') ||
      host.startsWith('[::1]');
    const forwardedProto = hdrs.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto = forwardedProto || (isLocal ? 'http' : 'https');
    try {
      return new URL(`${proto}://${host}`);
    } catch {
      // Fallback ke static site URL
    }
  }

  return resolveStaticSiteUrl();
}

export function buildSiteMetadata(baseUrl: URL, pathname = '/'): Metadata {
  const pageUrl = new URL(pathname, baseUrl).toString();
  const ogBannerUrl = new URL('/og-image.png', baseUrl).toString();
  const squareIconUrl = new URL('/icon-512.png', baseUrl).toString();
  const isHttps = baseUrl.protocol === 'https:';

  return {
    metadataBase: baseUrl,
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    applicationName: APP_NAME,
    keywords: [
      'BukuToko',
      'buku log toko',
      'pencatatan barang masuk keluar',
      'catatan transaksi harian',
      'rekap pembayaran tunai transfer',
      'kasir toko pwa',
    ],
    authors: [{ name: APP_NAME }],
    creator: APP_NAME,
    publisher: APP_NAME,
    category: 'business',
    alternates: {
      canonical: pageUrl,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { url: '/icon.png', type: 'image/png' },
      ],
      shortcut: '/icon-192.png',
      apple: [
        { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    },
    openGraph: {
      type: 'website',
      locale: 'id_ID',
      url: pageUrl,
      siteName: APP_NAME,
      title: APP_TITLE,
      description: APP_DESCRIPTION,
      images: [
        {
          url: ogBannerUrl,
          ...(isHttps ? { secureUrl: ogBannerUrl } : {}),
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: 'BukuToko — Buku Log Harian Barang Masuk & Keluar',
        },
        {
          url: squareIconUrl,
          ...(isHttps ? { secureUrl: squareIconUrl } : {}),
          width: 512,
          height: 512,
          type: 'image/png',
          alt: 'Logo BukuToko',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: APP_TITLE,
      description: APP_DESCRIPTION,
      images: [
        {
          url: ogBannerUrl,
          width: 1200,
          height: 630,
          alt: 'BukuToko — Buku Log Harian Barang Masuk & Keluar',
        },
      ],
    },
  };
}

export function buildStructuredDataJsonLd(baseUrl: URL) {
  const originUrl = new URL('/', baseUrl).toString();
  const logoUrl = new URL('/icon-512.png', baseUrl).toString();
  const imageUrl = new URL('/og-image.png', baseUrl).toString();

  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: APP_NAME,
    alternateName: 'BukuToko.',
    url: originUrl,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'All',
    inLanguage: 'id-ID',
    description: APP_DESCRIPTION,
    image: imageUrl,
    logo: logoUrl,
  };
}
