import clsx from 'clsx';
import { Bell, BellOff, Bike, Clock } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { Order, OrderItem, OrderStatus } from '../../types/db';
import { useInterval } from '../../lib/hooks';
import { errMsg, inr, istDay, timeAgo } from '../../lib/format';
import { playChime, requestNotificationPermission, showNotification, unlockAudio } from '../../lib/notify';
import { Badge, Button, ErrorState, PageLoader, StatusBadge } from '../../components/ui';
import { OrderActions } from './OrderActions';
import { OrderDetailModal } from './OrderDetailModal';
import { PageHeader } from './PageHeader';

const COLUMNS: { key: string; short: string; title: string; statuses: OrderStatus[]; tone: string }[] = [
  { key: 'new', short: 'New', title: 'New', statuses: ['placed'], tone: 'border-amber-400' },
  { key: 'accepted', short: 'Accepted', title: 'Accepted', statuses: ['accepted'], tone: 'border-sky-400' },
  { key: 'preparing', short: 'Cooking', title: 'Preparing', statuses: ['preparing'], tone: 'border-indigo-400' },
  { key: 'ready', short: 'Ready', title: 'Ready / Assigned', statuses: ['ready', 'assigned'], tone: 'border-teal-400' }, // staff takeaway waits here until handed over
  { key: 'out', short: 'On way', title: 'On the way', statuses: ['picked_up', 'out_for_delivery'], tone: 'border-purple-400' },
];

export default function OrdersBoard() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [alerts, setAlerts] = useState(() => localStorage.getItem('vv-admin-alerts') === '1');
  const [showDone, setShowDone] = useState(false);
  const [activeCol, setActiveCol] = useState<string | null>(null); // mobile: one stage at a time
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const since = new Date(Date.now() - 36 * 3600e3).toISOString();
      const list = await api.listOrders({ since });
      const its = await api.listOrderItems(list.filter((o) => o.status !== 'payment_pending').map((o) => o.id));
      setOrders(list); setItems(its); setError(null);
      const placed = list.filter((o) => o.status === 'placed');
      if (seen.current) {
        const fresh = placed.filter((o) => !seen.current!.has(o.id));
        if (fresh.length) {
          if (alerts) playChime();
          fresh.forEach((o) => {
            const staff = o.order_type === 'takeaway';
            toast.success(staff ? `STAFF TAKEAWAY #${o.order_no} – ${o.contact_name} · ${inr(o.grand_total)}` : `New order #${o.order_no} · ${inr(o.grand_total)}`, { duration: 6000, icon: staff ? '🥡' : '🔔' });
            if (alerts) void showNotification(staff ? `Staff takeaway #${o.order_no}` : `New order #${o.order_no}`, staff
              ? `${o.contact_name} · ${inr(o.grand_total)} · pay at counter`
              : `${o.contact_name} · ${inr(o.grand_total)} · ${o.payment_method === 'cod' ? 'COD' : 'Paid'}`);
          });
        }
      }
      seen.current = new Set([...(seen.current ?? []), ...placed.map((o) => o.id)]);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [alerts]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => api.subscribeAllOrders(() => void load()), [load]);
  useInterval(() => void load(), 30000); // safety net if realtime drops
  // Keep nagging while orders sit unaccepted
  useInterval(() => { if (alerts && orders?.some((o) => o.status === 'placed')) playChime(); }, 45000);
  useEffect(() => { document.title = 'Orders · VV Admin'; }, []);

  const enableAlerts = async () => {
    unlockAudio();
    const p = await requestNotificationPermission();
    setAlerts(true); localStorage.setItem('vv-admin-alerts', '1');
    playChime();
    toast.success(p === 'granted' ? 'Sound + notifications on' : 'Sound on (notifications blocked by browser)');
  };

  const today = istDay(new Date());
  const done = useMemo(() => (orders ?? []).filter((o) => ['delivered', 'cancelled', 'rejected'].includes(o.status) && istDay(o.created_at) === today), [orders, today]);
  const pending = (orders ?? []).filter((o) => o.status === 'payment_pending').length;

  const colCount = (key: string) => {
    const c = COLUMNS.find((x) => x.key === key)!;
    return (orders ?? []).filter((o) => c.statuses.includes(o.status)).length;
  };
  // Until the admin picks a tab, show the earliest stage that has orders (new orders first)
  const shownCol = activeCol ?? (COLUMNS.find((c) => colCount(c.key) > 0)?.key ?? 'new');

  if (!orders && !error) return <PageLoader label="Loading orders…" />;
  if (error && !orders) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader title="Live orders" subtitle={`Updates in real time${pending ? ` · ${pending} awaiting online payment` : ''}`}
        actions={alerts
          ? <Button variant="outline" size="sm" onClick={() => { setAlerts(false); localStorage.setItem('vv-admin-alerts', '0'); }}><Bell className="h-4 w-4 text-green-600" /> Alerts on</Button>
          : <Button variant="secondary" size="sm" onClick={enableAlerts}><BellOff className="h-4 w-4" /> Enable sound & alerts</Button>} />

      {/* Mobile: stage tabs with counts; one stage shown full width */}
      <div className="no-print sticky top-[104px] z-20 -mx-4 mb-3 bg-gray-50/95 px-4 py-2 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5 gap-1">
          {COLUMNS.map((c) => {
            const n = colCount(c.key);
            const on = c.key === shownCol;
            return (
              <button key={c.key} onClick={() => setActiveCol(c.key)} aria-pressed={on}
                className={clsx('flex flex-col items-center rounded-xl px-1 py-1.5 text-[11px] font-bold leading-tight', on ? 'bg-brand-500 text-white shadow' : 'bg-white text-gray-700 shadow-sm')}>
                <span className={clsx('mb-0.5 min-w-[1.5rem] rounded-full px-1.5 text-sm font-extrabold', on ? 'bg-white/25' : c.key === 'new' && n > 0 ? 'bg-amber-400 text-white' : 'bg-gray-100')}>{n}</span>
                <span className="truncate">{c.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pb-4 lg:grid lg:grid-cols-5 lg:gap-4">
        {COLUMNS.map((c) => {
          const list = (orders ?? []).filter((o) => c.statuses.includes(o.status)).sort((a, b) => a.created_at.localeCompare(b.created_at));
          return (
            <section key={c.key} className={clsx('min-w-0', c.key === shownCol ? 'block' : 'hidden', 'lg:block')} aria-label={c.title}>
              <h2 className={clsx('mb-3 flex items-center justify-between border-b-4 pb-1 text-sm font-extrabold uppercase tracking-wide text-gray-700', c.tone)}>
                {c.title} <span className="rounded-full bg-gray-200 px-2 text-xs">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.length === 0 && <p className="rounded-xl border border-dashed p-4 text-center text-xs text-gray-400">No orders</p>}
                {list.map((o) => {
                  const its = items.filter((i) => i.order_id === o.id);
                  const age = (Date.now() - new Date(o.placed_at ?? o.created_at).getTime()) / 60000;
                  const staff = o.order_type === 'takeaway';
                  return (
                    <article key={o.id} onClick={() => setSelected(o.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSelected(o.id); }}
                      className={clsx('cursor-pointer rounded-2xl border bg-white p-3 shadow-sm transition hover:shadow-md', staff && 'border-l-4 border-l-fuchsia-500', o.status === 'placed' && 'animate-[pulse_2s_ease-in-out_3] border-amber-300 ring-2 ring-amber-200')}>
                      {staff && <p className="mb-1.5 rounded-lg bg-fuchsia-100 px-2 py-1 text-[11px] font-extrabold uppercase tracking-wide text-fuchsia-800">Staff takeaway – {o.contact_name}</p>}
                      <div className="flex items-center justify-between">
                        <p className="font-extrabold">#{o.order_no}</p>
                        <span className={clsx('flex items-center gap-1 text-xs', age > 30 && o.status !== 'out_for_delivery' ? 'font-bold text-red-600' : 'text-gray-500')}><Clock className="h-3 w-3" /> {timeAgo(o.placed_at ?? o.created_at)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">{staff ? 'Collect at counter · no delivery' : `${o.contact_name} · ${o.distance_km ?? '?'} km`}</p>
                      <ul className="mt-2 space-y-0.5 text-sm">
                        {its.slice(0, 5).map((i) => <li key={i.id}><b>{i.qty}×</b> {i.name}{i.variant_name && <span className="text-gray-500"> ({i.variant_name})</span>}</li>)}
                        {its.length > 5 && <li className="text-xs text-gray-500">+{its.length - 5} more</li>}
                      </ul>
                      {o.note && <p className="mt-1 line-clamp-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-900">📝 {o.note}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold">{inr(o.grand_total)}</span>
                        <Badge className={staff ? 'bg-fuchsia-100 text-fuchsia-800' : o.payment_method === 'cod' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}>{staff ? 'PAY AT COUNTER' : o.payment_method === 'cod' ? 'COD' : 'PAID'}</Badge>
                        {c.key !== 'new' && <StatusBadge status={o.status} takeaway={staff} />}
                      </div>
                      {o.rider_name && <p className="mt-1.5 flex items-center gap-1 text-xs text-gray-600"><Bike className="h-3 w-3" /> {o.rider_name}{!o.rider_accepted_at && ' (awaiting)'}</p>}
                      <div className="mt-3"><OrderActions order={o} onChanged={load} compact /></div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-4">
        <button onClick={() => setShowDone((s) => !s)} className="text-sm font-semibold text-brand-700">{showDone ? 'Hide' : 'Show'} completed today ({done.length})</button>
        {showDone && (
          <>
          <ul className="mt-3 space-y-2 lg:hidden">
            {done.map((o) => (
              <li key={o.id} onClick={() => setSelected(o.id)} className="cursor-pointer rounded-2xl bg-white p-3 shadow-sm">
                <div className="flex items-center justify-between"><span className="font-extrabold">#{o.order_no}</span><span className="text-sm font-bold">{inr(o.grand_total)}</span></div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
                  <span>{o.contact_name}</span><StatusBadge status={o.status} takeaway={o.order_type === 'takeaway'} />
                  {o.order_type === 'takeaway' ? <Badge className="bg-fuchsia-100 text-fuchsia-800">Staff takeaway</Badge> : o.rider_name && <span className="flex items-center gap-1"><Bike className="h-3 w-3" /> {o.rider_name}</span>}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 hidden overflow-x-auto rounded-2xl bg-white shadow-sm lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Rider</th></tr></thead>
              <tbody>
                {done.map((o) => (
                  <tr key={o.id} className="cursor-pointer border-t hover:bg-gray-50" onClick={() => setSelected(o.id)}>
                    <td className="p-3 font-semibold">#{o.order_no}</td><td className="p-3">{o.contact_name}</td><td className="p-3">{inr(o.grand_total)}</td>
                    <td className="p-3"><StatusBadge status={o.status} takeaway={o.order_type === 'takeaway'} /></td><td className="p-3">{o.order_type === 'takeaway' ? <Badge className="bg-fuchsia-100 text-fuchsia-800">Staff takeaway</Badge> : o.rider_name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      {selected && <OrderDetailModal orderId={selected} onClose={() => setSelected(null)} onChanged={load} />}
    </div>
  );
}
