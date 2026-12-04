import clsx from 'clsx';
import { Check } from 'lucide-react';
import type { Order, OrderStatus } from '../types/db';
import { fmtTime } from '../lib/format';

const STEPS: { key: OrderStatus; label: string; at: keyof Order }[] = [
  { key: 'placed', label: 'Order placed', at: 'placed_at' },
  { key: 'accepted', label: 'Accepted by restaurant', at: 'accepted_at' },
  { key: 'preparing', label: 'Preparing your food', at: 'preparing_at' },
  { key: 'ready', label: 'Ready & packed', at: 'ready_at' },
  { key: 'picked_up', label: 'Picked up by rider', at: 'picked_up_at' },
  { key: 'out_for_delivery', label: 'Out for delivery', at: 'out_for_delivery_at' },
  { key: 'delivered', label: 'Delivered', at: 'delivered_at' },
];
const ORDER: OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready', 'assigned', 'picked_up', 'out_for_delivery', 'delivered'];

export function StatusTimeline({ order }: { order: Order }) {
  if (order.status === 'cancelled' || order.status === 'rejected') {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p className="font-semibold">Order {order.status === 'rejected' ? 'rejected by restaurant' : 'cancelled'}</p>
        {order.cancel_reason && <p className="mt-1">Reason: {order.cancel_reason}</p>}
        {order.payment_status === 'refund_pending' && <p className="mt-1">Your refund has been initiated and will reach the original payment method in 5–7 working days.</p>}
      </div>
    );
  }
  const cur = ORDER.indexOf(order.status === 'assigned' ? 'ready' : order.status);
  return (
    <ol className="relative space-y-0" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const idx = ORDER.indexOf(s.key);
        const done = idx <= cur;
        const active = idx === cur && order.status !== 'delivered';
        const at = order[s.at] as string | null;
        return (
          <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
            {i < STEPS.length - 1 && <span className={clsx('absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5', done && ORDER.indexOf(STEPS[i + 1].key) <= cur ? 'bg-green-500' : 'bg-gray-200')} aria-hidden />}
            <span className={clsx('relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2',
              done ? 'border-green-500 bg-green-500 text-white' : 'border-gray-300 bg-white', active && 'animate-pulse ring-4 ring-green-100')}>
              {done && <Check className="h-4 w-4" />}
            </span>
            <div className="pt-0.5">
              <p className={clsx('text-sm font-semibold', done ? 'text-gray-900' : 'text-gray-400')}>{s.label}</p>
              {at && done && <p className="text-xs text-gray-500">{fmtTime(at)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
