import type {Metadata} from 'next'

export const APP_NAME = 'BukuToko'
export const APP_TITLE = 'BukuTok | Buku Log Harian Barang Masuk & Keluar'
export const APP_DESCRIPTION =
  'Aplikasi pencatatan log barang masuk, barang keluar, dan pembayaran harian toko.'

export const SOCIAL_BOT_UA_RE =
  /WhatsApp|facebookexternalhit|facebookcatalog|Facebot|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview/i

export function resolveStaticSiteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined)

  if (raw) {
    try {
      return new URL(raw.startsWith('http') ? raw : `https://${raw}`)
    } catch {
      // Abaikan URL tidak valid, gunakan fallback localhost
    }
  }
  return new URL('http://localhost:3000')
}

export function resolveRequestSiteUrl(hdrs: Headers): URL {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (envUrl) {
    try {
      return new URL(envUrl.startsWith('http') ? envUrl : `https://${envUrl}`)
    } catch {
      // Lanjut ke header request
    }
  }

  const forwardedHost = hdrs.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || hdrs.get('host')?.trim()

  if (host) {
    const isLocal =
      host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]')
    const forwardedProto = hdrs.get('x-forwarded-proto')?.split(',')[0]?.trim()
    const proto = forwardedProto || (isLocal ? 'http' : 'https')
    try {
      return new URL(`${proto}://${host}`)
    } catch {
      // Fallback ke static site URL
    }
  }

  return resolveStaticSiteUrl()
}

export function buildSiteMetadata(baseUrl: URL, pathname = '/'): Metadata {
  const pageUrl = new URL(pathname, baseUrl).toString()
  const ogImageUrl = new URL('/icon.png', baseUrl).toString()
  const isHttps = baseUrl.protocol === 'https:'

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
      'kasir toko',
    ],
    authors: [{name: APP_NAME}],
    alternates: {
      canonical: pageUrl,
    },
    robots: {
      index: true,
      follow: true,
    },
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [{url: '/icon.png', type: 'image/png'}],
      shortcut: '/icon.png',
      apple: [{url: '/icon.png', type: 'image/png'}],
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
          url: ogImageUrl,
          ...(isHttps ? {secureUrl: ogImageUrl} : {}),
          width: 1536,
          height: 1024,
          type: 'image/png',
          alt: 'Logo BukuToko — Buku Log Harian Barang Masuk & Keluar',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: APP_TITLE,
      description: APP_DESCRIPTION,
      images: [
        {
          url: ogImageUrl,
          alt: 'Logo BukuToko — Buku Log Harian Barang Masuk & Keluar',
        },
      ],
    },
  }
}
