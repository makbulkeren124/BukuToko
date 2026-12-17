'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Lock, User } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali kredensial Anda.');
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
    <main className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 py-10">
      <div className="w-full max-w-md rounded-[12px] bg-[#F3F2EE] border border-[#E4E2DC] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#E8EFEA] text-[#4A6B5D]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold leading-[1.3] text-[#2D2D2A]">
              siToko<span className="text-[#4A6B5D]">.</span>
            </h1>
            <p className="text-[13px] text-[#63625D]">
              Buku Log Harian Barang Masuk &amp; Keluar
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-[8px] bg-[#F5E6E4] px-3.5 py-2.5 text-[13px] font-medium text-[#8F3D38]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="username"
              className="block text-[13px] font-semibold text-[#2D2D2A] mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#96948E]" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username admin"
                className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] pl-9 pr-3.5 py-2.5 text-[14px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-[13px] font-semibold text-[#2D2D2A] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#96948E]" />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] pl-9 pr-3.5 py-2.5 text-[14px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-60 px-4 py-2.5 text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
          >
            {loading ? 'Memeriksa akses...' : 'Masuk ke Buku Log'}
          </button>
        </form>
      </div>
    </main>
  );
}

