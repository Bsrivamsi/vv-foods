import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../lib/format';
import { fieldErrors, passwordSchema, profileSchema, toE164 } from '../../lib/validation';
import { Button, Card, Input } from '../../components/ui';

export default function ProfilePage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  useEffect(() => { document.title = 'Profile · VV Foods'; }, []);

  const changePassword = async () => {
    setPwErr(null);
    if (!pw.current) { setPwErr('Enter your current password'); return; }
    const p = passwordSchema.safeParse(pw.next);
    if (!p.success) { setPwErr(p.error.issues[0].message); return; }
    setPwBusy(true);
    try { await api.changePassword(pw.current, pw.next); setPw({ current: '', next: '' }); toast.success('Password changed'); }
    catch (e) { setPwErr(errMsg(e)); } finally { setPwBusy(false); }
  };
  useEffect(() => { setName(profile?.full_name ?? ''); setPhone(profile?.phone?.replace(/^\+?91/, '') ?? ''); }, [profile]);

  const save = async () => {
    const p = profileSchema.safeParse({ full_name: name, phone });
    if (!p.success) { setErrors(fieldErrors(p.error)); return; }
    setErrors({}); setBusy(true);
    try { await api.updateMyProfile({ full_name: p.data.full_name, phone: toE164(p.data.phone) }); await refreshProfile(); toast.success('Profile updated'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold text-ink">Profile</h1>
      <Card className="mt-6 space-y-4 p-5">
        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errors.full_name} autoComplete="name" />
        <Input label="Mobile number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} autoComplete="tel" />
        <Input label="Email" value={user?.email ?? profile?.email ?? ''} disabled hint="You sign in with this email or your mobile number" />
        <Button onClick={save} loading={busy}>Save changes</Button>
      </Card>
      <Card className="mt-6 space-y-4 p-5">
        <h2 className="text-lg font-bold text-ink">Change password</h2>
        <Input label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <Input label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="At least 8 characters, with a letter and a number." />
        {pwErr && <p className="text-sm text-red-600" role="alert">{pwErr}</p>}
        <Button variant="outline" onClick={changePassword} loading={pwBusy}>Update password</Button>
      </Card>
      <div className="mt-6 flex flex-col gap-2 text-sm">
        <Link to="/orders" className="font-semibold text-brand-700">My orders →</Link>
        <Link to="/addresses" className="font-semibold text-brand-700">Saved addresses →</Link>
        <button className="mt-4 self-start font-semibold text-red-600" onClick={async () => { await signOut(); nav('/'); }}>Sign out</button>
      </div>
    </div>
  );
}
