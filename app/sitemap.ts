import type {MetadataRoute} from 'next'
import {resolveStaticSiteUrl} from '@/lib/metadata'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = resolveStaticSiteUrl()
  return [
    {
      url: new URL('/', baseUrl).toString(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: new URL('/login', baseUrl).toString(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ]
}
