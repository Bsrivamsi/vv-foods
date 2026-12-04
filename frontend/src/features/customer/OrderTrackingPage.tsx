import { ArrowLeft, Bike, Phone, RotateCcw, ShieldCheck, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import type { RiderLocation } from '../../types/db';
import { useAsync, useInterval } from '../../lib/hooks';
import { errMsg, fmtDateTime, fmtTime, inr, isFinal, telHref } from '../../lib/format';
import { TrackingMap } from '../../components/maps';
import { StatusTimeline } from '../../components/StatusTimeline';
import { OrderTimers } from '../../components/OrderTimers';
import { prepMinutesFor, rideMinutesFor } from '../../lib/timing';
import { Button, Card, ErrorState, PageLoader, StatusBadge, Textarea, VegDot } from '../../components/ui';
import { BillBreakdown } from './BillBreakdown';
import { payForOrder } from './payment';
import { reorderLines } from './reorder';

export default function OrderTrackingPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const cart = useCart();
  const { menu, settings } = useCatalog();
  const { data, loading, error, reload } = useAsync(() => api.getOrderDetail(id), [id]);
  const [loc, setLoc] = useState<RiderLocation | null>(null);
  const [paying, setPaying] = useState(false);

  const o = data?.order;
  const tracking = o && (o.status === 'picked_up' || o.status === 'out_for_delivery');

  useEffect(() => api.subscribeOrder(id, () => void reload()), [id, reload]);
  useInterval(() => { if (o && !isFinal(o.status)) void reload(); }, 20000);
  useEffect(() => {
    if (!tracking) { setLoc(null); return; }
    void api.getRiderLocation(id).then(setLoc).catch(() => undefined);
    return api.subscribeRiderLocation(id, setLoc);
  }, [id, tracking]);
  useEffect(() => { if (o) document.title = `Order #${o.order_no} · VV Foods`; }, [o]);

  if (loading) return <PageLoader label="Loading your order…" />;
  if (error || !data || !o) return <ErrorState message={error ?? 'Order not found'} onRetry={reload} />;

  const pay = async () => {
    setPaying(true);
    try { await payForOrder(o.id); toast.success('Payment successful'); void reload(); } catch (e) { toast.error(errMsg(e)); } finally { setPaying(false); }
  };
  const cancel = async () => {
    const reason = prompt('Reason for cancelling (optional)') ?? null;
    if (reason === null) return;
    try { await api.cancelMyOrder(o.id, reason); toast.success('Order cancelled'); void reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const reorder = () => {
    const { lines, skipped } = reorderLines(data.items, menu);
    if (!lines.length) { toast.error('These items are not available right now'); return; }
    cart.replace(lines);
    if (skipped) toast(`${skipped} item(s) are unavailable and were skipped`);
    cart.open();
  };
  // Expected time: kitchen estimate from acceptance (or placement) + ride estimate, from server timestamps.
  const eta = (() => {
    if (isFinal(o.status) || o.status === 'payment_pending') return null;
    const ride = o.order_type === 'takeaway' ? 0 : rideMinutesFor(o, settings);
    if (o.picked_up_at || o.out_for_delivery_at) return new Date(new Date((o.picked_up_at ?? o.out_for_delivery_at)!).getTime() + ride * 60e3).toISOString();
    if (o.ready_at) return null;
    const start = o.accepted_at ?? o.placed_at;
    if (!start) return null;
    return new Date(new Date(start).getTime() + (prepMinutesFor(o, settings) + ride + (o.accepted_at ? 0 : 5)) * 60e3).toISOString();
  })();

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <button onClick={() => nav('/orders')} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> My orders</button>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Order #{o.order_no}</h1>
          <p className="text-sm text-gray-500">{fmtDateTime(o.created_at)} · {o.payment_method === 'cod' ? 'Cash on delivery' : 'Paid online'}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {o.status === 'payment_pending' && (
        <Card className="mt-4 border border-amber-300 bg-amber-50 p-4">
          <p className="font-semibold text-amber-900">Payment pending</p>
          <p className="text-sm text-amber-800">Your order will be sent to the kitchen once payment is complete. Unpaid orders are cancelled after 30 minutes.</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={pay} loading={paying}>Pay {inr(o.grand_total)}</Button>
            <Button variant="outline" onClick={cancel}>Cancel order</Button>
          </div>
        </Card>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <OrderTimers order={o} settings={settings} />
          {data.otp && !isFinal(o.status) && o.status !== 'payment_pending' && (
            <Card className="flex items-center justify-between gap-4 bg-gradient-to-r from-brand-800 to-brand-700 p-5 text-white">
              <div>
                <p className="flex items-center gap-1 text-sm font-semibold text-brand-100"><ShieldCheck className="h-4 w-4" /> Delivery OTP</p>
                <p className="text-xs text-brand-200">Share this code with the rider only when you receive your order.</p>
              </div>
              <p className="font-mono text-4xl font-extrabold tracking-[0.3em] text-saffron-300" aria-label={`OTP ${data.otp.split('').join(' ')}`}>{data.otp}</p>
            </Card>
          )}

          {tracking && settings && (
            <Card className="p-3">
              <TrackingMap restaurant={{ lat: settings.lat, lng: settings.lng }} customer={o.address} rider={loc} />
              <p className="px-2 pt-2 text-xs text-gray-500">{loc ? `Rider location updated ${fmtTime(loc.updated_at)}` : 'Waiting for rider location…'}</p>
            </Card>
          )}

          {o.rider_name && !isFinal(o.status) && (
            <Card className="flex items-center gap-4 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100"><Bike className="h-6 w-6 text-green-700" /></span>
              <div className="flex-1">
                <p className="font-semibold">{o.rider_name}</p>
                <p className="text-sm text-gray-500">Your VV Foods delivery partner</p>
              </div>
              {o.rider_phone && <a href={telHref(o.rider_phone)}><Button variant="success" size="sm"><Phone className="h-4 w-4" /> Call</Button></a>}
            </Card>
          )}

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Order status</h2>
              {eta && <p className="text-sm text-gray-600">Expected by <b>{fmtTime(eta)}</b></p>}
            </div>
            <StatusTimeline order={o} />
            {o.status === 'placed' && <Button variant="ghost" size="sm" className="mt-3 text-red-600" onClick={cancel}>Cancel order</Button>}
          </Card>

          {o.status === 'delivered' && <ReviewBox orderId={o.id} existing={data.review} onDone={reload} />}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-2 font-bold">Items</h2>
            {data.items.map((i) => (
              <div key={i.id} className="flex items-center gap-2 py-1 text-sm">
                <VegDot veg={i.is_veg} /><span className="flex-1">{i.name}{i.variant_name && ` · ${i.variant_name}`} × {i.qty}</span><span>{inr(i.line_total)}</span>
              </div>
            ))}
            {o.note && <p className="mt-2 rounded-lg bg-gray-50 p-2 text-xs text-gray-600">Note: {o.note}</p>}
            <div className="mt-3 border-t pt-3"><BillBreakdown q={{ ...o, gst_percent: settings?.gst_percent ?? 5 }} /></div>
            <p className="mt-2 text-xs text-gray-500">Payment: {o.payment_method === 'cod' ? 'Cash on delivery' : 'Online'} · {o.payment_status.replace('_', ' ')}</p>
          </Card>
          <Card className="p-5">
            <h2 className="mb-1 font-bold">Delivering to</h2>
            <p className="text-sm font-semibold">{o.address.label}</p>
            <p className="text-sm text-gray-600">{o.address.line}</p>
            {o.address.landmark && <p className="text-xs text-gray-500">Landmark: {o.address.landmark}</p>}
          </Card>
          {isFinal(o.status) && <Button block variant="outline" onClick={reorder}><RotateCcw className="h-4 w-4" /> Reorder</Button>}
          <p className="text-center text-xs text-gray-500">Need help? <Link to="/contact" className="underline">Contact VV Foods</Link></p>
        </div>
      </div>
    </div>
  );
}

function ReviewBox({ orderId, existing, onDone }: { orderId: string; existing: { rating: number; comment: string | null } | null; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  if (existing) {
    return (
      <Card className="p-5">
        <h2 className="font-bold">Your rating</h2>
        <div className="mt-1 flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-5 w-5 ${n <= existing.rating ? 'fill-saffron-400 text-saffron-400' : 'text-gray-300'}`} />)}</div>
        {existing.comment && <p className="mt-1 text-sm text-gray-600">“{existing.comment}”</p>}
      </Card>
    );
  }
  const submit = async () => {
    if (!rating) { toast.error('Tap a star to rate'); return; }
    setBusy(true);
    try { await api.submitReview(orderId, rating, comment.trim() || null); toast.success('Thanks for your feedback!'); onDone(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Card className="p-5">
      <h2 className="font-bold">How was your food?</h2>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)}>
            <Star className={`h-8 w-8 ${n <= rating ? 'fill-saffron-400 text-saffron-400' : 'text-gray-300'}`} />
          </button>
        ))}
      </div>
      <Textarea className="mt-3" placeholder="Tell us more (optional)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} aria-label="Comment" />
      <Button className="mt-3" onClick={submit} loading={busy}>Submit rating</Button>
    </Card>
  );
}
