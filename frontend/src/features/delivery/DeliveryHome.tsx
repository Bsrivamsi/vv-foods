import { Bike, ChevronRight, MapPin } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import type { Order } from '../../types/db';
import { useInterval } from '../../lib/hooks';
import { errMsg, inr, timeAgo } from '../../lib/format';
import { playChime } from '../../lib/notify';
import { Badge, Button, Card, EmptyState, ErrorState, PageLoader, StatusBadge } from '../../components/ui';

export default function DeliveryHome({ online }: { online: boolean }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await api.listMyDeliveries(true);
      setOrders(list); setError(null);
      if (known.current) {
        const fresh = list.filter((o) => !known.current!.has(o.id));
        if (fresh.length) { playChime(); toast(`New delivery assigned: #${fresh[0].order_no}`, { icon: '🛵' }); }
      }
      known.current = new Set(list.map((o) => o.id));
    } catch (e) { setError(errMsg(e)); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => (user ? api.subscribeMyDeliveries(user.id, () => void load()) : undefined), [user, load]);
  useInterval(() => void load(), 20000);

  const act = async (o: Order, action: 'accept' | 'decline') => {
    setBusy(o.id + action);
    try { await api.riderAction(o.id, action); toast.success(action === 'accept' ? 'Delivery accepted' : 'Delivery declined'); void load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };

  if (!orders && !error) return <PageLoader />;
  if (error && !orders) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-extrabold">Assigned deliveries</h1>
      {!orders?.length ? (
        <Card><EmptyState icon={<Bike className="h-12 w-12" />} title={online ? 'No deliveries right now' : 'You are offline'}
          body={online ? 'Stay online — new orders assigned to you will appear here with a sound.' : 'Go online to receive delivery assignments.'} /></Card>
      ) : orders.map((o) => (
        <Card key={o.id} className="p-4">
          <Link to={`/delivery/order/${o.id}`} className="block">
            <div className="flex items-center justify-between">
              <p className="text-lg font-extrabold">#{o.order_no}</p>
              <StatusBadge status={o.status} />
            </div>
            <p className="mt-1 font-semibold">{o.contact_name}</p>
            <p className="flex gap-1 text-sm text-gray-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> <span className="line-clamp-2">{o.address.line}</span></p>
            <div className="mt-2 flex items-center justify-between">
              {o.payment_method === 'cod' && o.payment_status !== 'paid'
                ? <Badge className="bg-amber-100 text-amber-900">Collect {inr(o.grand_total)} cash</Badge>
                : <Badge className="bg-green-100 text-green-800">Prepaid</Badge>}
              <span className="flex items-center text-xs text-gray-500">{o.distance_km ?? '?'} km · {timeAgo(o.assigned_at ?? o.created_at)} <ChevronRight className="h-4 w-4" /></span>
            </div>
          </Link>
          {!o.rider_accepted_at && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="success" loading={busy === o.id + 'accept'} onClick={() => act(o, 'accept')}>Accept</Button>
              <Button variant="outline" loading={busy === o.id + 'decline'} onClick={() => act(o, 'decline')}>Decline</Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
