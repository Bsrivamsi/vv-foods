import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../lib/format';
import { fieldErrors, profileSchema, toE164 } from '../../lib/validation';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { Button, Card, Input } from '../../components/ui';

export default function ProfilePage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Profile · VV Foods'; }, []);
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
      <ChangePasswordCard className="mt-6 space-y-4 p-5" />
      <div className="mt-6 flex flex-col gap-2 text-sm">
        <Link to="/orders" className="font-semibold text-brand-700">My orders →</Link>
        <Link to="/addresses" className="font-semibold text-brand-700">Saved addresses →</Link>
        <button className="mt-4 self-start font-semibold text-red-600" onClick={async () => { await signOut(); nav('/'); }}>Sign out</button>
      </div>
    </div>
  );
}
