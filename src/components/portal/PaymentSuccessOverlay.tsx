import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';

export interface PaymentSuccessState {
  title: string;
  message?: string;
  amount?: number;
  reference?: string;
  detail?: string;
}

interface PaymentSuccessOverlayProps {
  success: PaymentSuccessState | null;
  /** Time the confirmation stays on screen before the page reloads. */
  reloadDelayMs?: number;
}

const naira = (amount: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount);

/**
 * Full-screen confirmation shown after a payment or manual-payment request has
 * been accepted by the server/store. The page reloads itself once the cloud
 * sync has already finished so the ledger, balances and daily collection
 * records are loaded fresh from Supabase.
 */
export function PaymentSuccessOverlay({ success, reloadDelayMs = 2600 }: PaymentSuccessOverlayProps) {
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => {
      window.location.reload();
    }, reloadDelayMs);
    return () => window.clearTimeout(timer);
  }, [success, reloadDelayMs]);

  useEffect(() => {
    if (!success) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [success]);

  return (
    <AnimatePresence>
      {success && (
        <motion.div
          className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-brand-ink px-5 py-10 text-center"
          role="status"
          aria-live="assertive"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 38%, rgba(254,209,4,0.30) 0%, rgba(11,11,15,0) 55%), linear-gradient(160deg, #0B0B0F 0%, #1C1C22 55%, #050507 100%)',
            }}
          />
          <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }} />

          {[...Array(10)].map((_, index) => (
            <motion.span
              key={index}
              className="pointer-events-none absolute h-2 w-2 rounded-full bg-brand-gold"
              style={{
                left: `${10 + ((index * 17) % 80)}%`,
                top: `${14 + ((index * 23) % 70)}%`,
              }}
              initial={{ scale: 0, opacity: 0, y: 20 }}
              animate={{
                scale: [0, 1.1, 0.4],
                opacity: [0, 0.9, 0],
                y: [-10, -50 - (index % 4) * 14],
                x: [(index % 3 - 1) * 18, (index % 3 - 1) * 48],
              }}
              transition={{ duration: 1.9, delay: 0.15 + index * 0.08, ease: 'easeOut' }}
            />
          ))}

          <motion.div
            className="relative z-10 flex w-full max-w-xl flex-col items-center"
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
          >
            <motion.img
              src="/brand/kok-logo-256.png"
              alt="King of Kings International City Schools crest"
              className="crest-tile h-16 w-16 rounded-2xl p-1.5 shadow-2xl sm:h-20 sm:w-20"
              initial={{ scale: 0.5, rotate: -12, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ delay: 0.08, type: 'spring', stiffness: 200, damping: 14 }}
            />

            <div className="relative mt-7 flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
              <motion.span
                className="absolute inset-0 rounded-full border-4 border-brand-gold/25"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.12, duration: 0.4 }}
              />
              <motion.span
                className="absolute inset-0 rounded-full border-4 border-transparent border-t-brand-gold border-r-brand-gold"
                animate={{ rotate: 360 }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
              />
              <motion.span
                className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_50px_rgba(16,185,129,0.55)] sm:h-28 sm:w-28"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.18, type: 'spring', stiffness: 260, damping: 13 }}
              >
                <motion.span
                  initial={{ scale: 0, rotate: -35 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.34, type: 'spring', stiffness: 320, damping: 14 }}
                >
                  <Check className="h-12 w-12 stroke-[3.5] sm:h-14 sm:w-14" aria-hidden="true" />
                </motion.span>
              </motion.span>
            </div>

            <motion.p
              className="mt-6 text-[11px] font-bold uppercase tracking-[0.24em] text-brand-gold"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28 }}
            >
              King of Kings International City Schools
            </motion.p>
            <motion.h2
              className="mt-2 font-display text-2xl font-bold text-white sm:text-4xl"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34 }}
            >
              {success.title}
            </motion.h2>
            {typeof success.amount === 'number' && (
              <motion.p
                className="mt-3 font-display text-3xl font-bold text-brand-gold sm:text-4xl"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4, type: 'spring', stiffness: 240, damping: 15 }}
              >
                {naira(success.amount)}
              </motion.p>
            )}
            {success.message && (
              <motion.p
                className="mt-3 max-w-md text-sm leading-6 text-white/80"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.46 }}
              >
                {success.message}
              </motion.p>
            )}
            {success.reference && (
              <motion.p
                className="mt-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[11px] text-white/80"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.52 }}
              >
                Ref: {success.reference}
              </motion.p>
            )}

            <motion.div
              className="mt-8 h-1.5 w-56 overflow-hidden rounded-full bg-white/15 sm:w-72"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
            >
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-brand-gold to-emerald-400"
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: Math.max(0.8, reloadDelayMs / 1000), ease: 'linear' }}
              />
            </motion.div>
            <motion.p
              className="mt-3 text-[11px] font-medium text-white/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
            >
              {success.detail ?? 'Refreshing the portal to load the confirmed record…'}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
