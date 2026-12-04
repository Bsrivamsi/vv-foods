import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { Coupon } from '../../types/db';
import { useAsync } from '../../lib/hooks';
import { errMsg, fmtDate, inr } from '../../lib/format';
import { couponSchema, fieldErrors } from '../../lib/validation';
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageLoader, Select, Toggle } from '../../components/ui';
import { PageHeader } from './PageHeader';

export default function CouponsPage() {
  const { data, loading, error, reload } = useAsync(() => api.listCoupons(), []);
  const [editing, setEditing] = useState<Coupon | null | undefined>(undefined);
  useEffect(() => { document.title = 'Coupons · VV Admin'; }, []);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div className="max-w-4xl">
      <PageHeader title="Coupons" actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> New coupon</Button>} />
      {!data?.length ? <Card><EmptyState title="No coupons" /></Card> : (
        <Card className="divide-y">
          {data.map((c) => {
            const expired = c.valid_to && new Date(c.valid_to) < new Date();
            return (
              <div key={c.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-[200px] flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-mono font-bold">{c.code}
                    {!c.is_public && <Badge className="bg-gray-100 text-gray-700">hidden</Badge>}
                    {c.first_order_only && <Badge className="bg-purple-100 text-purple-800">first order</Badge>}
                    {expired && <Badge className="bg-red-100 text-red-700">expired</Badge>}
                  </p>
                  <p className="text-sm text-gray-600">{c.type === 'flat' ? `${inr(c.value)} off` : `${c.value}% off${c.max_discount ? ` up to ${inr(c.max_discount)}` : ''}`} · min {inr(c.min_order)}</p>
                  <p className="text-xs text-gray-500">{c.valid_from || c.valid_to ? `${fmtDate(c.valid_from)} → ${fmtDate(c.valid_to)}` : 'No expiry'}{c.usage_limit ? ` · limit ${c.usage_limit}` : ''}{c.per_user_limit ? ` · ${c.per_user_limit}/customer` : ''}</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-gray-600">Active
                  <Toggle size="sm" checked={c.active} onChange={async (v) => { try { await api.saveCoupon({ ...c, active: v }); void reload(); } catch (e) { toast.error(errMsg(e)); } }} label={`${c.code} active`} />
                </label>
                <button className="rounded-lg p-2 hover:bg-gray-100" onClick={() => setEditing(c)} aria-label={`Edit ${c.code}`}><Pencil className="h-4 w-4" /></button>
                <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Delete ${c.code}`} onClick={async () => {
                  if (!confirm(`Delete ${c.code}?`)) return;
                  try { await api.deleteCoupon(c.id); void reload(); } catch (e) { toast.error(errMsg(e)); }
                }}><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
        </Card>
      )}
      {editing !== undefined && <CouponEditor coupon={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); void reload(); }} />}
    </div>
  );
}

const toLocal = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

function CouponEditor({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    code: coupon?.code ?? '', description: coupon?.description ?? '', type: coupon?.type ?? 'percent', value: String(coupon?.value ?? ''),
    min_order: String(coupon?.min_order ?? 0), max_discount: coupon?.max_discount != null ? String(coupon.max_discount) : '',
    usage_limit: coupon?.usage_limit != null ? String(coupon.usage_limit) : '', per_user_limit: coupon?.per_user_limit != null ? String(coupon.per_user_limit) : '',
    valid_from: toLocal(coupon?.valid_from ?? null), valid_to: toLocal(coupon?.valid_to ?? null),
  });
  const [flags, setFlags] = useState({ active: coupon?.active ?? true, is_public: coupon?.is_public ?? true, first_order_only: coupon?.first_order_only ?? false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const nul = (v: string) => (v.trim() === '' ? null : v);

  const save = async () => {
    const p = couponSchema.safeParse({ ...f, max_discount: nul(f.max_discount), usage_limit: nul(f.usage_limit), per_user_limit: nul(f.per_user_limit) });
    if (!p.success) { setErrors(fieldErrors(p.error)); return; }
    setErrors({}); setBusy(true);
    try {
      await api.saveCoupon({
        id: coupon?.id, ...p.data, ...flags,
        valid_from: f.valid_from ? new Date(`${f.valid_from}T00:00:00+05:30`).toISOString() : null,
        valid_to: f.valid_to ? new Date(`${f.valid_to}T23:59:59+05:30`).toISOString() : null,
      });
      toast.success('Coupon saved'); onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} title={coupon ? `Edit ${coupon.code}` : 'New coupon'} footer={<Button block loading={busy} onClick={save}>Save coupon</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Input label="Code" value={f.code} onChange={(e) => setF((s) => ({ ...s, code: e.target.value.toUpperCase() }))} error={errors.code} /></div>
        <div className="col-span-2"><Input label="Description (shown to customers)" value={f.description} onChange={set('description')} /></div>
        <Select label="Type" value={f.type} onChange={set('type')}><option value="percent">Percent %</option><option value="flat">Flat ₹</option></Select>
        <Input label={f.type === 'percent' ? 'Percent off' : 'Amount off (₹)'} type="number" value={f.value} onChange={set('value')} error={errors.value} />
        <Input label="Min order (₹)" type="number" value={f.min_order} onChange={set('min_order')} error={errors.min_order} />
        <Input label="Max discount (₹)" type="number" value={f.max_discount} onChange={set('max_discount')} placeholder="No cap" disabled={f.type === 'flat'} />
        <Input label="Total uses limit" type="number" value={f.usage_limit} onChange={set('usage_limit')} placeholder="Unlimited" />
        <Input label="Uses per customer" type="number" value={f.per_user_limit} onChange={set('per_user_limit')} placeholder="Unlimited" />
        <Input label="Valid from" type="date" value={f.valid_from} onChange={set('valid_from')} />
        <Input label="Valid to" type="date" value={f.valid_to} onChange={set('valid_to')} />
        <div className="col-span-2 flex flex-wrap gap-5 pt-1 text-sm font-semibold">
          <label className="flex items-center gap-2"><Toggle size="sm" checked={flags.active} onChange={(v) => setFlags((s) => ({ ...s, active: v }))} label="Active" /> Active</label>
          <label className="flex items-center gap-2"><Toggle size="sm" checked={flags.is_public} onChange={(v) => setFlags((s) => ({ ...s, is_public: v }))} label="Show in offers" /> Show in offers</label>
          <label className="flex items-center gap-2"><Toggle size="sm" checked={flags.first_order_only} onChange={(v) => setFlags((s) => ({ ...s, first_order_only: v }))} label="First order only" /> First order only</label>
        </div>
      </div>
    </Modal>
  );
}
