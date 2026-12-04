import type { OrderStatus } from '../types/db';
import { BASE_URL } from './env';

const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** ₹1,249 for whole rupees, ₹1,193.85 otherwise. */
export const inr = (n: number | string | null | undefined) => {
  const v = Math.round(Number(n ?? 0) * 100) / 100;
  return Number.isInteger(v) ? inr0.format(v) : inr2.format(v);
};

const IST = 'Asia/Kolkata';
export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : '—';
export const fmtTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true }) : '—';
export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', year: 'numeric' }) : '—';
/** YYYY-MM-DD of a timestamp in IST. */
export const istDay = (iso: string | Date) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: IST });

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return fmtDate(iso);
}

/** "23:30" or "23:30:00" -> "11:30 PM" */
export function fmtClock(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** "11:00 am – 11:30 pm" or "Open 24 hours" */
export function hoursLabel(s: { open_time: string; close_time: string }): string {
  if (s.open_time.slice(0, 5) === s.close_time.slice(0, 5)) return 'Open 24 hours';
  return `${fmtClock(s.open_time)} – ${fmtClock(s.close_time)}`;
}

/** Resolve seed image paths ("images/x.webp") against the deployed base; pass through absolute URLs. */
export function imgUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  if (/^(https?:|data:|blob:)/.test(u)) return u;
  return `${BASE_URL}${u.replace(/^\//, '')}`;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  payment_pending: 'Awaiting payment',
  placed: 'Order placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  assigned: 'Rider assigned',
  picked_up: 'Picked up',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  payment_pending: 'bg-gray-100 text-gray-700',
  placed: 'bg-amber-100 text-amber-800',
  accepted: 'bg-sky-100 text-sky-800',
  preparing: 'bg-indigo-100 text-indigo-800',
  ready: 'bg-teal-100 text-teal-800',
  assigned: 'bg-cyan-100 text-cyan-800',
  picked_up: 'bg-violet-100 text-violet-800',
  out_for_delivery: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-700',
};

/** Status label that knows staff takeaway orders are collected at the counter, not delivered. */
export function statusLabelFor(status: OrderStatus, takeaway?: boolean): string {
  if (takeaway && status === 'delivered') return 'Collected';
  if (takeaway && status === 'ready') return 'Ready at counter';
  return STATUS_LABEL[status];
}

export const ACTIVE_STATUSES: OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready', 'assigned', 'picked_up', 'out_for_delivery'];
export const isFinal = (s: OrderStatus) => s === 'delivered' || s === 'cancelled' || s === 'rejected';

export function telHref(phone: string | null | undefined) {
  if (!phone) return undefined;
  const d = phone.replace(/[^\d+]/g, '');
  return `tel:${d.startsWith('+') ? d : d.length === 10 ? '+91' + d : '+' + d}`;
}

export function errMsg(e: unknown): string {
  if (!e) return 'Something went wrong';
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  const m = (e as { message?: string }).message;
  return m || 'Something went wrong';
}
