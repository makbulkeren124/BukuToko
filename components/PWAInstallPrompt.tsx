'use client';

import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = 'bukutoko_pwa_install_dismissed_v1';

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const standaloneMatch = window.matchMedia(
        '(display-mode: standalone)'
      ).matches;
      const iosStandalone = Boolean(
        (navigator as Navigator & { standalone?: boolean }).standalone
      );
      const alreadyStandalone = standaloneMatch || iosStandalone;
      setIsStandalone(alreadyStandalone);

      if (alreadyStandalone) return;

      try {
        const wasDismissed =
          window.localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
        setDismissed(wasDismissed);
      } catch {
        setDismissed(false);
      }

      const ua = navigator.userAgent;
      const isIos =
        /iPad|iPhone|iPod/.test(ua) &&
        !(window as Window & { MSStream?: unknown }).MSStream;
      const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
      setIsIosSafari(isIos && isSafari);
    }, 0);

    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }

    function handleAppInstalled() {
      setIsStandalone(true);
      setDeferredPrompt(null);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      clearTimeout(timer);
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Abaikan jika storage diblokir
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsStandalone(true);
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  }

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  return (
    <div
      role="region"
      aria-label="Instal Aplikasi BukuToko"
      className="rounded-[10px] bg-[#E8EFEA] border border-[#4A6B5D]/25 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#4A6B5D] text-[#FAF9F6] mt-0.5 sm:mt-0">
          <Smartphone className="h-4 w-4" />
        </div>
        <div className="min-w-0 text-[13px]">
          <p className="font-semibold text-[#2D2D2A]">
            Instal Aplikasi BukuToko
          </p>
          {deferredPrompt ? (
            <p className="text-[12px] text-[#365447]">
              Buka lebih cepat langsung dari layar utama dan tetap dapat mencatat
              saat offline.
            </p>
          ) : (
            <p className="text-[12px] text-[#365447] flex flex-wrap items-center gap-1">
              <span>Di Safari iOS, ketuk</span>
              <span className="inline-flex items-center gap-0.5 font-semibold">
                <Share className="h-3.5 w-3.5" /> Share
              </span>
              <span>lalu pilih</span>
              <span className="inline-flex items-center gap-0.5 font-semibold">
                <PlusSquare className="h-3.5 w-3.5" /> Add to Home Screen
              </span>
              <span>.</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstallClick()}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-60 px-3.5 py-1.5 text-[12px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {installing ? 'Menyiapkan...' : 'Install App'}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-[6px] p-1.5 text-[#365447] hover:bg-[#4A6B5D]/10 transition-colors cursor-pointer"
          aria-label="Tutup banner instalasi"
          title="Jangan tampilkan lagi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
