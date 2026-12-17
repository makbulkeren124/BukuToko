import { Suspense } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import SiTokoWorkspace from '@/components/SiTokoWorkspace';
import { WorkspacePageSkeleton } from '@/components/WorkspaceSkeleton';
import { getServerSession } from '@/lib/auth';
import {
  APP_DESCRIPTION,
  APP_TITLE,
  buildSiteMetadata,
  resolveRequestSiteUrl,
  SOCIAL_BOT_UA_RE,
} from '@/lib/metadata';
import { getSupabaseConfigStatus } from '@/lib/supabase';

export async function generateMetadata(): Promise<Metadata> {
  const hdrs = await headers();
  return buildSiteMetadata(resolveRequestSiteUrl(hdrs), '/');
}

async function WorkspaceLoader() {
  const session = await getServerSession();
  if (!session) {
    const hdrs = await headers();
    const ua = hdrs.get('user-agent') || '';
    if (SOCIAL_BOT_UA_RE.test(ua)) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 text-center">
          <div className="max-w-md space-y-2">
            <Image
              src="/icon-512.png"
              alt="Logo BukuToko"
              width={96}
              height={96}
              className="mx-auto mb-3 h-20 w-20 object-contain"
            />
            <h1 className="text-[20px] font-bold text-[#2D2D2A]">
              {APP_TITLE}
            </h1>
            <p className="text-[14px] text-[#63625D]">{APP_DESCRIPTION}</p>
          </div>
        </main>
      );
    }
    redirect('/login');
  }

  const supabaseStatus = getSupabaseConfigStatus();

  return (
    <SiTokoWorkspace
      username={session.username}
      account={{
        id: session.id,
        email: session.email,
        username: session.username,
      }}
      initialSupabaseConfigured={supabaseStatus.configured}
      initialSupabaseMessage={supabaseStatus.reason}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<WorkspacePageSkeleton />}>
      <WorkspaceLoader />
    </Suspense>
  );
}
