import type { RazorpayStart } from '../types/db';
import { RAZORPAY_KEY_ID } from './env';

declare global {
  interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: any) => void) => void } }
}

let loading: Promise<void> | null = null;
export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading = loading ?? new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('Could not load Razorpay. Check your connection.')); };
    document.body.appendChild(s);
  });
  return loading;
}

export interface RazorpaySuccess { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }

/** Opens Razorpay Checkout. Resolves with the signed response, rejects if the customer closes it or payment fails. */
export async function openRazorpay(start: RazorpayStart): Promise<RazorpaySuccess> {
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: start.key_id || RAZORPAY_KEY_ID,
      amount: start.amount,
      currency: start.currency,
      order_id: start.razorpay_order_id,
      name: 'VV Foods',
      description: `Order #${start.order_no}`,
      image: new URL('icons/icon-192.png', document.baseURI).href,
      prefill: { name: start.name, contact: start.phone, email: start.email ?? undefined },
      theme: { color: '#f15a29' },
      handler: (r: RazorpaySuccess) => resolve(r),
      modal: { ondismiss: () => reject(new Error('Payment cancelled')), confirm_close: true },
    });
    rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description ?? 'Payment failed')));
    rzp.open();
  });
}
