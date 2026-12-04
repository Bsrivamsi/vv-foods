import { Bike, Check, ChefHat, HandPlatter, PackageCheck, X } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { Order, RiderInfo } from '../../types/db';
import { errMsg } from '../../lib/format';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, Modal, Spinner, Textarea } from '../../components/ui';

export function ReasonModal({ title, onClose, onSubmit, presets }: { title: string; onClose: () => void; onSubmit: (r: string) => Promise<void>; presets: string[] }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title={title}
      footer={<Button variant="danger" block loading={busy} disabled={!reason.trim()} onClick={async () => { setBusy(true); try { await onSubmit(reason.trim()); onClose(); } finally { setBusy(false); } }}>Confirm</Button>}>
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p) => <button key={p} onClick={() => setReason(p)} className="rounded-full border px-3 py-1 text-xs font-semibold hover:bg-gray-50">{p}</button>)}
      </div>
      <Textarea label="Reason (shown to the customer)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
    </Modal>
  );
}

export function AssignRiderModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const { data, loading, error } = useAsync(() => api.listRiders(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const assign = async (r: RiderInfo) => {
    setBusy(r.profile.id);
    try { await api.adminAssignRider(order.id, r.profile.id); toast.success(`Assigned to ${r.profile.full_name}`); onDone(); onClose(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const riders = (data ?? []).filter((r) => r.profile.is_active).sort((a, b) => Number(!!b.status?.is_online) - Number(!!a.status?.is_online) || a.active_orders - b.active_orders);
  return (
    <Modal open onClose={onClose} title={`Assign rider · #${order.order_no}`}>
      {loading ? <Spinner /> : error ? <p className="text-red-600">{error}</p> : !riders.length ? (
        <p className="text-sm text-gray-600">No delivery partners yet. Add them under Riders.</p>
      ) : (
        <div className="space-y-2">
          {riders.map((r) => {
            const online = !!r.status?.is_online;
            return (
              <div key={r.profile.id} className="flex items-center gap-3 rounded-xl border p-3">
                <span className={`h-2.5 w-2.5 rounded-full ${online ? 'bg-green-500' : 'bg-gray-300'}`} aria-label={online ? 'online' : 'offline'} />
                <div className="flex-1">
                  <p className="font-semibold">{r.profile.full_name}</p>
                  <p className="text-xs text-gray-500">{online ? 'Online' : 'Offline'} · {r.active_orders} active · {r.delivered_today} delivered today</p>
                </div>
                {order.rider_id === r.profile.id && <Badge className="bg-cyan-100 text-cyan-800">Current</Badge>}
                <Button size="sm" disabled={!online} loading={busy === r.profile.id} onClick={() => assign(r)}>Assign</Button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

/** Context-aware action buttons for an order card / detail. */
export function OrderActions({ order, onChanged, compact }: { order: Order; onChanged: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [reject, setReject] = useState<'rejected' | 'cancelled' | null>(null);
  const [assign, setAssign] = useState(false);
  const run = async (status: Order['status'], label: string) => {
    setBusy(status);
    try { await api.adminSetStatus(order.id, status); toast.success(label); onChanged(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const sz = compact ? 'sm' : 'md';
  const s = order.status;
  const takeaway = order.order_type === 'takeaway';
  const canAssign = !takeaway && ['accepted', 'preparing', 'ready', 'assigned'].includes(s);
  return (
    <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
      {s === 'placed' && <>
        <Button size={sz} variant="success" loading={busy === 'accepted'} onClick={() => run('accepted', `Order #${order.order_no} accepted`)}><Check className="h-4 w-4" /> Accept</Button>
        <Button size={sz} variant="outline" onClick={() => setReject('rejected')}><X className="h-4 w-4" /> Reject</Button>
      </>}
      {s === 'accepted' && <Button size={sz} loading={busy === 'preparing'} onClick={() => run('preparing', 'Preparing')}><ChefHat className="h-4 w-4" /> Start preparing</Button>}
      {(s === 'accepted' || s === 'preparing') && <Button size={sz} variant={s === 'preparing' ? 'primary' : 'outline'} loading={busy === 'ready'} onClick={() => run('ready', 'Marked ready')}><PackageCheck className="h-4 w-4" /> Ready</Button>}
      {takeaway && s === 'ready' && <Button size={sz} variant="success" loading={busy === 'delivered'} onClick={() => run('delivered', `Staff order #${order.order_no} handed over`)}><HandPlatter className="h-4 w-4" /> Handed over</Button>}
      {canAssign && <Button size={sz} variant={s === 'ready' ? 'secondary' : 'outline'} onClick={() => setAssign(true)}><Bike className="h-4 w-4" /> {order.rider_id ? 'Reassign' : 'Assign rider'}</Button>}
      {!compact && !['delivered', 'cancelled', 'rejected', 'placed'].includes(s) && (
        <Button size={sz} variant="ghost" className="text-red-600" onClick={() => setReject('cancelled')}>Cancel order</Button>
      )}
      {reject && (
        <ReasonModal title={reject === 'rejected' ? `Reject order #${order.order_no}` : `Cancel order #${order.order_no}`}
          presets={reject === 'rejected' ? ['Item out of stock', 'Kitchen too busy', 'Outside delivery area', 'Closing soon'] : ['Customer requested', 'Customer unreachable', 'Item ran out', 'Rider unavailable']}
          onClose={() => setReject(null)}
          onSubmit={async (r) => { try { await api.adminSetStatus(order.id, reject, r); toast.success('Done'); onChanged(); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
      )}
      {assign && <AssignRiderModal order={order} onClose={() => setAssign(false)} onDone={onChanged} />}
    </div>
  );
}
