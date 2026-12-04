import clsx from 'clsx';
import { Loader2, X } from 'lucide-react';
import { forwardRef, useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import type { OrderStatus } from '../types/db';
import { STATUS_COLOR, statusLabelFor } from '../lib/format';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline';
const variants: Record<Variant, string> = {
  primary: 'bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-500 focus-visible:ring-brand-400 shadow-sm shadow-brand-500/20',
  secondary: 'bg-ink text-white hover:bg-ink-soft focus-visible:ring-ink shadow-sm',
  ghost: 'bg-transparent text-ink-soft hover:bg-stone-100',
  outline: 'border border-stone-300 bg-white text-ink hover:border-stone-400 hover:bg-stone-50',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
  success: 'bg-green-600 text-white hover:bg-green-700 focus-visible:ring-green-500',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  block?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, block, className, children, disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' && 'px-3 py-1.5 text-sm', size === 'md' && 'px-4 py-2.5 text-sm', size === 'lg' && 'px-5 py-3.5 text-base',
        block && 'w-full', variants[variant], className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function Field({ label, error, hint, children, htmlFor }: { label: string; error?: string | null; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink-soft">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
      {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}

const inputCls = 'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm text-ink placeholder:text-stone-400 transition focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:bg-stone-50';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string | null; hint?: string }>(
  function Input({ label, error, hint, className, id, ...rest }, ref) {
    const auto = useId();
    const iid = id ?? auto;
    const el = <input ref={ref} id={iid} aria-invalid={!!error} className={clsx(inputCls, error && 'border-red-400', className)} {...rest} />;
    return label ? <Field label={label} error={error} hint={hint} htmlFor={iid}>{el}</Field> : el;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string | null }>(
  function Textarea({ label, error, className, id, ...rest }, ref) {
    const auto = useId();
    const iid = id ?? auto;
    const el = <textarea ref={ref} id={iid} className={clsx(inputCls, 'min-h-[80px]', className)} {...rest} />;
    return label ? <Field label={label} error={error} htmlFor={iid}>{el}</Field> : el;
  },
);

export function Select({ label, error, className, id, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string | null }) {
  const auto = useId();
  const iid = id ?? auto;
  const el = <select id={iid} className={clsx(inputCls, className)} {...rest}>{children}</select>;
  return label ? <Field label={label} error={error} htmlFor={iid}>{el}</Field> : el;
}

export function Toggle({ checked, onChange, label, disabled, size = 'md' }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx('relative inline-flex shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50',
        size === 'md' ? 'h-6 w-11' : 'h-5 w-9', checked ? 'bg-green-600' : 'bg-stone-300')}
    >
      <span className={clsx('inline-block transform rounded-full bg-white shadow transition', size === 'md' ? 'h-5 w-5' : 'h-4 w-4',
        checked ? (size === 'md' ? 'translate-x-5' : 'translate-x-4') : 'translate-x-0.5')} />
    </button>
  );
}

export function VegDot({ veg, className }: { veg: boolean; className?: string }) {
  return (
    <span
      role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} title={veg ? 'Veg' : 'Non-veg'}
      className={clsx('inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-2 bg-white', veg ? 'border-green-600' : 'border-red-600', className)}
    >
      {veg ? <span className="h-2 w-2 rounded-full bg-green-600" /> : <span className="h-0 w-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-red-600" />}
    </span>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', className)}>{children}</span>;
}

export function StatusBadge({ status, takeaway }: { status: OrderStatus; takeaway?: boolean }) {
  return <Badge className={STATUS_COLOR[status]}>{statusLabelFor(status, takeaway)}</Badge>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('rounded-2xl border border-stone-200/70 bg-white shadow-card', className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('h-6 w-6 animate-spin text-brand-500', className)} aria-label="Loading" />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-gray-500" role="status">
      <Spinner className="h-8 w-8" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon && <div className="mb-2 text-brand-300">{icon}</div>}
      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      {body && <p className="max-w-sm text-sm text-gray-500">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto my-8 max-w-md rounded-2xl border border-red-200 bg-red-50 p-5 text-center" role="alert">
      <p className="text-sm font-medium text-red-800">{message}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={clsx('flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function QtyStepper({ qty, onInc, onDec, disabled, size = 'md' }: { qty: number; onInc: () => void; onDec: () => void; disabled?: boolean; size?: 'sm' | 'md' }) {
  return (
    <div className={clsx('inline-flex items-center overflow-hidden rounded-xl bg-brand-500 font-bold text-white shadow-md shadow-brand-500/25', size === 'sm' ? 'h-8' : 'h-9')}>
      <button type="button" onClick={onDec} disabled={disabled} className="h-full px-3 text-lg leading-none hover:bg-brand-600" aria-label="Decrease quantity">−</button>
      <span className="min-w-[1.5rem] text-center text-sm" aria-live="polite">{qty}</span>
      <button type="button" onClick={onInc} disabled={disabled} className="h-full px-3 text-lg leading-none hover:bg-brand-600" aria-label="Increase quantity">+</button>
    </div>
  );
}

export function SpiceLevel({ level }: { level: number }) {
  if (!level) return null;
  return <span className="text-xs" title={`Spice level ${level}/3`} aria-label={`Spice level ${level} of 3`}>{'🌶️'.repeat(level)}</span>;
}
