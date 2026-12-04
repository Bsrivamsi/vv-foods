import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Input } from './ui';

/** Password field with a show/hide toggle. */
export function PasswordInput(props: { label: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; hint?: string }) {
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
