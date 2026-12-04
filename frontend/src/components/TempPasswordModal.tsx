import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api';
import { errMsg } from '../lib/format';
import { passwordSchema } from '../lib/validation';
import { Button, Input, Modal } from './ui';

function suggest(): string {
  const words = ['Biryani', 'Masala', 'Tandoor', 'Kebab', 'Lassi', 'Naan', 'Tikka', 'Dosa'];
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return `${words[a[0] % words.length]}${1000 + (a[1] % 9000)}`;
}

/** Admin fallback for "forgot password": set a temporary password the user must change after signing in. */
export function TempPasswordModal({ user, onClose }: { user: { id: string; full_name: string; email: string | null; phone: string | null }; onClose: () => void }) {
  const [pw, setPw] = useState(suggest);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const p = passwordSchema.safeParse(pw);
    if (!p.success) { setErr(p.error.issues[0].message); return; }
    setBusy(true); setErr(null);
    try {
      await api.adminSetTempPassword(user.id, pw);
      toast.success(`Temporary password set for ${user.full_name}. They will be asked to change it after signing in.`, { duration: 6000 });
      onClose();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Reset password · ${user.full_name}`} footer={<Button block loading={busy} onClick={save}>Set temporary password</Button>}>
      <div className="space-y-3 text-sm">
        <p className="text-gray-600">Use this if {user.full_name.split(' ')[0]} can’t receive the reset code by email. They will be signed out everywhere, then sign in with
          <b> {user.email ?? user.phone}</b> and this password, and must choose a new one straight away.</p>
        <Input label="Temporary password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} error={err} hint="Share it privately (in person or by phone)." />
        <button type="button" className="text-xs font-semibold text-brand-700" onClick={() => setPw(suggest())}>Suggest another</button>
      </div>
    </Modal>
  );
}
