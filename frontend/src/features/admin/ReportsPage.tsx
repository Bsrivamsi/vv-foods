import clsx from 'clsx';
import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api';
import { useAsync } from '../../lib/hooks';
import { downloadCsv } from '../../lib/csv';
import { fmtDateTime, inr, istDay } from '../../lib/format';
import { Button, Card, ErrorState, PageLoader } from '../../components/ui';
import { PageHeader } from './PageHeader';

type Range = 'today' | '7d' | '30d';
const RANGES: { key: Range; label: string; days: number }[] = [
  { key: 'today', label: 'Today', days: 1 }, { key: '7d', label: '7 days', days: 7 }, { key: '30d', label: '30 days', days: 30 },
];

function startOf(range: Range): Date {
  const days = RANGES.find((r) => r.key === range)!.days;
  // midnight IST, (days-1) days ago
  const todayIst = istDay(new Date());
  const d = new Date(`${todayIst}T00:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return d;
}

export default function ReportsPage() {
  const [range, setRange] = useState<Range>('7d');
  const { data, loading, error, reload } = useAsync(async () => {
    const since = startOf(range).toISOString();
    const orders = (await api.listOrders({ since, limit: 5000 })).filter((o) => o.status !== 'payment_pending');
    const items = await api.listOrderItems(orders.filter((o) => o.status === 'delivered' && o.order_type !== 'takeaway').map((o) => o.id));
    return { orders, items };
  }, [range]);
  useEffect(() => { document.title = 'Reports · VV Admin'; }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    // Staff takeaway food (ordered by delivery partners) is reported on its own line, not as customer sales.
    const staff = data.orders.filter((o) => o.status === 'delivered' && o.order_type === 'takeaway');
    const customerOrders = data.orders.filter((o) => o.order_type !== 'takeaway');
    const delivered = customerOrders.filter((o) => o.status === 'delivered');
    const cancelled = customerOrders.filter((o) => o.status === 'cancelled' || o.status === 'rejected');
    const sales = delivered.reduce((s, o) => s + o.grand_total, 0);
    const byDay = new Map<string, { day: string; sales: number; orders: number }>();
    const days = RANGES.find((r) => r.key === range)!.days;
    for (let i = days - 1; i >= 0; i--) {
      const d = istDay(new Date(Date.now() - i * 86400e3));
      byDay.set(d, { day: d.slice(5), sales: 0, orders: 0 });
    }
    delivered.forEach((o) => { const k = istDay(o.created_at); const r = byDay.get(k); if (r) { r.sales += o.grand_total; r.orders++; } });
    const top = new Map<string, { name: string; qty: number; revenue: number }>();
    data.items.forEach((i) => { const t = top.get(i.name) ?? { name: i.name, qty: 0, revenue: 0 }; t.qty += i.qty; t.revenue += i.line_total; top.set(i.name, t); });
    const cod = delivered.filter((o) => o.payment_method === 'cod');
    const online = delivered.filter((o) => o.payment_method === 'online');
    return {
      sales, count: delivered.length, aov: delivered.length ? sales / delivered.length : 0, cancelled: cancelled.length,
      discount: delivered.reduce((s, o) => s + o.discount, 0), tax: delivered.reduce((s, o) => s + o.tax, 0),
      riderPayout: delivered.reduce((s, o) => s + o.rider_fee, 0),
      staffCount: staff.length, staffValue: staff.reduce((s, o) => s + o.grand_total, 0), staffTax: staff.reduce((s, o) => s + o.tax, 0),
      series: [...byDay.values()].map((r) => ({ ...r, sales: Math.round(r.sales) })),
      top: [...top.values()].sort((a, b) => b.qty - a.qty).slice(0, 10),
      split: [
        { name: 'Online', value: Math.round(online.reduce((s, o) => s + o.grand_total, 0)), count: online.length },
        { name: 'Cash on delivery', value: Math.round(cod.reduce((s, o) => s + o.grand_total, 0)), count: cod.length },
      ],
    };
  }, [data, range]);

  const exportCsv = () => {
    if (!data) return;
    downloadCsv(`vv-orders-${range}-${istDay(new Date())}.csv`, [
      ['Order no', 'Type', 'Placed (IST)', 'Customer', 'Phone', 'Status', 'Payment', 'Payment status', 'Items total', 'Discount', 'Coupon', 'Packaging', 'Delivery', 'GST', 'Grand total', 'Rider', 'Rider fee'],
      ...data.orders.map((o) => [o.order_no, o.order_type === 'takeaway' ? 'Staff takeaway' : 'Delivery', fmtDateTime(o.created_at), o.contact_name, o.contact_phone, o.status, o.payment_method, o.payment_status, o.items_total, o.discount, o.coupon_code, o.packaging_fee, o.delivery_fee, o.tax, o.grand_total, o.rider_name, o.rider_fee]),
    ]);
  };

  return (
    <div>
      <PageHeader title="Reports" subtitle="Delivered customer orders, IST · staff takeaway shown separately" actions={<>
        <div className="flex rounded-xl bg-gray-100 p-1">
          {RANGES.map((r) => <button key={r.key} onClick={() => setRange(r.key)} className={clsx('rounded-lg px-3 py-1.5 text-sm font-semibold', range === r.key ? 'bg-white shadow' : 'text-gray-600')}>{r.label}</button>)}
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}><Download className="h-4 w-4" /> Export CSV</Button>
      </>} />
      {loading ? <PageLoader /> : error || !stats ? <ErrorState message={error ?? 'Failed'} onRetry={reload} /> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Sales', inr(stats.sales)], ['Orders', String(stats.count)], ['Avg order value', inr(Math.round(stats.aov))], ['Cancelled / rejected', String(stats.cancelled)],
              ['Discounts given', inr(stats.discount)], ['GST collected', inr(stats.tax)], ['Rider payouts', inr(stats.riderPayout)], ['Online share', stats.sales ? `${Math.round((stats.split[0].value / stats.sales) * 100)}%` : '—']].map(([l, v]) => (
              <Card key={l} className="p-4"><p className="text-xs font-semibold uppercase text-gray-500">{l}</p><p className="mt-1 text-2xl font-extrabold text-gray-900">{v}</p></Card>
            ))}
          </div>
          <Card className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-fuchsia-500 p-4">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-500">Staff takeaway (delivery partners’ food)</p>
              <p className="text-sm text-gray-600">Not included in sales, orders or rider earnings above.</p>
            </div>
            <p className="text-lg font-extrabold text-gray-900">{stats.staffCount} orders · {inr(stats.staffValue)} <span className="text-xs font-semibold text-gray-500">(GST {inr(stats.staffTax)})</span></p>
          </Card>
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="p-4 lg:col-span-2">
              <h2 className="mb-3 font-bold">Daily sales</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.series}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" fontSize={12} />
                    <YAxis fontSize={12} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                    <Tooltip formatter={(v: number, n) => (n === 'sales' ? inr(v) : v)} />
                    <Bar dataKey="sales" fill="#8a1830" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="p-4">
              <h2 className="mb-3 font-bold">Payment split</h2>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.split} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                      <Cell fill="#8a1830" /><Cell fill="#f98307" />
                    </Pie>
                    <Tooltip formatter={(v: number) => inr(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {stats.split.map((s, i) => (
                <p key={s.name} className="flex justify-between text-sm"><span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${i ? 'bg-saffron-500' : 'bg-brand-500'}`} />{s.name} ({s.count})</span><b>{inr(s.value)}</b></p>
              ))}
            </Card>
          </div>
          <Card className="p-4">
            <h2 className="mb-3 font-bold">Top items</h2>
            {!stats.top.length ? <p className="text-sm text-gray-500">No delivered orders in this period.</p> : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-gray-500"><tr><th className="py-2">#</th><th>Item</th><th className="text-right">Qty</th><th className="text-right">Revenue</th></tr></thead>
                <tbody>{stats.top.map((t, i) => <tr key={t.name} className="border-t"><td className="py-2 text-gray-400">{i + 1}</td><td className="font-medium">{t.name}</td><td className="text-right">{t.qty}</td><td className="text-right">{inr(t.revenue)}</td></tr>)}</tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
