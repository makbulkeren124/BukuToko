import type { Metadata } from 'next';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'siToko — Buku Log Harian Barang Masuk & Keluar',
  description:
    'Aplikasi pencatatan log barang masuk, barang keluar, dan pembayaran harian toko.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAF9F6] text-[#2D2D2A]">
        {children}
      </body>
    </html>
  );
}
