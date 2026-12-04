import clsx from 'clsx';
import { Bike, ChefHat, CheckCircle2, Clock, Hourglass, PackageCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Order, RestaurantSettings } from '../types/db';
import { clock, timerView, useNow } from '../lib/timing';

function Box({ icon, tone, title, big, sub, progress, className }: { icon: ReactNode; tone: string; title: string; big?: string; sub?: ReactNode; progress?: number; className?: string }) {
  return (
    <div className={clsx('rounded-2xl p-4', tone, className)} aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/70">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          {big && <p className="font-mono text-3xl font-extrabold tabular-nums tracking-tight">{big}</p>}
          {sub && <p className="text-xs opacity-80">{sub}</p>}
        </div>
      </div>
      {progress != null && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/60" aria-hidden>
          <div className="h-full rounded-full bg-current transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, Math.max(2, progress * 100))}%` }} />
        </div>
      )}
    </div>
  );
}

/**
 * Live order timer, ticking every second from the server's status timestamps:
 * "Food ready in mm:ss" while the kitchen works, "Arriving in mm:ss" on the way, and the times taken once delivered.
 */
export function OrderTimers({ order, settings, className }: { order: Order; settings: RestaurantSettings | null; className?: string }) {
  const live = !['delivered', 'cancelled', 'rejected', 'payment_pending'].includes(order.status);
  const now = useNow(live);
  const v = timerView(order, settings, now);
  if (!v) return null;
  const takeaway = order.order_type === 'takeaway';

  switch (v.kind) {
    case 'waiting':
      return <Box className={className} icon={<Hourglass className="h-5 w-5 text-amber-700" />} tone="bg-amber-50 text-amber-900" title="Waiting for the restaurant to accept"
        sub={<>Placed {clock(v.elapsed)} ago</>} />;
    case 'preparing':
      return v.late
        ? <Box className={className} icon={<ChefHat className="h-5 w-5 text-orange-700" />} tone="bg-orange-50 text-orange-900" title="Running a few minutes late"
            sub={<>Your food is almost ready · cooking for {clock(v.elapsed)}</>} progress={1} />
        : <Box className={className} icon={<ChefHat className="h-5 w-5 text-indigo-700" />} tone="bg-indigo-50 text-indigo-900" title="Food ready in" big={clock(v.remaining)}
            sub={<>Cooking for {clock(v.elapsed)} · about {Math.round(v.total / 60)} min in the kitchen</>} progress={v.elapsed / v.total} />;
    case 'ready':
      return <Box className={className} icon={<PackageCheck className="h-5 w-5 text-teal-700" />} tone="bg-teal-50 text-teal-900"
        title={takeaway ? 'Ready — collect it at the counter' : 'Food is ready and packed'}
        sub={<>{v.prepTaken != null && <>Prepared in {v.prepTaken} min · </>}{takeaway ? 'Show your order number at the counter' : 'Waiting for your rider to pick it up'}</>} />;
    case 'on_the_way':
      return v.late
        ? <Box className={className} icon={<Bike className="h-5 w-5 text-orange-700" />} tone="bg-orange-50 text-orange-900" title="Running a few minutes late"
            sub={<>Your rider is nearly there · on the way for {clock(v.elapsed)}</>} progress={1} />
        : <Box className={className} icon={<Bike className="h-5 w-5 text-purple-700" />} tone="bg-purple-50 text-purple-900" title="Arriving in" big={clock(v.remaining)}
            sub={<>On the way for {clock(v.elapsed)} · about {Math.round(v.total / 60)} min ride</>} progress={v.elapsed / v.total} />;
    case 'done':
      return (
        <div className={clsx('rounded-2xl bg-green-50 p-4 text-green-900', className)}>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/70"><CheckCircle2 className="h-5 w-5 text-green-700" /></span>
            <div>
              <p className="text-sm font-semibold">{takeaway ? 'Collected' : 'Delivered'}{v.total != null && <> in <b>{v.total} min</b></>}</p>
              <p className="text-xs opacity-80">from order placed to {takeaway ? 'collection' : 'your door'}</p>
            </div>
          </div>
          {(v.prepTaken != null || v.rideTaken != null) && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
              {v.prepTaken != null && <div className="rounded-xl bg-white/70 p-2"><ChefHat className="mx-auto h-4 w-4" /><p className="mt-0.5 text-base font-extrabold">{v.prepTaken} min</p>prep time</div>}
              {v.rideTaken != null && <div className="rounded-xl bg-white/70 p-2"><Clock className="mx-auto h-4 w-4" /><p className="mt-0.5 text-base font-extrabold">{v.rideTaken} min</p>delivery time</div>}
            </div>
          )}
        </div>
      );
  }
}
