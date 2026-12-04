import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api';
import { errMsg } from '../lib/format';
import { passwordSchema } from '../lib/validation';
import { Button, Card } from './ui';
import { PasswordInput } from './PasswordInput';

/** Change password form, used by customers (Profile), admins and riders (Account). */
export function ChangePasswordCard({ className, title = 'Change password', currentLabel = 'Current password', onDone, bare }:
  { className?: string; title?: string; currentLabel?: string; onDone?: () => void; bare?: boolean }) {
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null);
    if (!pw.current) { setErr(`Enter your ${currentLabel.toLowerCase()}`); return; }
    const p = passwordSchema.safeParse(pw.next);
    if (!p.success) { setErr(p.error.issues[0].message); return; }
    if (pw.next !== pw.confirm) { setErr('The new passwords do not match'); return; }
    setBusy(true);
    try {
      await api.changePassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Password changed. Other devices have been signed out.');
      onDone?.();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  const body = (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
      {!bare && <h2 className="text-lg font-bold text-ink">{title}</h2>}
      <PasswordInput label={currentLabel} autoComplete="current-password" value={pw.current} onChange={(v) => setPw({ ...pw, current: v })} />
      <PasswordInput label="New password" autoComplete="new-password" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} hint="At least 8 characters, with a letter and a number." />
      <PasswordInput label="Confirm new password" autoComplete="new-password" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} />
      {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
      <Button type="submit" variant={bare ? 'primary' : 'outline'} block={bare} loading={busy}>Update password</Button>
    </form>
  );
  return bare ? body : <Card className={className ?? 'space-y-4 p-5'}>{body}</Card>;
}
