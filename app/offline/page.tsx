import type { Metadata } from 'next';
import OfflineTransactionWorkspace from '@/components/OfflineTransactionWorkspace';

export const metadata: Metadata = {
  title: 'BukuToko — Mode Offline',
  description:
    'Workspace pencatatan barang masuk dan keluar secara offline di perangkat Anda.',
};

export default function OfflinePage() {
  return <OfflineTransactionWorkspace />;
}

