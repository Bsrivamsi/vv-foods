import clsx from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { homeForRole, useAuth } from '../../context/AuthContext';
import { errMsg, imgUrl } from '../../lib/format';
import { fieldErrors, loginSchema, registerSchema } from '../../lib/validation';
import { Button, Input } from '../../components/ui';

type Mode = 'login' | 'register';

function PasswordInput(props: { label: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input label={props.label} type={show ? 'text' : 'password'} autoComplete={props.autoComplete} value={props.value}
        onChange={(e) => props.onChange(e.target.value)} error={props.error} hint={props.hint} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-[34px] rounded-md p-1 text-stone-400 hover:text-ink">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function LoginPage({ initialMode = 'login' }: { initialMode?: Mode }) {
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [mode, setMode] = useState<Mode>(initialMode);
  const [f, setF] = useState({ full_name: '', email: '', phone: '', identifier: '', password: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { setMode(initialMode); }, [initialMode]);
  useEffect(() => { document.title = `${mode === 'login' ? 'Sign in' : 'Create account'} · VV Foods`; }, [mode]);
  useEffect(() => {
    if (user && profile) nav(from && profile.role === 'customer' ? from : homeForRole(profile.role), { replace: true });
  }, [user, profile, from, nav]);

  const set = (k: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })); };
  const switchMode = (m: Mode) => { setMode(m); setErr(null); setErrs({}); nav(m === 'login' ? '/login' : '/register', { replace: true, state: loc.state }); };

  const submit = async () => {
    setErr(null);
    if (mode === 'register') {
      const p = registerSchema.safeParse(f);
      if (!p.success) { setErrs(fieldErrors(p.error)); return; }
      setBusy(true);
      try {
        await api.register(p.data);
        toast.success(`Welcome to VV Foods, ${p.data.full_name.split(' ')[0]}!`);
      } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
    } else {
      const p = loginSchema.safeParse(f);
      if (!p.success) { setErrs(fieldErrors(p.error)); return; }
      setBusy(true);
      try { await api.signIn(p.data.identifier, p.data.password); toast.success('Signed in'); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
      <div className="relative hidden overflow-hidden rounded-4xl bg-ink lg:block">
        <img src={imgUrl('images/menu/hyderabadi-chicken-dum-biryani.webp')!} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="text-3xl font-extrabold leading-tight">Your biryani is<br />one tap away.</p>
          <ul className="mt-4 space-y-1.5 text-sm text-stone-200">
            <li>✓ Live order tracking with your rider on the map</li>
            <li>✓ Saved addresses &amp; one-tap reorder</li>
            <li>✓ Members-only offers like WELCOME50</li>
          </ul>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md lg:py-6">
        <h1 className="text-3xl font-extrabold text-ink">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {mode === 'login' ? 'Sign in with your email or mobile number.' : 'It takes 30 seconds. Order faster and track deliveries live.'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 text-sm font-bold" role="tablist">
          {(['login', 'register'] as Mode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
              className={clsx('rounded-xl py-2.5 transition', mode === m ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink')}>
              {m === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="mt-6 space-y-4" noValidate>
          {mode === 'register' ? (
            <>
              <Input label="Full name" autoComplete="name" value={f.full_name} onChange={(e) => set('full_name')(e.target.value)} error={errs.full_name} placeholder="Ananya Reddy" />
              <Input label="Email" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email')(e.target.value)} error={errs.email} placeholder="you@example.com" />
              <Input label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => set('phone')(e.target.value)} error={errs.phone} placeholder="98765 43210" hint="Your rider will call this number." />
              <PasswordInput label="Password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errs.password} hint="At least 8 characters, with a letter and a number." />
            </>
          ) : (
            <>
              <Input label="Email or mobile number" autoComplete="username" value={f.identifier} onChange={(e) => set('identifier')(e.target.value)} error={errs.identifier} placeholder="you@example.com or 98765 43210" />
              <PasswordInput label="Password" autoComplete="current-password" value={f.password} onChange={set('password')} error={errs.password} />
            </>
          )}
          {err && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700" role="alert">{err}</p>}
          <Button type="submit" block size="lg" loading={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-muted">
          {mode === 'login'
            ? <>New to VV Foods? <button className="font-bold text-brand-600 hover:underline" onClick={() => switchMode('register')}>Create an account</button></>
            : <>Already have an account? <button className="font-bold text-brand-600 hover:underline" onClick={() => switchMode('login')}>Sign in</button></>}
        </p>
        <p className="mt-6 text-center text-xs text-ink-muted">
          By continuing you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.
          Staff and delivery partners sign in here too.
        </p>
      </div>
    </div>
  );
}
