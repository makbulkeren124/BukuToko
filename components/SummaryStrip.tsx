import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Landmark,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { TransactionSummary } from '@/lib/types';
import { SummaryStripSkeleton } from './WorkspaceSkeleton';

export type SummaryCardFilter = 'KELUAR' | 'MASUK' | 'TUNAI' | 'TRANSFER';

interface SummaryStripProps {
  summary: TransactionSummary;
  activeFilter: SummaryCardFilter | null;
  onSelectFilter: (filter: SummaryCardFilter) => void;
  loading?: boolean;
}

export default function SummaryStrip({
  summary,
  activeFilter,
  onSelectFilter,
  loading,
}: SummaryStripProps) {
  if (loading) {
    return <SummaryStripSkeleton />;
  }

  const cards: Array<{
    key: SummaryCardFilter;
    label: string;
    value: string;
    subtext: string;
    icon: typeof ArrowUpRight;
    iconBg: string;
    iconColor: string;
    activeClass: string;
  }> = [
    {
      key: 'KELUAR',
      label: 'Barang Keluar (Terbeli)',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_keluar_qty)} item`,
      subtext: `${summary.total_keluar_count} catatan keluar`,
      icon: ArrowUpRight,
      iconBg: 'bg-[#E6EFEA]',
      iconColor: 'text-[#365447]',
      activeClass: 'bg-[#FDFCFA] border-[#4A6B5D] ring-1 ring-[#4A6B5D]/25',
    },
    {
      key: 'MASUK',
      label: 'Barang Masuk Toko',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_masuk_qty)} item`,
      subtext: `${summary.total_masuk_count} catatan masuk`,
      icon: ArrowDownLeft,
      iconBg: 'bg-[#EFECE4]',
      iconColor: 'text-[#6E5A38]',
      activeClass: 'bg-[#FDFCFA] border-[#6E5A38] ring-1 ring-[#6E5A38]/25',
    },
    {
      key: 'TUNAI',
      label: 'Total Pembayaran Tunai',
      value: formatRupiah(summary.total_tunai),
      subtext: 'Akumulasi transaksi tunai',
      icon: Banknote,
      iconBg: 'bg-[#ECEBE6]',
      iconColor: 'text-[#2D2D2A]',
      activeClass: 'bg-[#FDFCFA] border-[#2D2D2A] ring-1 ring-[#2D2D2A]/20',
    },
    {
      key: 'TRANSFER',
      label: 'Total Pembayaran Transfer',
      value: formatRupiah(summary.total_transfer),
      subtext: 'Akumulasi transaksi transfer',
      icon: Landmark,
      iconBg: 'bg-[#E4EDF2]',
      iconColor: 'text-[#2F5870]',
      activeClass: 'bg-[#FDFCFA] border-[#3B6E8C] ring-1 ring-[#3B6E8C]/25',
    },
  ];

  return (
    <section
      aria-label="Ringkasan Harian"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectFilter(card.key)}
            className={`w-full text-left rounded-[10px] border px-4 py-3.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
              isActive
                ? card.activeClass
                : 'bg-[#F3F2EE] border-[#E4E2DC] hover:bg-[#ECEAE4] hover:border-[#D5D2C9]'
            }`}
          >
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                {card.label}
              </p>
              <p
                className={`mt-1.5 text-[22px] font-bold leading-[1.2] text-[#2D2D2A] tabular-nums truncate ${
                  loading ? 'opacity-50' : ''
                }`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-[12px] text-[#63625D]">{card.subtext}</p>
            </div>
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] ${card.iconBg} ${card.iconColor}`}
            >
              <Icon className="h-4 w-4" />
            </div>
          </button>
        );
      })}
    </section>
  );
}
