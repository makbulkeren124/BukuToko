function Bone({className}: {className: string}) {
  return <div aria-hidden="true" className={`skeleton-bone ${className}`} />
}

const DESKTOP_SKELETON_ROWS = [
  {
    itemWidth: 'w-48',
    hasNote: true,
    qtyWidth: 'w-14',
    priceWidth: 'w-24',
    addrWidth: 'w-28',
    isTransfer: true,
  },
  {
    itemWidth: 'w-40',
    hasNote: false,
    qtyWidth: 'w-12',
    priceWidth: 'w-20',
    addrWidth: 'w-32',
    isTransfer: false,
  },
  {
    itemWidth: 'w-52',
    hasNote: false,
    qtyWidth: 'w-16',
    priceWidth: 'w-24',
    addrWidth: 'w-24',
    isTransfer: true,
  },
  {
    itemWidth: 'w-36',
    hasNote: true,
    qtyWidth: 'w-12',
    priceWidth: 'w-20',
    addrWidth: 'w-36',
    isTransfer: false,
  },
  {
    itemWidth: 'w-44',
    hasNote: false,
    qtyWidth: 'w-14',
    priceWidth: 'w-24',
    addrWidth: 'w-28',
    isTransfer: false,
  },
  {
    itemWidth: 'w-40',
    hasNote: false,
    qtyWidth: 'w-12',
    priceWidth: 'w-20',
    addrWidth: 'w-24',
    isTransfer: true,
  },
] as const

export function SummaryStripSkeleton() {
  return (
    <section
      aria-label="Memuat ringkasan harian"
      aria-busy="true"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-[10px] border border-[#E4E2DC] bg-[#F3F2EE] px-4 py-3.5 flex items-start justify-between gap-3"
        >
          <div className="min-w-0 flex-1">
            <Bone className="h-[15px] w-32 rounded-[4px]" />
            <Bone className="mt-1.5 h-[26px] w-28 rounded-[6px]" />
            <Bone className="mt-1.5 h-[14px] w-36 rounded-[4px]" />
          </div>
          <Bone className="h-9 w-9 shrink-0 rounded-[8px]" />
        </div>
      ))}
    </section>
  )
}

export function TransactionTableSkeleton() {
  return (
    <div aria-label="Memuat daftar transaksi" aria-busy="true">
      {/* Skeleton Desktop (>= 768px): Tabel Buku Besar */}
      <div className="hidden md:block overflow-x-auto rounded-[10px] border border-[#E4E2DC] bg-[#FAF9F6]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#F3F2EE] border-b border-[#E4E2DC]">
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] whitespace-nowrap">
                Tanggal
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Nama Barang
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-right whitespace-nowrap">
                Jumlah
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] whitespace-nowrap">
                Status
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-right whitespace-nowrap">
                Harga
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Alamat / Asal
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Pembayaran
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-center whitespace-nowrap">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {DESKTOP_SKELETON_ROWS.map((row, idx) => (
              <tr key={idx} className="bg-[#FAF9F6] border-b border-[#E4E2DC] last:border-b-0">
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className="h-4 w-20 rounded-[4px]" />
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className={`h-4 ${row.itemWidth} rounded-[4px]`} />
                  {row.hasNote && <Bone className="mt-1.5 h-3.5 w-28 rounded-[4px]" />}
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className={`ml-auto h-4 ${row.qtyWidth} rounded-[4px]`} />
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className="h-5 w-16 rounded-full" />
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className={`ml-auto h-4 ${row.priceWidth} rounded-[4px]`} />
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className={`h-4 ${row.addrWidth} rounded-[4px]`} />
                </td>
                <td className="py-3.5 px-3.5 align-top">
                  <Bone className={`h-5 ${row.isTransfer ? 'w-28' : 'w-16'} rounded-full`} />
                  {row.isTransfer && <Bone className="mt-1.5 h-3.5 w-24 rounded-[4px]" />}
                </td>
                <td className="py-3 px-3.5 align-top">
                  <div className="flex items-center justify-center gap-1.5">
                    <Bone className="h-7 w-7 rounded-[6px]" />
                    <Bone className="h-7 w-7 rounded-[6px]" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Skeleton Mobile (< 768px): Kartu Log Vertikal */}
      <div className="md:hidden space-y-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Bone className="h-4 w-20 rounded-[4px]" />
              <Bone className="h-5 w-16 rounded-full" />
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Bone className="h-5 w-44 rounded-[5px]" />
                <Bone className="mt-1.5 h-4 w-24 rounded-[4px]" />
              </div>
              <Bone className="h-5 w-24 shrink-0 rounded-[5px]" />
            </div>

            <div className="pt-2 border-t border-[#E4E2DC] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Bone className="h-4 w-14 rounded-[4px]" />
                <Bone className="h-4 w-32 rounded-[4px]" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Bone className="h-4 w-20 rounded-[4px]" />
                <Bone className="h-5 w-24 rounded-full" />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E2DC]">
              <Bone className="h-7 w-14 rounded-[6px]" />
              <Bone className="h-7 w-16 rounded-[6px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function WorkspacePageSkeleton() {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#2D2D2A] pb-24 md:pb-10"
      aria-label="Memuat BukuToko"
      aria-busy="true"
    >
      {/* Top Navigation Bar Skeleton */}
      <header className="sticky top-0 z-30 bg-[#F3F2EE] border-b border-[#E4E2DC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <Bone className="h-8 sm:h-9 w-12 shrink-0 rounded-[8px]" />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <Bone className="h-6 w-24 rounded-[5px]" />
                <Bone className="hidden sm:block h-5 w-24 rounded-full" />
              </div>
              <Bone className="h-3.5 w-20 rounded-[4px]" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Bone className="h-9 w-9 sm:w-40 rounded-[8px]" />
            <Bone className="hidden md:block h-9 w-32 rounded-[8px]" />
            <Bone className="h-9 w-9 sm:w-20 rounded-[8px]" />
          </div>
        </div>
      </header>

      {/* Main Content Workspace Skeleton */}
      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-5 space-y-5 flex-1">
        <SummaryStripSkeleton />

        {/* Filter & Search Bar Skeleton */}
        <section
          aria-label="Memuat filter"
          className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Bone className="h-4 w-16 rounded-[4px] mr-1" />
              <Bone className="h-9 w-full sm:w-72 rounded-[8px]" />
            </div>
            <Bone className="h-9 w-full lg:max-w-sm rounded-[8px]" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-2 border-t border-[#E4E2DC]">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
              <div className="flex items-center gap-1.5">
                <Bone className="h-4 w-12 rounded-[4px]" />
                <Bone className="h-6 w-14 rounded-full" />
                <Bone className="h-6 w-14 rounded-full" />
                <Bone className="h-6 w-14 rounded-full" />
              </div>
              <div className="flex items-center gap-1.5">
                <Bone className="h-4 w-20 rounded-[4px]" />
                <Bone className="h-6 w-14 rounded-full" />
                <Bone className="h-6 w-14 rounded-full" />
                <Bone className="h-6 w-16 rounded-full" />
              </div>
            </div>
            <Bone className="h-4 w-28 rounded-[4px]" />
          </div>
        </section>

        <TransactionTableSkeleton />
      </main>

      {/* Mobile Floating Action Button Skeleton */}
      <div className="md:hidden fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30">
        <Bone className="h-11 w-36 rounded-full" />
      </div>
    </div>
  )
}
