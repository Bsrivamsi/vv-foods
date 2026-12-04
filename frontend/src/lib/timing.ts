import { useEffect, useState } from 'react';
import type { Order, RestaurantSettings } from '../types/db';

/** Current time, re-rendering every `ms` while `active`. */
export function useNow(active = true, ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}

const t = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : null);

/** 75 → "01:15", 3725 → "1:02:05" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Whole minutes between two timestamps (at least 1), or null if either is missing. */
export function minutesBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const a = t(from), b = t(to);
  if (a == null || b == null || b < a) return null;
  return Math.max(1, Math.round((b - a) / 60000));
}

export const prepMinutesFor = (o: Order, s: RestaurantSettings | null) => o.prep_eta_minutes ?? s?.prep_time_minutes ?? 20;

/** Ride estimate in minutes: fixed on the order, else 5 min + distance at the average speed (min 10). */
export function rideMinutesFor(o: Order, s: RestaurantSettings | null): number {
  if (o.delivery_eta_minutes) return o.delivery_eta_minutes;
  const speed = s?.avg_speed_kmph || 20;
  return o.distance_km != null ? Math.max(10, Math.round(5 + (o.distance_km / speed) * 60)) : 25;
}

/** placed → delivered/collected, in minutes. */
export const deliveredInMinutes = (o: Order) => (o.status === 'delivered' ? minutesBetween(o.placed_at ?? o.created_at, o.delivered_at) : null);
/** accepted → ready (kitchen time actually taken). */
export const prepTakenMinutes = (o: Order) => minutesBetween(o.accepted_at ?? o.preparing_at, o.ready_at);
/** picked up → delivered (ride time actually taken). */
export const rideTakenMinutes = (o: Order) => minutesBetween(o.picked_up_at ?? o.out_for_delivery_at, o.delivered_at);

export type TimerView =
  | { kind: 'waiting'; elapsed: number }
  | { kind: 'preparing'; remaining: number; late: boolean; total: number; elapsed: number }
  | { kind: 'ready'; prepTaken: number | null }
  | { kind: 'on_the_way'; remaining: number; late: boolean; elapsed: number; total: number }
  | { kind: 'done'; total: number | null; prepTaken: number | null; rideTaken: number | null }
  | null;

/** What the live timer should show for an order right now (all times in seconds, from server timestamps). */
export function timerView(o: Order, s: RestaurantSettings | null, now: number): TimerView {
  switch (o.status) {
    case 'placed': {
      const start = t(o.placed_at ?? o.created_at)!;
      return { kind: 'waiting', elapsed: (now - start) / 1000 };
    }
    case 'accepted':
    case 'preparing': {
      const start = t(o.accepted_at ?? o.preparing_at ?? o.placed_at ?? o.created_at)!;
      const total = prepMinutesFor(o, s) * 60;
      const elapsed = (now - start) / 1000;
      return { kind: 'preparing', remaining: total - elapsed, late: elapsed > total, total, elapsed };
    }
    case 'ready':
    case 'assigned':
      return { kind: 'ready', prepTaken: prepTakenMinutes(o) };
    case 'picked_up':
    case 'out_for_delivery': {
      const start = t(o.picked_up_at ?? o.out_for_delivery_at)!;
      const total = rideMinutesFor(o, s) * 60;
      const elapsed = (now - start) / 1000;
      return { kind: 'on_the_way', remaining: total - elapsed, late: elapsed > total, elapsed, total };
    }
    case 'delivered':
      return { kind: 'done', total: deliveredInMinutes(o), prepTaken: prepTakenMinutes(o), rideTaken: o.order_type === 'takeaway' ? null : rideTakenMinutes(o) };
    default:
      return null;
  }
}
