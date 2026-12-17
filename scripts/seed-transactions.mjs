import fs from 'node:fs'
import path from 'node:path'
import {createClient} from '@supabase/supabase-js'

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return
  const content = fs.readFileSync(filePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    let value = line.slice(eqIdx + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

function getDateOffsetISO(daysAgo) {
  const dt = new Date()
  dt.setDate(dt.getDate() - daysAgo)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt)
}

const cwd = process.cwd()
loadEnvFile(path.join(cwd, '.env.local'))
loadEnvFile(path.join(cwd, '.env'))

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim()

if (!supabaseUrl || !supabaseSecretKey) {
  console.error(
    'Error: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY wajib terisi di .env.local.',
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

const today = getDateOffsetISO(0)
const yesterday = getDateOffsetISO(1)
const twoDaysAgo = getDateOffsetISO(2)

const INITIAL_TRANSACTIONS = [
  // Barang MASUK (Stok Toko)
  {
    tanggal: twoDaysAgo,
    nama_barang: 'Lemari Besi 120 Aktif',
    jumlah: 60,
    satuan: 'Unit',
    status: 'MASUK',
    harga: null,
    alamat: 'Hiloki Aset',
    metode_pembayaran: null,
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: null,
  },
  {
    tanggal: twoDaysAgo,
    nama_barang: 'Sofa 3.2.1 Turky Coklat',
    jumlah: 4,
    satuan: 'Set',
    status: 'MASUK',
    harga: null,
    alamat: 'Surya Baru',
    metode_pembayaran: null,
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: null,
  },
  {
    tanggal: yesterday,
    nama_barang: 'Meja Kantor 1/2 Biro',
    jumlah: 10,
    satuan: 'Unit',
    status: 'MASUK',
    harga: 4500000,
    alamat: 'Jalas Indah',
    metode_pembayaran: 'TUNAI',
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: 'Lunas saat barang tiba',
  },
  {
    tanggal: today,
    nama_barang: 'Rak Arsip Besi 5 Susun',
    jumlah: 12,
    satuan: 'Unit',
    status: 'MASUK',
    harga: null,
    alamat: 'Surya Baru',
    metode_pembayaran: null,
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: null,
  },

  // Barang KELUAR (Terbeli Pelanggan)
  {
    tanggal: yesterday,
    nama_barang: 'Sofa 3.2.1 Turky Coklat',
    jumlah: 1,
    satuan: 'Set',
    status: 'KELUAR',
    harga: 4300000,
    alamat: 'Rujab Sekda',
    metode_pembayaran: 'TRANSFER',
    bank_transfer: 'BSI',
    pengirim_transfer: 'a.n. Bapak Ahmad',
    catatan: null,
  },
  {
    tanggal: yesterday,
    nama_barang: 'Kursi Direktur Jaring',
    jumlah: 3,
    satuan: 'Unit',
    status: 'KELUAR',
    harga: 2550000,
    alamat: 'Polda',
    metode_pembayaran: 'TUNAI',
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: null,
  },
  {
    tanggal: today,
    nama_barang: 'Lemari Besi 120 Aktif',
    jumlah: 2,
    satuan: 'Unit',
    status: 'KELUAR',
    harga: 3200000,
    alamat: 'SD 1 Mamuju',
    metode_pembayaran: 'TRANSFER',
    bank_transfer: 'Bank Sulselbar',
    pengirim_transfer: 'a.n. Bendahara SD 1',
    catatan: 'DP 1 Jt',
  },
  {
    tanggal: today,
    nama_barang: 'Meja Kantor 1/2 Biro',
    jumlah: 1,
    satuan: 'Unit',
    status: 'KELUAR',
    harga: 950000,
    alamat: 'Ambil Sendiri',
    metode_pembayaran: 'TUNAI',
    bank_transfer: null,
    pengirim_transfer: null,
    catatan: null,
  },
  {
    tanggal: today,
    nama_barang: 'Rak Arsip Besi 5 Susun',
    jumlah: 2,
    satuan: 'Unit',
    status: 'KELUAR',
    harga: 1900000,
    alamat: 'Pelabuhan Ferry',
    metode_pembayaran: 'TRANSFER',
    bank_transfer: 'BRI',
    pengirim_transfer: 'a.n. Ibu Hj. Siti',
    catatan: 'Titip kirim sore',
  },
]

async function main() {
  const args = new Set(process.argv.slice(2))
  const shouldReset = args.has('--reset')

  if (shouldReset) {
    console.log('Menghapus seluruh data transaksi lama (--reset)...')
    const {error: deleteError} = await supabase
      .from('transactions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000')

    if (deleteError) {
      console.error('Gagal menghapus data lama:', deleteError.message)
      process.exit(1)
    }
  }

  console.log(`Memasukkan ${INITIAL_TRANSACTIONS.length} data awal barang masuk & keluar...`)

  const {data, error} = await supabase
    .from('transactions')
    .insert(INITIAL_TRANSACTIONS)
    .select('id, tanggal, nama_barang, jumlah, satuan, status, harga')

  if (error) {
    console.error('Gagal memasukkan data awal:', error.message)
    process.exit(1)
  }

  const masukCount = data.filter((r) => r.status === 'MASUK').length
  const keluarCount = data.filter((r) => r.status === 'KELUAR').length

  console.log(
    `Berhasil memasukkan ${data.length} transaksi (${masukCount} MASUK, ${keluarCount} KELUAR).`,
  )
}

main().catch((err) => {
  console.error('Terjadi kesalahan tak terduga:', err)
  process.exit(1)
})
