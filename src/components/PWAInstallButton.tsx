import { useState } from 'react';
import { Download, Monitor } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenGuide: () => void;
  variant?: 'rail' | 'portal';
}

export function PWAInstallButton({
  onOpenGuide,
  variant = 'rail',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [installing, setInstalling] = useState(false);

  // Per PWA standards, suppress the install CTA when already running in standalone desktop window
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        const accepted = await install();
        if (!accepted) {
          onOpenGuide();
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    onOpenGuide();
  };

  if (variant === 'portal') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={installing}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-sky-900/15 bg-white/90 text-slate-800 hover:bg-white shadow-sm whitespace-nowrap"
      >
        <Monitor className="w-3.5 h-3.5 text-sky-600" />
        {installing
          ? 'Instalando PWA...'
          : isInstallable
            ? 'Instalar App no PC'
            : 'Instalar PWA / PC'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={installing}
      className="dragao-accent-btn w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors"
    >
      <span className="flex items-center gap-1.5 truncate">
        <Monitor className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">
          {installing
            ? 'Instalando App...'
            : isInstallable
              ? 'Instalar PWA no PC'
              : 'Instalar no PC / PWA'}
        </span>
      </span>
      <Download className="w-3.5 h-3.5 shrink-0" />
    </button>
  );
}
