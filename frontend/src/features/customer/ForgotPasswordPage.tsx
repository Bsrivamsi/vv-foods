import { ArrowLeft, KeyRound, MailCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { errMsg } from '../../lib/format';
import { passwordSchema } from '../../lib/validation';
import { Button, Card, Input } from '../../components/ui';
import { PasswordInput } from '../../components/PasswordInput';

/** Forgot password for everyone who signs in here: customers, restaurant staff and delivery partners. */
export default function ForgotPasswordPage() {
  const nav = useNavigate();
  const loc = useLocation();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState((loc.state as { identifier?: string } | null)?.identifier ?? '');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState({ next: '', confirm: '' });
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => { document.title = 'Reset password · VV Foods'; }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const request = async () => {
    setErr(null);
    if (identifier.trim().length < 3) { setErr('Enter the email or mobile number you sign in with'); return; }
    setBusy(true);
    try {
      const msg = await api.requestPasswordReset(identifier.trim());
      setInfo(msg); setStep('reset'); setCooldown(60);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  const reset = async () => {
    setErr(null);
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6-digit code from the email'); return; }
    const p = passwordSchema.safeParse(pw.next);
    if (!p.success) { setErr(p.error.issues[0].message); return; }
    if (pw.next !== pw.confirm) { setErr('The passwords do not match'); return; }
    setBusy(true);
    try {
      const msg = await api.resetPassword(identifier.trim(), code.trim(), pw.next);
      toast.success(msg, { duration: 5000 });
      nav('/login', { replace: true });
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 lg:py-16">
      <Link to="/login" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
      <h1 className="text-3xl font-extrabold text-ink">Forgot your password?</h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        {step === 'request'
          ? 'Enter the email or mobile number you sign in with. We’ll email you a 6-digit code to set a new password. Works for customers, restaurant staff and delivery partners.'
          : 'Enter the code from the email and choose a new password.'}
      </p>

      {step === 'request' ? (
        <form onSubmit={(e) => { e.preventDefault(); void request(); }} className="mt-6 space-y-4" noValidate>
          <Input label="Email or mobile number" autoComplete="username" value={identifier} onChange={(e) => { setIdentifier(e.target.value); setErr(null); }}
            placeholder="you@example.com or 98765 43210" autoFocus />
          {err && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700" role="alert">{err}</p>}
          <Button type="submit" block size="lg" loading={busy}><KeyRound className="h-4 w-4" /> Send reset code</Button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void reset(); }} className="mt-6 space-y-4" noValidate>
          {info && <Card className="flex gap-3 border-green-200 bg-green-50 p-3 text-sm text-green-900"><MailCheck className="mt-0.5 h-5 w-5 shrink-0" /> <span>{info} Check your spam folder too.</span></Card>}
          <Input label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setErr(null); }} placeholder="123456" className="font-mono tracking-[0.4em]" autoFocus />
          <PasswordInput label="New password" autoComplete="new-password" value={pw.next} onChange={(v) => { setPw({ ...pw, next: v }); setErr(null); }} hint="At least 8 characters, with a letter and a number." />
          <PasswordInput label="Confirm new password" autoComplete="new-password" value={pw.confirm} onChange={(v) => { setPw({ ...pw, confirm: v }); setErr(null); }} />
          {err && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700" role="alert">{err}</p>}
          <Button type="submit" block size="lg" loading={busy}>Set new password</Button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="font-semibold text-ink-muted hover:text-ink" onClick={() => { setStep('request'); setCode(''); setErr(null); }}>Use a different email / number</button>
            <button type="button" disabled={cooldown > 0 || busy} onClick={() => void request()} className="font-bold text-brand-600 hover:underline disabled:text-stone-400 disabled:no-underline">
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}
      <p className="mt-6 text-center text-xs text-ink-muted">No access to your email? Delivery partners and customers can ask VV Foods to set a temporary password.</p>
    </div>
  );
}
