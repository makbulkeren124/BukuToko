import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Landmark,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { TransactionSummary } from '@/lib/types';

interface SummaryStripProps {
  summary: TransactionSummary;
  loading?: boolean;
}

export default function SummaryStrip({ summary, loading }: SummaryStripProps) {
  const cards = [
    {
      label: 'Barang Keluar (Terbeli)',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_keluar_qty)} item`,
      subtext: `${summary.total_keluar_count} catatan keluar`,
      icon: ArrowUpRight,
      iconBg: 'bg-[#E6EFEA]',
      iconColor: 'text-[#365447]',
    },
    {
      label: 'Barang Masuk Toko',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_masuk_qty)} item`,
      subtext: `${summary.total_masuk_count} catatan masuk`,
      icon: ArrowDownLeft,
      iconBg: 'bg-[#EFECE4]',
      iconColor: 'text-[#6E5A38]',
    },
    {
      label: 'Total Pembayaran Tunai',
      value: formatRupiah(summary.total_tunai),
      subtext: 'Akumulasi transaksi tunai',
      icon: Banknote,
      iconBg: 'bg-[#ECEBE6]',
      iconColor: 'text-[#2D2D2A]',
    },
    {
      label: 'Total Pembayaran Transfer',
      value: formatRupiah(summary.total_transfer),
      subtext: 'Akumulasi transaksi transfer',
      icon: Landmark,
      iconBg: 'bg-[#E4EDF2]',
      iconColor: 'text-[#2F5870]',
    },
  ];

  return (
    <section
      aria-label="Ringkasan Harian"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] px-4 py-3.5 flex items-start justify-between gap-3"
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
          </div>
        );
      })}
    </section>
  );
}

