'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { cleanupDevServiceWorker } from '@/lib/pwa/register-service-worker';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void cleanupDevServiceWorker();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali akun Anda.');
        setLoading(false);
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('Tidak dapat terhubung ke server. Coba lagi beberapa saat.');
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-[100dvh] flex items-center justify-center bg-[#FAF9F6] overflow-x-hidden px-4 py-6 sm:px-8 sm:py-10 lg:px-14 xl:px-20">
      {/* Background image */}
      <Image
        src="/background.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[22%_bottom] sm:object-center select-none pointer-events-none"
      />

      {/* Lapisan lembut agar teks di kiri & kartu login tetap mudah dibaca */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#FAF9F6]/65 sm:bg-[#FAF9F6]/35 lg:bg-gradient-to-r lg:from-[#FAF9F6]/92 lg:via-[#FAF9F6]/65 lg:to-[#FAF9F6]/15 pointer-events-none"
      />

      <div className="relative z-10 mx-auto w-full max-w-5xl lg:max-w-[1120px] xl:max-w-[1200px] flex flex-col lg:flex-row items-center lg:justify-between gap-8 lg:gap-14 xl:gap-20">
        {/* Identitas & Penjelasan BukuToko (Tampil di luar card pada laptop/desktop) */}
        <div className="hidden lg:flex lg:flex-col lg:items-start lg:flex-1 lg:max-w-[540px] xl:max-w-[580px]">
          <Image
            src="/icon.png"
            alt="Logo BukuToko"
            width={168}
            height={112}
            priority
            className="h-24 xl:h-28 w-auto object-contain shrink-0"
          />

          <div className="mt-5 xl:mt-6">
            <h1 className="text-[40px] xl:text-[48px] font-bold leading-[1.1] tracking-[-0.025em] text-[#2D2D2A]">
              BukuToko<span className="text-[#4A6B5D]">.</span>
            </h1>
            <p className="mt-2 text-[17px] xl:text-[19px] font-semibold leading-[1.4] text-[#4A6B5D]">
              Buku Log Harian Barang Masuk &amp; Keluar
            </p>
          </div>

          <p className="mt-5 xl:mt-6 text-[16px] xl:text-[17.5px] leading-[1.75] text-[#2D2D2A]/85">
            <strong>BukuToko</strong> adalah buku log digital sederhana untuk
            mencatat aktivitas harian toko Anda — mulai dari barang keluar yang
            terbeli pelanggan, stok barang masuk dari supplier, hingga rincian
            pembayaran tunai maupun transfer bank secara rapi dan mudah dicari
            kapan saja.
          </p>
        </div>

        {/* Login Card */}
        <section
          aria-label="Form Masuk BukuToko"
          className="w-full max-w-[420px] shrink-0 rounded-[16px] bg-[#FAF9F6]/94 backdrop-blur-md border border-[#E4E2DC] shadow-xl p-5 sm:p-8"
        >
          {/* Header brand khusus mobile & tablet (< lg) */}
          <div className="flex lg:hidden items-center gap-3 pb-4 sm:pb-5 mb-4 sm:mb-5 border-b border-[#E4E2DC]">
            <Image
              src="/icon.png"
              alt="Logo BukuToko"
              width={72}
              height={48}
              priority
              className="h-10 sm:h-12 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[20px] sm:text-[22px] font-bold leading-[1.2] text-[#2D2D2A]">
                BukuToko<span className="text-[#4A6B5D]">.</span>
              </p>
              <p className="mt-0.5 text-[12px] sm:text-[13px] text-[#63625D]">
                Buku Log Harian Barang Masuk &amp; Keluar
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-[17px] sm:text-[19px] font-semibold text-[#2D2D2A]">
              Masuk ke Akun Toko
            </h2>
            <p className="mt-1 text-[12.5px] sm:text-[13px] leading-relaxed text-[#63625D]">
              Silakan masuk untuk mencatat transaksi harian dan memantau rekap
              pembayaran toko.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-4 sm:mt-5 space-y-3.5 sm:space-y-4"
          >
            {error && (
              <div
                role="alert"
                className="rounded-[8px] bg-[#F5E6E4] border border-[#8F3D38]/20 px-3.5 py-2.5 text-[13px] font-medium text-[#8F3D38]"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#96948E]" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@toko.com"
                  className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] pl-9 pr-3.5 py-2.5 text-[16px] sm:text-[14px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#96948E]" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] pl-9 pr-10 py-2.5 text-[16px] sm:text-[14px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[6px] p-1.5 text-[#96948E] hover:text-[#2D2D2A] transition-colors cursor-pointer"
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Lihat password'
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-60 px-4 py-2.5 text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
            >
              {loading ? 'Memeriksa akun...' : 'Masuk ke Buku Log'}
            </button>
          </form>

          <p className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-[#E4E2DC] text-center text-[11.5px] sm:text-[12px] leading-relaxed text-[#63625D]">
            Gunakan email dan password yang terdaftar di sistem toko. Hubungi
            pemilik toko jika lupa akses.
          </p>
        </section>
      </div>
    </main>
  );
}
