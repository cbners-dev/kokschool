import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudUpload, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SYNC_EVENT, type SyncEventDetail } from '@/lib/dataSync';

type Phase = 'saving' | 'saved' | 'error';

interface ToastState {
  phase: Phase;
  message: string;
  /** Bumped on every event so the enter animation replays. */
  key: number;
}

/**
 * Global save-feedback overlay.
 *
 * Modelled on the profile page's success animation: a dimmed, blurred screen
 * with a large icon that scales in and a bold confirmation line. Any store
 * mutation inside the portal is written through `dataSync`, which emits
 * `kok:sync-status`, so every page gets the same response.
 */
export function SaveToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    function clearHideTimer() {
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
    }

    function onSync(event: Event) {
      const detail = (event as CustomEvent<SyncEventDetail>).detail;
      if (!detail) return;
      clearHideTimer();

      if (detail.status === 'saving') {
        setToast({
          phase: 'saving',
          message: detail.message ?? 'Saving changes…',
          key: Date.now(),
        });
        return;
      }

      if (detail.status === 'saved') {
        setToast({
          phase: 'saved',
          message: detail.message ?? 'All changes saved',
          key: Date.now(),
        });
        hideTimer.current = window.setTimeout(() => setToast(null), 2200);
        return;
      }

      setToast({
        phase: 'error',
        message: detail.message ?? 'Changes could not be saved. We will retry automatically.',
        key: Date.now(),
      });
      hideTimer.current = window.setTimeout(() => setToast(null), 5000);
    }

    window.addEventListener(SYNC_EVENT, onSync);
    return () => {
      clearHideTimer();
      window.removeEventListener(SYNC_EVENT, onSync);
    };
  }, []);

  const offline = typeof navigator !== 'undefined' && !navigator.onLine;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.key}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-brand-ink/70 px-6 backdrop-blur-sm"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <motion.div
            className="flex w-full max-w-xl flex-col items-center justify-center text-center"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.15, opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            {toast.phase === 'saving' && (
              <>
                <span className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28" aria-hidden="true">
                  <span className="absolute inset-0 rounded-full border-[5px] border-white/15" />
                  <span className="sync-orbit absolute inset-0 rounded-full border-[5px] border-transparent border-t-brand-gold" />
                  {offline ? (
                    <WifiOff className="h-10 w-10 text-brand-gold sm:h-12 sm:w-12" />
                  ) : (
                    <CloudUpload className="h-10 w-10 text-brand-gold sm:h-12 sm:w-12" />
                  )}
                </span>
                <p className="mt-6 font-display text-2xl font-bold text-white sm:text-3xl">
                  {offline ? 'Waiting for connection' : 'Saving changes…'}
                </p>
                <p className="mt-2 max-w-md text-sm text-white/70 sm:text-base">
                  {offline
                    ? 'Your edit is stored and will sync when you reconnect.'
                    : 'Writing your changes to the school database.'}
                </p>
              </>
            )}

            {toast.phase === 'saved' && (
              <>
                <CheckCircle2 className="sync-pop h-24 w-24 text-emerald-400 sm:h-28 sm:w-28" aria-hidden="true" />
                <p className="mt-6 font-display text-2xl font-bold text-white sm:text-3xl">
                  {toast.message}
                </p>
                <p className="mt-2 max-w-md text-sm text-white/70 sm:text-base">
                  Synced across every signed-in device.
                </p>
              </>
            )}

            {toast.phase === 'error' && (
              <>
                <AlertTriangle className="sync-pop h-24 w-24 text-amber-400 sm:h-28 sm:w-28" aria-hidden="true" />
                <p className="mt-6 font-display text-2xl font-bold text-white sm:text-3xl">
                  Could not save changes
                </p>
                <p className="mt-2 max-w-md text-sm text-white/70 sm:text-base">{toast.message}</p>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
