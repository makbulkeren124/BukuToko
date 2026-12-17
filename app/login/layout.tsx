import type { ReactNode } from 'react';
import { buildSiteMetadata, resolveStaticSiteUrl } from '@/lib/metadata';

export const metadata = buildSiteMetadata(resolveStaticSiteUrl(), '/login');

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
