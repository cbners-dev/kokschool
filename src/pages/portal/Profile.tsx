import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, ShieldCheck, UserRound, Image } from 'lucide-react';
import { CheckCircle } from 'lucide-react';
import { useAuthStore, DIVISION_LABELS, ROLE_LABELS } from '@/store/useAuthStore';
import { Panel, fieldClass, Field, Badge } from '@/components/portal/ui';
import { motion, AnimatePresence } from 'framer-motion';

export default function PortalProfile() {
  const { user, updateProfile, logout } = useAuthStore();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saved, setSaved] = useState(false);
  const [animate, setAnimate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const avatarUrl = avatarFile ? URL.createObjectURL(avatarFile) : undefined;
    updateProfile({ name: name.trim() || user.name, phone, avatarUrl });
    setSaved(true);
    setAnimate(true);
    window.setTimeout(() => {
      setSaved(false);
      setAnimate(false);
    }, 3000);
  };

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">My profile</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your portal account details.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Panel>
          <div className="flex flex-col items-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-ink text-2xl font-extrabold text-brand-gold">
              {initials}
            </span>
            <p className="mt-4 font-display text-xl font-bold text-brand-ink">{user.name}</p>
            <p className="text-xs text-slate-400">{user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge tone="brand">{ROLE_LABELS[user.role]}</Badge>
              <Badge tone="gold">{DIVISION_LABELS[user.division]}</Badge>
            </div>
            {user.title && <p className="mt-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">{user.title}</p>}
          </div>

          {/* Expanding success animation */}
          {animate && (
            <AnimatePresence>
              <motion.div
                key="success"
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center"
                style={{ opacity: 0.9 }}
              >
                <motion.div
                  className="flex flex-col items-center justify-center"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 1.2, opacity: 0 }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                >
                  <CheckCircle className="h-20 w-20 text-emerald-500" />
                  <p className="mt-4 text-xl font-bold text-white">Profile updated successfully</p>
                </motion.div>
              </motion.div>
            </AnimatePresence>
          )}

          <div className="mt-6 space-y-2 border-t border-black/5 pt-4">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Account secured with role-based access
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <UserRound className="h-3.5 w-3.5 text-brand-gold-dark" /> Division: {DIVISION_LABELS[user.division]}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/portal/login');
            }}
            className="btn-outline mt-6 w-full !py-2.5 text-[13px] !text-brand-red hover:!border-brand-red/40"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </Panel>

        <Panel title="Account details" description="Update your name and contact number">
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name" required>
              <input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Email address" hint="Contact the school administrator to change your email address.">
              <input value={user.email} readOnly className={`${fieldClass} bg-slate-50 text-slate-400`} />
            </Field>
            <Field label="Phone number">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Profile picture">
              <div className="flex flex-col items-center space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target?.files?.[0] ?? null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="btn-secondary text-sm py-1.5 px-4 rounded-xl hover:bg-brand-cream/50 transition-colors"
                >
                  <Image className="h-4 w-4 mr-2" /> Upload picture
                </button>
                {avatarFile && (
                  <img
                    src={URL.createObjectURL(avatarFile)}
                    alt="Preview"
                    className="h-16 w-16 rounded-xl object-cover border border-black/5"
                  />
                )}
                {!avatarFile && user.avatarUrl && (
                  <img
                    src={user.avatarUrl}
                    alt="Current avatar"
                    className="h-16 w-16 rounded-xl object-cover border border-black/5"
                  />
                )}
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <input value={ROLE_LABELS[user.role]} readOnly className={`${fieldClass} bg-slate-50 text-slate-400`} />
              </Field>
              <Field label="Division access">
                <input value={DIVISION_LABELS[user.division]} readOnly className={`${fieldClass} bg-slate-50 text-slate-400`} />
              </Field>
            </div>

            {saved && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                Profile updated successfully.
              </p>
            )}

            <div className="flex justify-end border-t border-black/5 pt-4">
              <button type="submit" className="btn-primary !py-2.5 text-[13px]">
                <Save className="h-4 w-4" /> Save changes
              </button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-brand-ink">Security & session</h2>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          Always sign out on shared devices. Two-factor authentication, session timeouts and audit logging are enabled
          at deployment for staff and administrator accounts.
        </p>
      </div>
    </div>
  );
}
