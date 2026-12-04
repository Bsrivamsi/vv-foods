import { ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { useAsync, useInterval } from '../../lib/hooks';
import { fmtDateTime, inr, isFinal } from '../../lib/format';
import { playChime } from '../../lib/notify';
import { OrderTimers } from '../../components/OrderTimers';
import { Button, Card, EmptyState, ErrorState, PageLoader, StatusBadge } from '../../components/ui';

/** The rider's own staff takeaway orders, updating live. */
export default function StaffOrdersList() {
  const { user } = useAuth();
  const { settings } = useCatalog();
  const { data, loading, error, reload } = useAsync(async () => {
    const orders = await api.listMyStaffOrders();
    const items = await api.listMyOrderItems(orders.slice(0, 30).map((o) => o.id));
    return { orders, items };
  }, []);
  const prev = useRef<Map<string, string> | null>(null);
  useEffect(() => { document.title = 'My staff orders · VV Delivery'; }, []);
  useEffect(() => (user ? api.subscribeMyStaffOrders(user.id, () => void reload()) : undefined), [user, reload]);
  const anyActive = !!data?.orders.some((o) => !isFinal(o.status));
  useInterval(() => void reload(), anyActive ? 20000 : null);

  // chime when one of my orders becomes ready at the counter
  useEffect(() => {
    if (!data) return;
    const now = new Map(data.orders.map((o) => [o.id, o.status]));
    if (prev.current) {
      data.orders.filter((o) => o.status === 'ready' && prev.current!.get(o.id) && prev.current!.get(o.id) !== 'ready')
        .forEach((o) => { playChime(); toast.success(`Staff order #${o.order_no} is ready at the counter`, { icon: '🥡', duration: 6000 }); });
    }
    prev.current = now;
  }, [data]);

  const active = useMemo(() => (data?.orders ?? []).filter((o) => !isFinal(o.status)), [data]);
  const past = useMemo(() => (data?.orders ?? []).filter((o) => isFinal(o.status)), [data]);

  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorState message={error ?? 'Failed to load'} onRetry={reload} />;
  const itemsOf = (id: string) => data.items.filter((i) => i.order_id === id);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold">My staff orders</h1>
        <Link to="/delivery/staff"><Button size="sm"><ShoppingBag className="h-4 w-4" /> Order food</Button></Link>
      </div>
      {!data.orders.length && <Card><EmptyState icon={<ShoppingBag className="h-12 w-12" />} title="No staff orders yet" body="Order your meal from the Staff food menu and collect it at the counter." /></Card>}
      {active.map((o) => (
        <Card key={o.id} className="space-y-3 p-4">
          <div className="flex items-center justify-between"><p className="text-lg font-extrabold">#{o.order_no}</p><StatusBadge status={o.status} takeaway /></div>
          <OrderTimers order={o} settings={settings} />
          <p className="text-sm text-gray-700">{itemsOf(o.id).map((i) => `${i.qty}× ${i.name}${i.variant_name ? ` (${i.variant_name})` : ''}`).join(', ')}</p>
          <p className="text-xs text-gray-500">{fmtDateTime(o.created_at)} · Pay {inr(o.grand_total)} at the counter</p>
          {o.status === 'placed' && (
            <Button size="sm" variant="ghost" className="text-red-600" onClick={async () => {
              try { await api.cancelMyOrder(o.id, 'Cancelled by delivery partner'); toast.success('Staff order cancelled'); void reload(); } catch (e) { toast.error((e as Error).message); }
            }}>Cancel</Button>
          )}
        </Card>
      ))}
      {past.length > 0 && <h2 className="pt-2 font-bold">Earlier</h2>}
      {past.map((o) => (
        <Card key={o.id} className="flex items-center justify-between gap-3 p-3">
          <div className="min-w-0">
            <p className="font-bold">#{o.order_no} <span className="font-normal text-gray-500">· {inr(o.grand_total)}</span></p>
            <p className="truncate text-xs text-gray-500">{itemsOf(o.id).map((i) => `${i.qty}× ${i.name}`).join(', ') || fmtDateTime(o.created_at)}</p>
            <p className="text-xs text-gray-400">{fmtDateTime(o.created_at)}</p>
          </div>
          <StatusBadge status={o.status} takeaway />
        </Card>
      ))}
    </div>
  );
}
