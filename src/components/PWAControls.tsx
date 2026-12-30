import React, { useState } from 'react';
import { Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { ModalDialog, SecondaryButton } from './ui';

export const PWAInstallButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <SecondaryButton
        type="button"
        icon={<Smartphone className="w-4 h-4" />}
        onClick={() => void install()}
        className={className}
      >
        Pasang di Perangkat
      </SecondaryButton>
    );
  }

  return (
    <>
      <SecondaryButton
        type="button"
        icon={<Smartphone className="w-4 h-4" />}
        onClick={() => setShowGuide(true)}
        className={className}
      >
        Pasang Aplikasi
      </SecondaryButton>

      <ModalDialog
        open={showGuide}
        title="Pasang di Layar Utama"
        onClose={() => setShowGuide(false)}
      >
        {isIOS ? (
          <div className="space-y-3 text-sm text-[#374151] dark:text-[#D1D5DB]">
            <p>
              1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.
            </p>
            <p>
              2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#374151] dark:text-[#D1D5DB]">
            <p>
              Untuk memasang di Android langsung dari browser Chrome: ketuk menu <strong>⋮</strong> di kanan atas, lalu pilih <strong>Tambahkan ke layar utama / Instal aplikasi</strong>.
            </p>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Untuk menghasilkan file .apk, terbitkan aplikasi terlebih dahulu lalu kemas URL publiknya menggunakan PWABuilder atau proyek Capacitor di mesin lokal dengan Android SDK.
            </p>
          </div>
        )}
      </ModalDialog>
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:right-auto z-40 flex items-center gap-2 rounded-xl border border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#2A1D08] px-3.5 py-2 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Data lokal tetap dapat digunakan.</span>
    </div>
  );
};
