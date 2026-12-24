import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, ShieldCheck, UserRound, Image as ImageIcon, AlertCircle, Loader2 } from 'lucide-react';
import { CheckCircle } from 'lucide-react';
import { useAuthStore, DIVISION_LABELS, ROLE_LABELS } from '@/store/useAuthStore';
import { Panel, fieldClass, Field, Badge } from '@/components/portal/ui';
import { embeddedTitleOf, normaliseSalutation, SALUTATION_OPTIONS } from '@/lib/names';
import { motion, AnimatePresence } from 'framer-motion';

async function fileToAvatarDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  });

  // Resize/compress so it stores safely in the profile record.
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onerror = () => reject(new Error('Could not load the image.'));
    image.onload = () => resolve(image);
    image.src = dataUrl;
  });

  const maxSize = 256;
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function PortalProfile() {
  const { user, updateProfile, logout } = useAuthStore();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? '');
  const [salutation, setSalutation] = useState(user?.salutation ?? embeddedTitleOf(user?.name ?? ''));
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [animate, setAnimate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sigRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      let avatarUrl = user.avatarUrl;
      if (avatarFile) {
        avatarUrl = await fileToAvatarDataUrl(avatarFile);
      }
      let signatureUrl = user.signatureUrl;
      if (signatureFile) {
        signatureUrl = await fileToAvatarDataUrl(signatureFile);
      }
      await updateProfile({ name: name.trim() || user.name, salutation: normaliseSalutation(salutation) || undefined, phone, avatarUrl, signatureUrl });
      setSignatureFile(null);
      setAvatarFile(null);
      setSaved(true);
      setAnimate(true);
      window.setTimeout(() => {
        setSaved(false);
        setAnimate(false);
      }, 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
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
            {avatarPreview || user.avatarUrl ? (
              <img
                src={avatarPreview || user.avatarUrl}
                alt={user.name}
                className="h-20 w-20 rounded-2xl border border-brand-gold/20 object-cover"
              />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-ink text-2xl font-extrabold text-brand-gold">
                {initials}
              </span>
            )}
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
            className="btn-outline mt-6 w-full !py-2.5 text-[13px] !text-brand-red hover:border-brand-red/40"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </Panel>

        <Panel title="Account details" description="Update your name and contact number">
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name" required>
              <input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
            </Field>
            {user.role !== 'STUDENT' && user.role !== 'APPLICANT' && (
              <Field label="Title" hint="Used with your surname when the portal addresses you, e.g. Mr. Adeyemi.">
                <select value={salutation} onChange={(e) => setSalutation(e.target.value)} className={fieldClass}>
                  <option value="">No title</option>
                  {SALUTATION_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                  {salutation && !(SALUTATION_OPTIONS as readonly string[]).includes(salutation) && (
                    <option value={salutation}>{salutation}</option>
                  )}
                </select>
              </Field>
            )}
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
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setAvatarFile(file);
                    setError(null);
                    if (file) {
                      if (file.size > 5 * 1024 * 1024) {
                        setError('Please choose an image smaller than 5 MB.');
                        setAvatarFile(null);
                        setAvatarPreview(null);
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => setAvatarPreview(String(reader.result ?? ''));
                      reader.readAsDataURL(file);
                    } else {
                      setAvatarPreview(null);
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="btn-secondary text-sm py-1.5 px-4 rounded-xl hover:bg-brand-cream/50 transition-colors"
                >
                  <ImageIcon className="h-4 w-4 mr-2" /> {avatarFile ? 'Change picture' : 'Upload picture'}
                </button>
                {(avatarPreview || user.avatarUrl) && (
                  <img
                    src={avatarPreview || user.avatarUrl || ''}
                    alt="Profile preview"
                    className="h-16 w-16 rounded-xl object-cover border border-black/5"
                  />
                )}
                <p className="text-[11px] text-slate-400">JPG, PNG or WEBP, up to 5 MB.</p>
              </div>
            </Field>

            {(user.role === 'TEACHER' || user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_PRIMARY' || user.role === 'ADMIN_SECONDARY') && (
              <Field label="Signature (for report cards)" hint="Upload your signature image. It can be used on printed report cards.">
                <div className="space-y-3">
                  <input
                    ref={sigRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setSignatureFile(file);
                      setError(null);
                      if (file) {
                        if (file.size > 5 * 1024 * 1024) {
                          setError('Please choose a signature image smaller than 5 MB.');
                          setSignatureFile(null);
                          setSignaturePreview(null);
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => setSignaturePreview(String(reader.result ?? ''));
                        reader.readAsDataURL(file);
                      } else {
                        setSignaturePreview(null);
                      }
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => sigRef.current?.click()}
                    className="btn-secondary text-sm py-1.5 px-4 rounded-xl hover:bg-brand-cream/50 transition-colors"
                  >
                    <ImageIcon className="h-4 w-4 mr-2" /> {signatureFile || user.signatureUrl ? 'Change signature' : 'Upload signature'}
                  </button>
                  {(signaturePreview || user.signatureUrl) && (
                    <div className="signature-paper rounded-xl border border-black/5 p-2">
                      <img
                        src={signaturePreview || user.signatureUrl || ''}
                        alt="Signature preview"
                        className="h-14 max-w-[220px] object-contain"
                      />
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">Use a clear signature image (PNG preferred). This is stored on your profile.</p>
                </div>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <input value={ROLE_LABELS[user.role]} readOnly className={`${fieldClass} bg-slate-50 text-slate-400`} />
              </Field>
              <Field label="Division access">
                <input value={DIVISION_LABELS[user.division]} readOnly className={`${fieldClass} bg-slate-50 text-slate-400`} />
              </Field>
            </div>

            {error && (
              <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700" role="alert">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
              </p>
            )}
            {saved && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                Profile updated successfully.
              </p>
            )}

            <div className="flex justify-end border-t border-black/5 pt-4">
              <button type="submit" disabled={saving} className="btn-primary !py-2.5 text-[13px] disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving...' : 'Save changes'}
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
