import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Eye, EyeOff, KeyRound, Loader2, Save, ShieldCheck } from 'lucide-react';
import { useDataStore, type PaymentPublicConfig } from '@/store/useDataStore';
import { supabase } from '@/lib/supabase';
import { Badge, Field, Panel, fieldClass } from '@/components/portal/ui';

type SecretState = {
  testSecretKey: string;
  liveSecretKey: string;
  testSecretKeySet: boolean;
  liveSecretKeySet: boolean;
  testSecretKeyMask: string;
  liveSecretKeyMask: string;
};

const emptySecrets: SecretState = {
  testSecretKey: '',
  liveSecretKey: '',
  testSecretKeySet: false,
  liveSecretKeySet: false,
  testSecretKeyMask: '',
  liveSecretKeyMask: '',
};

export default function PortalPaymentSettings() {
  const { paymentPublicConfig, setPaymentPublicConfig } = useDataStore();
  const [config, setConfig] = useState<PaymentPublicConfig>(paymentPublicConfig);
  const [secrets, setSecrets] = useState<SecretState>(emptySecrets);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showTestSecret, setShowTestSecret] = useState(false);
  const [showLiveSecret, setShowLiveSecret] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!supabase) {
        setLoading(false);
        setError('Connect Supabase to manage live payment keys.');
        return;
      }
      setLoading(true);
      setError(null);
      const { data, error: invokeError } = await supabase.functions.invoke('payment-config', { method: 'GET' });
      if (cancelled) return;
      if (invokeError || !data?.ok) {
        setError((data as { error?: string } | null)?.error ?? invokeError?.message ?? 'Could not load payment settings.');
      } else {
        setConfig(data.config as PaymentPublicConfig);
        setSecrets((prev) => ({
          ...prev,
          ...(data.secrets as Partial<SecretState>),
          testSecretKey: '',
          liveSecretKey: '',
        }));
      }
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    const body = {
      config,
      secrets: {
        ...(secrets.testSecretKey.trim() ? { testSecretKey: secrets.testSecretKey.trim() } : {}),
        ...(secrets.liveSecretKey.trim() ? { liveSecretKey: secrets.liveSecretKey.trim() } : {}),
      },
    };

    const { data, error: invokeError } = await supabase.functions.invoke('payment-config', { body });
    if (invokeError || !data?.ok) {
      const code = (data as { error?: string } | null)?.error ?? invokeError?.message ?? 'save_failed';
      const friendly: Record<string, string> = {
        invalid_test_public_key: 'Test public key must start with pk_test_.',
        invalid_live_public_key: 'Live public key must start with pk_live_.',
        invalid_test_secret_key: 'Test secret key must start with sk_test_.',
        invalid_live_secret_key: 'Live secret key must start with sk_live_.',
        forbidden: 'Only the Super Admin can manage payment keys.',
      };
      setError(friendly[code] ?? code);
      setSaving(false);
      return;
    }

    const nextConfig = data.config as PaymentPublicConfig;
    setConfig(nextConfig);
    setPaymentPublicConfig(nextConfig);
    setSecrets((prev) => ({
      ...prev,
      ...(data.secrets as Partial<SecretState>),
      testSecretKey: '',
      liveSecretKey: '',
    }));
    setNotice(`Payment settings saved. Active mode: ${nextConfig.mode === 'live' ? 'Live' : 'Test'}.`);
    setSaving(false);
  }

  const activePublic = config.mode === 'live' ? config.livePublicKey : config.testPublicKey;
  const activeSecretSet = config.mode === 'live' ? secrets.liveSecretKeySet : secrets.testSecretKeySet;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Payment settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage Paystack test/live keys for the school. Secret keys are stored server-side and never shown in full.
          </p>
        </div>
        <Badge tone={config.mode === 'live' ? 'green' : 'amber'}>
          {config.mode === 'live' ? 'Live mode' : 'Test mode'}
        </Badge>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{notice}</p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="p-5">
          <div className="flex items-center gap-2 text-brand-navy">
            <ShieldCheck className="h-4 w-4" />
            <p className="text-[12px] font-semibold">Active checkout</p>
          </div>
          <p className="mt-3 text-[13px] text-slate-700">
            Mode: <span className="font-semibold">{config.mode === 'live' ? 'Live (real charges)' : 'Test (no real charges)'}</span>
          </p>
          <p className="mt-2 text-[12px] text-slate-500">Public key: {activePublic ? `${activePublic.slice(0, 10)}...` : 'Not set'}</p>
          <p className="mt-1 text-[12px] text-slate-500">Secret key: {activeSecretSet ? 'Configured on server' : 'Not set'}</p>
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            Families can pay online only when the active mode has both a public key and a server-side secret key.
          </p>
        </Panel>

        <Panel className="p-5 lg:col-span-2">
          {loading ? (
            <div className="flex items-center gap-2 text-[13px] text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading payment settings...</div>
          ) : (
            <form onSubmit={save} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Active mode" required>
                  <select className={fieldClass} value={config.mode} onChange={(e) => setConfig({ ...config, mode: e.target.value as PaymentPublicConfig['mode'] })}>
                    <option value="test">Test</option>
                    <option value="live">Live</option>
                  </select>
                </Field>
                <Field label="Online payments">
                  <label className="mt-2 flex items-center gap-2 text-[13px] text-slate-700">
                    <input type="checkbox" checked={config.enabled} onChange={(e) => setConfig({ ...config, enabled: e.target.checked })} />
                    Enable Paystack checkout
                  </label>
                </Field>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-amber-700" />
                  <p className="text-[13px] font-semibold text-brand-ink">Test keys</p>
                  {secrets.testSecretKeySet && <Badge tone="green">Secret set</Badge>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Test public key">
                    <input className={fieldClass} value={config.testPublicKey} onChange={(e) => setConfig({ ...config, testPublicKey: e.target.value.trim() })} placeholder="pk_test_..." autoComplete="off" />
                  </Field>
                  <Field label="Test secret key">
                    <div className="relative">
                      <input className={`${fieldClass} pr-10`} type={showTestSecret ? 'text' : 'password'} value={secrets.testSecretKey} onChange={(e) => setSecrets({ ...secrets, testSecretKey: e.target.value })} placeholder={secrets.testSecretKeySet ? `Saved (${secrets.testSecretKeyMask})` : 'sk_test_...'} autoComplete="new-password" />
                      <button type="button" onClick={() => setShowTestSecret((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label="Toggle test secret visibility">
                        {showTestSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Leave secret blank to keep the currently saved secret.</p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-700" />
                  <p className="text-[13px] font-semibold text-brand-ink">Live keys</p>
                  {secrets.liveSecretKeySet && <Badge tone="green">Secret set</Badge>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Live public key">
                    <input className={fieldClass} value={config.livePublicKey} onChange={(e) => setConfig({ ...config, livePublicKey: e.target.value.trim() })} placeholder="pk_live_..." autoComplete="off" />
                  </Field>
                  <Field label="Live secret key">
                    <div className="relative">
                      <input className={`${fieldClass} pr-10`} type={showLiveSecret ? 'text' : 'password'} value={secrets.liveSecretKey} onChange={(e) => setSecrets({ ...secrets, liveSecretKey: e.target.value })} placeholder={secrets.liveSecretKeySet ? `Saved (${secrets.liveSecretKeyMask})` : 'sk_live_...'} autoComplete="new-password" />
                      <button type="button" onClick={() => setShowLiveSecret((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label="Toggle live secret visibility">
                        {showLiveSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Use live keys only when you are ready for real charges.</p>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary !py-2.5 text-[13px] disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? 'Saving...' : 'Save payment settings'}
                </button>
              </div>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}
