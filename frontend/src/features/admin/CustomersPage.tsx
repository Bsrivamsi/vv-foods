import { Download, KeyRound, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAsync } from '../../lib/hooks';
import { errMsg, fmtDate, inr, telHref } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import { Button, Card, EmptyState, ErrorState, PageLoader, Toggle } from '../../components/ui';
import { PageHeader } from './PageHeader';
import { TempPasswordModal } from '../../components/TempPasswordModal';
import type { Profile } from '../../types/db';

export default function CustomersPage() {
  const { data, loading, error, reload } = useAsync(() => api.listCustomers(), []);
  const [q, setQ] = useState('');
  const [resetFor, setResetFor] = useState<Profile | null>(null);
  useEffect(() => { document.title = 'Customers · VV Admin'; }, []);
  const list = useMemo(() => (data ?? [])
    .filter((c) => !q || `${c.profile.full_name} ${c.profile.phone} ${c.profile.email}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.spent - a.spent), [data, q]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div>
      <PageHeader title="Customers" subtitle={`${data?.length ?? 0} registered`} actions={
        <Button variant="outline" size="sm" onClick={() => downloadCsv('vv-customers.csv', [['Name', 'Phone', 'Email', 'Orders', 'Spent', 'Last order', 'Joined'],
          ...list.map((c) => [c.profile.full_name, c.profile.phone, c.profile.email, c.orders, c.spent.toFixed(2), c.last_order_at ?? '', c.profile.created_at])])}>
          <Download className="h-4 w-4" /> CSV</Button>} />
      <label className="relative mb-4 block max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email" aria-label="Search customers" className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm" />
      </label>
      {!list.length ? <Card><EmptyState title="No customers found" /></Card> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="p-3">Customer</th><th className="p-3">Phone</th><th className="p-3 text-right">Orders</th><th className="p-3 text-right">Spent</th><th className="p-3">Last order</th><th className="p-3">Active</th><th className="p-3"><span className="sr-only">Password</span></th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.profile.id} className="border-t">
                  <td className="p-3"><p className="font-semibold">{c.profile.full_name || '—'}</p><p className="text-xs text-gray-500">{c.profile.email}</p></td>
                  <td className="p-3">{c.profile.phone ? <a href={telHref(c.profile.phone)} className="text-brand-700">{c.profile.phone}</a> : '—'}</td>
                  <td className="p-3 text-right">{c.orders}</td>
                  <td className="p-3 text-right font-semibold">{inr(c.spent)}</td>
                  <td className="p-3">{fmtDate(c.last_order_at)}</td>
                  <td className="p-3"><Toggle size="sm" checked={c.profile.is_active} label="Customer active" onChange={async (v) => { try { await api.setUserActive(c.profile.id, v); void reload(); } catch (e) { toast.error(errMsg(e)); } }} /></td>
                  <td className="p-3"><button onClick={() => setResetFor(c.profile)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100" title="Set a temporary password" aria-label={`Reset password for ${c.profile.full_name}`}><KeyRound className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {resetFor && <TempPasswordModal user={resetFor} onClose={() => setResetFor(null)} />}
    </div>
  );
}
