import { MapPin, Navigation, Phone, Printer, Receipt } from 'lucide-react';
import { api } from '../../api';
import { useCatalog } from '../../context/CatalogContext';
import { useAsync } from '../../lib/hooks';
import { fmtDateTime, fmtTime, inr, statusLabelFor, telHref } from '../../lib/format';
import { mapsDirectionsUrl } from '../../lib/geo';
import { Badge, Button, Modal, Spinner, StatusBadge, VegDot } from '../../components/ui';
import { BillBreakdown } from '../customer/BillBreakdown';
import { OrderActions } from './OrderActions';
import { printBill, printKOT } from './print';

export function OrderDetailModal({ orderId, onClose, onChanged }: { orderId: string; onClose: () => void; onChanged: () => void }) {
  const { settings } = useCatalog();
  const { data, loading, error, reload } = useAsync(() => api.getOrderDetail(orderId), [orderId]);
  const changed = () => { void reload(); onChanged(); };
  const o = data?.order;
  const staff = o?.order_type === 'takeaway';
  return (
    <Modal open onClose={onClose} wide title={o ? `Order #${o.order_no}` : 'Order'}
      footer={o && data ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <OrderActions order={o} onChanged={changed} />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => printKOT(o, data.items)}><Printer className="h-4 w-4" /> KOT</Button>
            <Button size="sm" variant="outline" onClick={() => printBill(o, data.items, settings)}><Receipt className="h-4 w-4" /> Bill</Button>
          </div>
        </div>
      ) : undefined}>
      {loading ? <Spinner /> : error || !o || !data ? <p className="text-red-600">{error}</p> : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {staff && <Badge className="bg-fuchsia-100 text-fuchsia-800">STAFF TAKEAWAY – {o.contact_name}</Badge>}
              <StatusBadge status={o.status} takeaway={staff} />
              <Badge className={o.payment_method === 'cod' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}>{staff ? 'Pay at counter' : o.payment_method === 'cod' ? 'COD' : 'Online'} · {o.payment_status.replace('_', ' ')}</Badge>
              <span className="text-xs text-gray-500">{fmtDateTime(o.created_at)}</span>
            </div>
            <div>
              <h3 className="mb-1 text-sm font-bold text-gray-900">Items</h3>
              {data.items.map((i) => (
                <div key={i.id} className="flex items-center gap-2 py-0.5 text-sm">
                  <VegDot veg={i.is_veg} /><span className="flex-1"><b>{i.qty} ×</b> {i.name}{i.variant_name && ` (${i.variant_name})`}</span><span>{inr(i.line_total)}</span>
                </div>
              ))}
              {o.note && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900"><b>Note:</b> {o.note}</p>}
            </div>
            <BillBreakdown q={{ ...o, gst_percent: settings?.gst_percent ?? 5 }} />
          </div>
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-gray-50 p-3">
              <p className="font-bold">{o.contact_name}</p>
              <a href={telHref(o.contact_phone)} className="inline-flex items-center gap-1 text-brand-700"><Phone className="h-3.5 w-3.5" /> {o.contact_phone}</a>
              {staff ? <p className="mt-2 text-gray-700">Delivery partner’s own food · takeaway at the counter · no rider or OTP needed</p> : <>
                <p className="mt-2 flex gap-1 text-gray-700"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {o.address.line}{o.address.landmark && ` · ${o.address.landmark}`}</p>
                <p className="text-xs text-gray-500">{o.distance_km != null && `${o.distance_km} km`}</p>
                <a href={mapsDirectionsUrl(o.address)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-700"><Navigation className="h-3 w-3" /> Open in Google Maps</a>
              </>}
            </div>
            {o.rider_name && (
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Rider</p>
                <p className="font-semibold">{o.rider_name} {o.rider_accepted_at ? <Badge className="bg-green-100 text-green-800">accepted</Badge> : <Badge className="bg-gray-200 text-gray-700">awaiting rider</Badge>}</p>
                {o.rider_phone && <a href={telHref(o.rider_phone)} className="text-brand-700">{o.rider_phone}</a>}
              </div>
            )}
            {data.otp && !staff && <p className="text-xs text-gray-500">Delivery OTP (for support only): <b className="font-mono">{data.otp}</b></p>}
            {o.cancel_reason && <p className="text-red-700">Reason: {o.cancel_reason}</p>}
            <div>
              <h3 className="mb-1 font-bold">Timeline</h3>
              <ol className="space-y-1 text-xs text-gray-600">
                {data.history.map((h) => <li key={h.id}><span className="font-mono">{fmtTime(h.created_at)}</span> · {statusLabelFor(h.status, staff)}{h.note && ` — ${h.note}`}</li>)}
              </ol>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
