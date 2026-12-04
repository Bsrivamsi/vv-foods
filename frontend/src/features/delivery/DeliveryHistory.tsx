import { useMemo } from 'react';
import { api } from '../../api';
import { useAsync } from '../../lib/hooks';
import { fmtDateTime, inr, istDay } from '../../lib/format';
import { Card, EmptyState, ErrorState, PageLoader, StatusBadge } from '../../components/ui';

export default function DeliveryHistory() {
  const { data, loading, error, reload } = useAsync(() => api.listMyDeliveries(false), []);
  const s = useMemo(() => {
    const list = (data ?? []).filter((o) => o.status === 'delivered');
    const today = istDay(new Date());
    const weekAgo = Date.now() - 7 * 86400e3;
    const t = list.filter((o) => o.delivered_at && istDay(o.delivered_at) === today);
    const w = list.filter((o) => o.delivered_at && new Date(o.delivered_at).getTime() >= weekAgo);
    return {
      todayCount: t.length, todayEarn: t.reduce((a, o) => a + o.rider_fee, 0),
      codToday: t.filter((o) => o.payment_method === 'cod').reduce((a, o) => a + o.grand_total, 0),
      weekCount: w.length, weekEarn: w.reduce((a, o) => a + o.rider_fee, 0),
      allEarn: list.reduce((a, o) => a + o.rider_fee, 0), allCount: list.length,
    };
  }, [data]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-extrabold">Earnings</h1>
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4"><p className="text-xs text-gray-500">Today</p><p className="text-2xl font-extrabold">{inr(s.todayEarn)}</p><p className="text-xs text-gray-500">{s.todayCount} deliveries</p></Card>
        <Card className="p-4"><p className="text-xs text-gray-500">Last 7 days</p><p className="text-2xl font-extrabold">{inr(s.weekEarn)}</p><p className="text-xs text-gray-500">{s.weekCount} deliveries</p></Card>
        <Card className="p-4"><p className="text-xs text-gray-500">Cash collected today</p><p className="text-2xl font-extrabold text-amber-700">{inr(s.codToday)}</p><p className="text-xs text-gray-500">hand over to restaurant</p></Card>
        <Card className="p-4"><p className="text-xs text-gray-500">All time</p><p className="text-2xl font-extrabold">{inr(s.allEarn)}</p><p className="text-xs text-gray-500">{s.allCount} deliveries</p></Card>
      </div>
      <h2 className="font-bold">History</h2>
      {!data?.length ? <Card><EmptyState title="No completed deliveries yet" /></Card> : data.map((o) => (
        <Card key={o.id} className="flex items-center justify-between p-3">
          <div>
            <p className="font-bold">#{o.order_no} <span className="font-normal text-gray-500">· {o.contact_name}</span></p>
            <p className="text-xs text-gray-500">{fmtDateTime(o.delivered_at ?? o.updated_at)} · {o.payment_method === 'cod' ? `COD ${inr(o.grand_total)}` : 'Prepaid'}</p>
          </div>
          <div className="text-right"><StatusBadge status={o.status} />{o.status === 'delivered' && <p className="mt-1 text-sm font-bold text-green-700">+{inr(o.rider_fee)}</p>}</div>
        </Card>
      ))}
    </div>
  );
}
