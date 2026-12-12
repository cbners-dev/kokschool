export type PaystackMethod = 'Paystack';

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: Record<string, unknown>) => { openIframe: () => void };
    };
  }
}

const PAYSTACK_SCRIPT = 'https://js.paystack.co/v1/inline.js';
let loading: Promise<boolean> | null = null;

export function getPaystackPublicKeyFromEnv(): string {
  return (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ?? '').trim();
}

export function resolvePaystackPublicKey(config?: {
  mode?: 'test' | 'live';
  testPublicKey?: string;
  livePublicKey?: string;
  enabled?: boolean;
} | null): string {
  const mode = config?.mode === 'live' ? 'live' : 'test';
  const fromConfig = (mode === 'live' ? config?.livePublicKey : config?.testPublicKey)?.trim() ?? '';
  if (fromConfig) return config?.enabled === false ? '' : fromConfig;
  // Fall back to env public key when no managed key is configured.
  return getPaystackPublicKeyFromEnv();
}

export function isPaystackConfigured(config?: {
  mode?: 'test' | 'live';
  testPublicKey?: string;
  livePublicKey?: string;
  enabled?: boolean;
} | null): boolean {
  return resolvePaystackPublicKey(config).length > 0;
}

export function loadPaystack(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.PaystackPop) return Promise.resolve(true);
  if (loading) return loading;

  loading = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PAYSTACK_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.PaystackPop)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = PAYSTACK_SCRIPT;
    script.async = true;
    script.onload = () => resolve(Boolean(window.PaystackPop));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return loading;
}

export interface PaystackCheckoutInput {
  email: string;
  amountNaira: number;
  reference: string;
  metadata?: Record<string, unknown>;
}

export type PaystackCheckoutResult =
  | { status: 'success'; reference: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export function makePaymentReference(prefix = 'KOK'): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export async function startPaystackCheckout(
  input: PaystackCheckoutInput & { publicKey?: string },
): Promise<PaystackCheckoutResult> {
  const key = (input.publicKey ?? getPaystackPublicKeyFromEnv()).trim();
  if (!key) return { status: 'error', message: 'Online payments are not configured yet.' };

  const ready = await loadPaystack();
  if (!ready || !window.PaystackPop) {
    return { status: 'error', message: 'Could not load Paystack. Check your connection and try again.' };
  }

  return new Promise<PaystackCheckoutResult>((resolve) => {
    let settled = false;
    const finish = (result: PaystackCheckoutResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      const handler = window.PaystackPop!.setup({
        key,
        email: input.email,
        amount: Math.round(input.amountNaira * 100),
        currency: 'NGN',
        ref: input.reference,
        metadata: input.metadata ?? {},
        callback: (response: { reference?: string }) => {
          finish({ status: 'success', reference: response?.reference || input.reference });
        },
        onClose: () => {
          finish({ status: 'cancelled' });
        },
      });
      handler.openIframe();
    } catch (error) {
      finish({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not start the payment.',
      });
    }
  });
}

