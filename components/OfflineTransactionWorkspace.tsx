'use client';

import SiTokoWorkspace from './SiTokoWorkspace';

export default function OfflineTransactionWorkspace() {
  return (
    <SiTokoWorkspace
      initialSupabaseConfigured={true}
      isOfflineRoute={true}
    />
  );
}

