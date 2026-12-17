import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import SiTokoWorkspace from '@/components/SiTokoWorkspace';
import { getServerSession } from '@/lib/auth';
import { getSupabaseConfigStatus } from '@/lib/supabase';

async function WorkspaceLoader() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  const supabaseStatus = getSupabaseConfigStatus();

  return (
    <SiTokoWorkspace
      username={session.username}
      initialSupabaseConfigured={supabaseStatus.configured}
      initialSupabaseMessage={supabaseStatus.reason}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-[14px] text-[#63625D]">
          Membuka buku log siToko...
        </div>
      }
    >
      <WorkspaceLoader />
    </Suspense>
  );
}
