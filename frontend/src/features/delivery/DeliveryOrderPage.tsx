import { ArrowLeft, Navigation, Phone, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { RiderAction } from '../../api/types';
import { useCatalog } from '../../context/CatalogContext';
import { useAsync } from '../../lib/hooks';
import { errMsg, fmtTime, inr, telHref } from '../../lib/format';
import { mapsDirectionsUrl } from '../../lib/geo';
import { TrackingMap } from '../../components/maps';
import { Badge, Button, Card, ErrorState, Input, PageLoader, StatusBadge, VegDot } from '../../components/ui';
import { useLiveLocation } from './useLiveLocation';

export default function DeliveryOrderPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { settings } = useCatalog();
  const { data, loading, error, reload } = useAsync(() => api.getOrderDetail(id), [id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const o = data?.order;
  const restaurant = settings ? { lat: settings.lat, lng: settings.lng } : null;
  const sharing = !!o && (o.status === 'picked_up' || o.status === 'out_for_delivery');
  const live = useLiveLocation({ active: sharing, orderId: o?.id ?? null, from: restaurant, to: o?.address ?? null, startedAt: o?.picked_up_at ?? null });

  useEffect(() => api.subscribeOrder(id, () => void reload()), [id, reload]);

  if (loading) return <PageLoader />;
  if (error || !o || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />;

  const act = async (a: RiderAction, msg: string) => {
    setBusy(a);
    try { await api.riderAction(o.id, a); toast.success(msg); if (a === 'decline') nav('/delivery'); else void reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const deliver = async () => {
    if (!/^\d{4}$/.test(otp)) { toast.error('Enter the 4-digit OTP from the customer'); return; }
    setBusy('deliver');
    try { await api.completeDelivery(o.id, otp); toast.success('Delivered! Great job 🎉'); nav('/delivery'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const cod = o.payment_method === 'cod' && o.payment_status !== 'paid';
  const waitingKitchen = ['accepted', 'preparing', 'ready'].includes(o.status);

  return (
    <div className="space-y-3">
      <Link to="/delivery" className="inline-flex items-center gap-1 text-sm font-semibold text-gray-600"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">#{o.order_no}</h1>
        <StatusBadge status={o.status} />
      </div>

      <Card className="p-4">
        <p className="text-xs uppercase text-gray-500">Customer</p>
        <p className="text-lg font-bold">{o.contact_name}</p>
        <p className="mt-1 text-sm text-gray-700">{o.address.line}</p>
        {o.address.landmark && <p className="text-sm text-gray-500">Landmark: {o.address.landmark}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={telHref(o.contact_phone)}><Button block variant="success"><Phone className="h-4 w-4" /> Call</Button></a>
          <a href={mapsDirectionsUrl(o.address)} target="_blank" rel="noreferrer"><Button block variant="outline"><Navigation className="h-4 w-4" /> Navigate</Button></a>
        </div>
      </Card>

      <Card className={`p-4 ${cod ? 'border-2 border-amber-400 bg-amber-50' : ''}`}>
        {cod ? <p className="text-lg font-extrabold text-amber-900">Collect {inr(o.grand_total)} (cash / UPI)</p> : <p className="font-bold text-green-700">Prepaid online — collect nothing</p>}
        <div className="mt-2 space-y-0.5 text-sm">
          {data.items.map((i) => <p key={i.id} className="flex items-center gap-2"><VegDot veg={i.is_veg} /> {i.qty} × {i.name}{i.variant_name && ` (${i.variant_name})`}</p>)}
        </div>
        {o.note && <p className="mt-2 text-xs text-gray-600">Note: {o.note}</p>}
      </Card>

      {restaurant && (o.status !== 'delivered') && (
        <Card className="p-2">
          <TrackingMap restaurant={restaurant} customer={o.address} rider={live.pos} className="h-56" />
          {sharing && (
            <p className="flex items-center gap-1 px-2 pt-2 text-xs text-green-700"><Radio className="h-3 w-3 animate-pulse" />
              {live.err ?? (live.lastSent ? `Sharing live location · last sent ${fmtTime(live.lastSent.toISOString())}` : 'Starting location sharing…')}</p>
          )}
        </Card>
      )}

      <div className="sticky bottom-20 space-y-2">
        {!o.rider_accepted_at && ['accepted', 'preparing', 'ready', 'assigned'].includes(o.status) && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="success" loading={busy === 'accept'} onClick={() => act('accept', 'Accepted')}>Accept</Button>
            <Button size="lg" variant="outline" loading={busy === 'decline'} onClick={() => act('decline', 'Declined')}>Decline</Button>
          </div>
        )}
        {o.rider_accepted_at && waitingKitchen && <Card className="p-3 text-center text-sm font-semibold text-gray-600">Head to the restaurant — food is {o.status === 'ready' ? 'ready' : 'being prepared'}. <Badge className="bg-gray-100">waiting for kitchen</Badge></Card>}
        {o.rider_accepted_at && o.status === 'assigned' && <Button block size="lg" loading={busy === 'picked_up'} onClick={() => act('picked_up', 'Picked up')}>Picked up from restaurant</Button>}
        {o.status === 'picked_up' && <Button block size="lg" variant="secondary" loading={busy === 'out_for_delivery'} onClick={() => act('out_for_delivery', 'Out for delivery — location sharing on')}>Start delivery</Button>}
        {(o.status === 'picked_up' || o.status === 'out_for_delivery') && (
          <Card className="space-y-2 p-4">
            <p className="text-sm font-semibold">Customer's delivery OTP</p>
            <Input aria-label="Delivery OTP" inputMode="numeric" maxLength={4} placeholder="4-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="text-center text-2xl tracking-[0.5em]" />
            <Button block size="lg" variant="success" loading={busy === 'deliver'} onClick={deliver}>{cod ? `Collected ${inr(o.grand_total)} · Mark delivered` : 'Mark delivered'}</Button>
          </Card>
        )}
      </div>
    </div>
  );
}
