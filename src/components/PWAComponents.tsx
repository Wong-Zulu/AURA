import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ showLabel?: boolean }> = ({
  showLabel = false,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    showIOSInstructions,
    setShowIOSInstructions,
    triggerInstall,
  } = usePWAInstall();

  if (isInstalled || !isInstallable) return null;

  return (
    <>
      <button
        type="button"
        onClick={triggerInstall}
        className="px-2.5 py-1.5 rounded-xl border border-[#0F4C5C]/25 bg-[#0F4C5C]/5 text-[#0F4C5C] text-xs font-semibold hover:bg-[#0F4C5C]/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
        title="Install AURA on this device for quick offline access"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={showLabel ? 'inline' : 'hidden md:inline'}>Install App</span>
      </button>

      {isIOS && showIOSInstructions && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Install AURA on iPhone / iPad
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add AURA to your Home Screen for full-screen field use.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSInstructions(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <Share className="w-4 h-4 text-[#0F4C5C] shrink-0" />
                <span>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <PlusSquare className="w-4 h-4 text-[#0F4C5C] shrink-0" />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSInstructions(false)}
              className="mt-4 w-full py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0b3b47] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold shadow-lg border border-amber-500 print:hidden"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — local data remains available</span>
    </div>
  );
};
