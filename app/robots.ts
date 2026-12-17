import type {MetadataRoute} from 'next'
import {resolveStaticSiteUrl} from '@/lib/metadata'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolveStaticSiteUrl()
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/og-image.png', '/icon.png', '/icon-512.png'],
        disallow: ['/api/', '/offline'],
      },
    ],
    sitemap: new URL('/sitemap.xml', baseUrl).toString(),
  }
}
