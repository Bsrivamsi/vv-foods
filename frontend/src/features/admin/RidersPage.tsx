import clsx from 'clsx';
import { KeyRound, Phone, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAsync, useInterval } from '../../lib/hooks';
import { errMsg, telHref, timeAgo } from '../../lib/format';
import { fieldErrors, riderSchema, toE164 } from '../../lib/validation';
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageLoader, Toggle } from '../../components/ui';
import { PageHeader } from './PageHeader';
import { RiderEarnings } from './RiderEarnings';
import { TempPasswordModal } from '../../components/TempPasswordModal';
import type { Profile } from '../../types/db';

export default function RidersPage() {
  const { data, loading, error, reload } = useAsync(() => api.listRiders(), []);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'riders' | 'earnings'>(() => (location.hash.includes('tab=earnings') ? 'earnings' : 'riders'));
  const [resetFor, setResetFor] = useState<Profile | null>(null);
  useEffect(() => { document.title = 'Riders · VV Admin'; }, []);
  useEffect(() => api.subscribeAllOrders(() => void reload()), [reload]);
  useInterval(() => void reload(), 30000);

  const online = data?.filter((r) => r.status?.is_online && r.profile.is_active).length ?? 0;
  return (
    <div className="max-w-5xl">
      <PageHeader title="Delivery partners" subtitle={tab === 'riders' ? `${online} online now` : 'Rider-wise earnings per day (IST)'}
        actions={tab === 'riders' ? <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add rider</Button> : undefined} />
      <div className="mb-4 inline-flex rounded-xl bg-gray-100 p-1" role="tablist">
        {([['riders', 'Riders'], ['earnings', 'Rider earnings']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={clsx('rounded-lg px-4 py-1.5 text-sm font-semibold', tab === k ? 'bg-white shadow' : 'text-gray-600')}>{l}</button>
        ))}
      </div>
      {tab === 'earnings' ? <RiderEarnings /> : loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <Card><EmptyState title="No riders yet" body="Create logins for your delivery team. They sign in at /delivery." action={<Button onClick={() => setAdding(true)}>Add rider</Button>} /></Card> : (
        <Card className="divide-y">
          {data.map((r) => (
            <div key={r.profile.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className={`h-3 w-3 rounded-full ${r.status?.is_online ? 'bg-green-500' : 'bg-gray-300'}`} aria-hidden />
              <div className="min-w-[180px] flex-1">
                <p className="font-semibold">{r.profile.full_name} {!r.profile.is_active && <Badge className="bg-red-100 text-red-700">deactivated</Badge>}</p>
                <p className="text-xs text-gray-500">{r.status?.is_online ? 'Online' : 'Offline'}{r.status && ` · seen ${timeAgo(r.status.last_seen_at)}`} · {r.profile.email}</p>
              </div>
              <div className="text-center text-xs"><p className="text-lg font-bold">{r.active_orders}</p>active</div>
              <div className="text-center text-xs"><p className="text-lg font-bold">{r.delivered_today}</p>today</div>
              <button onClick={() => setResetFor(r.profile)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100" aria-label={`Reset password for ${r.profile.full_name}`} title="Set a temporary password"><KeyRound className="h-4 w-4" /></button>
              {r.profile.phone && <a href={telHref(r.profile.phone)} className="rounded-lg p-2 text-brand-700 hover:bg-brand-50" aria-label={`Call ${r.profile.full_name}`}><Phone className="h-4 w-4" /></a>}
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-600">Active
                <Toggle size="sm" checked={r.profile.is_active} label={`${r.profile.full_name} active`}
                  onChange={async (v) => { try { await api.setUserActive(r.profile.id, v); void reload(); } catch (e) { toast.error(errMsg(e)); } }} />
              </label>
            </div>
          ))}
        </Card>
      )}
      {resetFor && <TempPasswordModal user={resetFor} onClose={() => setResetFor(null)} />}
      {adding && <AddRider onClose={() => setAdding(false)} onDone={() => { setAdding(false); void reload(); }} />}
    </div>
  );
}

function AddRider({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const p = riderSchema.safeParse(f);
    if (!p.success) { setErrors(fieldErrors(p.error)); return; }
    setErrors({}); setBusy(true);
    try { await api.createRider({ ...p.data, phone: toE164(p.data.phone) }); toast.success(`${p.data.full_name} can now sign in with their email & password`); onDone(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Add delivery partner" footer={<Button block loading={busy} onClick={save}>Create rider login</Button>}>
      <div className="space-y-3">
        <Input label="Full name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} error={errors.full_name} />
        <Input label="Mobile" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} error={errors.phone} hint="Customers will call this number" />
        <Input label="Email (login)" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errors.email} />
        <Input label="Temporary password" type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={errors.password} hint="Share privately. Riders sign in with their email or mobile + this password, then change it in Profile." />
      </div>
    </Modal>
  );
}
