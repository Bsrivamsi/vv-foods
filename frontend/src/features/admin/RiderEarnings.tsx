import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../api';
import { useAsync } from '../../lib/hooks';
import { downloadCsv } from '../../lib/csv';
import { fmtDate, inr, istDay } from '../../lib/format';
import { Badge, Button, Card, EmptyState, ErrorState, Spinner } from '../../components/ui';

const shift = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + n);
  return istDay(d);
};

/**
 * Admin view of what each rider earned on a day (IST), using the same calculation as the rider's own Earnings
 * screen: the payout recorded on every order they delivered. Optional date range. Staff takeaway food is separate.
 */
export function RiderEarnings() {
  const today = istDay(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [range, setRange] = useState(false);
  const end = range ? to : from;
  const { data, loading, error, reload } = useAsync(() => api.riderEarnings(from, end), [from, end]);
  const label = from === end ? (from === today ? 'Today' : fmtDate(`${from}T12:00:00+05:30`)) : `${fmtDate(`${from}T12:00:00+05:30`)} – ${fmtDate(`${end}T12:00:00+05:30`)}`;
  const rows = useMemo(() => data?.rows ?? [], [data]);

  const exportCsv = () => {
    if (!data) return;
    const head = ['Rider', 'Phone', 'Deliveries', 'Earnings (INR)', 'COD cash collected (INR)', 'Order value delivered (INR)', 'Staff takeaway orders', 'Staff takeaway value (INR)'];
    const line = (r: typeof data.totals) => [r.rider_name, r.phone, r.deliveries, r.earnings.toFixed(2), r.cod_collected.toFixed(2), r.order_value.toFixed(2), r.staff_orders, r.staff_order_value.toFixed(2)];
    downloadCsv(`vv-rider-earnings-${data.from}${data.to !== data.from ? `_to_${data.to}` : ''}.csv`, [
      [`Rider earnings ${data.from}${data.to !== data.from ? ` to ${data.to}` : ''} (IST)`], head, ...data.rows.map(line), line(data.totals),
    ]);
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="text-xs font-semibold text-gray-600">{range ? 'From' : 'Day'} (IST)
          <input type="date" value={from} max={today} onChange={(e) => { const v = e.target.value || today; setFrom(v); if (v > to) setTo(v); }}
            className="mt-1 block rounded-xl border border-gray-300 px-3 py-2 text-sm" aria-label={range ? 'From date' : 'Day'} />
        </label>
        {range && (
          <label className="text-xs font-semibold text-gray-600">To (IST)
            <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value || from)}
              className="mt-1 block rounded-xl border border-gray-300 px-3 py-2 text-sm" aria-label="To date" />
          </label>
        )}
        {!range && (
          <div className="flex gap-1">
            <Button size="sm" variant="outline" onClick={() => setFrom(shift(from, -1))} aria-label="Previous day">‹ Prev</Button>
            <Button size="sm" variant="outline" onClick={() => setFrom(shift(from, 1))} disabled={from >= today} aria-label="Next day">Next ›</Button>
            {from !== today && <Button size="sm" variant="ghost" onClick={() => setFrom(today)}>Today</Button>}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <input type="checkbox" checked={range} onChange={(e) => { setRange(e.target.checked); setTo(from); }} className="h-4 w-4 accent-brand-500" /> Date range
        </label>
        <div className="ml-auto"><Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}><Download className="h-4 w-4" /> CSV</Button></div>
      </Card>

      {loading ? <div className="flex justify-center p-8"><Spinner /></div> : error || !data ? <ErrorState message={error ?? 'Failed to load'} onRetry={reload} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Deliveries', String(data.totals.deliveries)], ['Rider earnings', inr(data.totals.earnings)], ['COD cash collected', inr(data.totals.cod_collected)], ['Order value delivered', inr(data.totals.order_value)]].map(([l, v]) => (
              <Card key={l} className="p-4"><p className="text-xs font-semibold uppercase text-gray-500">{l}</p><p className="mt-1 text-2xl font-extrabold text-gray-900">{v}</p><p className="text-xs text-gray-400">{label}</p></Card>
            ))}
          </div>
          {!rows.length ? <Card><EmptyState title="No riders yet" /></Card> : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr><th className="p-3">Rider</th><th className="p-3 text-right">Deliveries</th><th className="p-3 text-right">Earnings</th><th className="p-3 text-right">COD cash</th><th className="p-3 text-right">Order value</th><th className="p-3 text-right">Staff food</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rider_id ?? r.rider_name} className="border-t">
                      <td className="p-3"><p className="font-semibold">{r.rider_name ?? '—'} {!r.is_active && <Badge className="bg-red-100 text-red-700">deactivated</Badge>}</p><p className="text-xs text-gray-500">{r.phone}</p></td>
                      <td className="p-3 text-right">{r.deliveries}</td>
                      <td className="p-3 text-right font-bold text-green-700">{inr(r.earnings)}</td>
                      <td className="p-3 text-right text-amber-700">{inr(r.cod_collected)}</td>
                      <td className="p-3 text-right">{inr(r.order_value)}</td>
                      <td className="p-3 text-right text-gray-500">{r.staff_orders ? `${r.staff_orders} · ${inr(r.staff_order_value)}` : '—'}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-gray-300 bg-gray-50 font-extrabold">
                    <td className="p-3">Total</td><td className="p-3 text-right">{data.totals.deliveries}</td><td className="p-3 text-right text-green-700">{inr(data.totals.earnings)}</td>
                    <td className="p-3 text-right text-amber-700">{inr(data.totals.cod_collected)}</td><td className="p-3 text-right">{inr(data.totals.order_value)}</td>
                    <td className="p-3 text-right text-gray-500">{data.totals.staff_orders ? `${data.totals.staff_orders} · ${inr(data.totals.staff_order_value)}` : '—'}</td>
                  </tr>
                </tbody>
              </table>
            </Card>
          )}
          <p className="text-xs text-gray-500">Earnings = payout per delivery recorded on each delivered order (same as the rider’s Earnings screen). Days run midnight to midnight IST. COD cash is what the rider should hand over. “Staff food” is takeaway the rider ordered for themselves; it is not part of earnings.</p>
        </>
      )}
    </div>
  );
}
