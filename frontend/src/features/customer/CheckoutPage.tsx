import clsx from 'clsx';
import { AlertCircle, Banknote, CreditCard, MapPin, Plus, Tag, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import type { Address, PaymentMethod, Quote } from '../../types/db';
import { useAsync, useDebounced } from '../../lib/hooks';
import { errMsg, inr } from '../../lib/format';
import { fieldErrors, profileSchema, toE164 } from '../../lib/validation';
import { Button, Card, EmptyState, Input, PageLoader, Spinner, Textarea, VegDot } from '../../components/ui';
import { AddressFormModal } from './AddressForm';
import { BillBreakdown } from './BillBreakdown';
import { payForOrder } from './payment';

export default function CheckoutPage() {
  const nav = useNavigate();
  const cart = useCart();
  const { offers, openNow } = useCatalog();
  const { profile, refreshProfile } = useAuth();
  const addresses = useAsync(() => api.listAddresses(), []);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('online');
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactErr, setContactErr] = useState<Record<string, string>>({});

  useEffect(() => { document.title = 'Checkout · VV Foods'; }, []);
  useEffect(() => { if (profile) { setName(profile.full_name ?? ''); setPhone(profile.phone ? profile.phone.replace(/^\+?91/, '') : ''); } }, [profile]);
  useEffect(() => {
    if (!addressId && addresses.data?.length) setAddressId((addresses.data.find((a) => a.is_default) ?? addresses.data[0]).id);
  }, [addresses.data, addressId]);

  const lines = useMemo(() => cart.lines.map(({ item_id, variant_id, qty }) => ({ item_id, variant_id, qty })), [cart.lines]);
  const key = useDebounced(JSON.stringify({ lines, addressId, coupon }), 350);

  useEffect(() => {
    if (!lines.length) { setQuote(null); return; }
    let alive = true;
    setQuoting(true);
    api.quoteOrder({ lines, address_id: addressId, coupon_code: coupon })
      .then((q) => { if (alive) setQuote(q); })
      .catch((e) => { if (alive) toast.error(errMsg(e)); })
      .finally(() => { if (alive) setQuoting(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (quote?.coupon_error && coupon) toast.error(quote.coupon_error, { id: 'coupon' });
    else if (quote?.coupon_code && coupon) toast.success(`${quote.coupon_code} applied — you save ${inr(quote.discount)}`, { id: 'coupon' });
  }, [quote?.coupon_error, quote?.coupon_code, quote?.discount, coupon]);

  const needContact = !profile?.full_name?.trim() || !profile?.phone;

  const place = async () => {
    if (!quote) return;
    if (needContact) {
      const p = profileSchema.safeParse({ full_name: name, phone });
      if (!p.success) { setContactErr(fieldErrors(p.error)); return; }
      try { await api.updateMyProfile({ full_name: p.data.full_name, phone: toE164(p.data.phone) }); await refreshProfile(); } catch (e) { toast.error(errMsg(e)); return; }
    }
    if (!addressId) { toast.error('Please add a delivery address'); return; }
    setPlacing(true);
    let orderId: string | null = null;
    try {
      orderId = await api.placeOrder({ lines, address_id: addressId, coupon_code: quote.coupon_code, payment_method: method, note: note.trim() || null });
      cart.clear();
      if (method === 'online') {
        try {
          await payForOrder(orderId);
          toast.success('Payment successful! Order placed.');
        } catch (e) {
          toast.error(`${errMsg(e)}. You can retry payment from the order page.`);
        }
      } else {
        toast.success('Order placed! Pay cash on delivery.');
      }
      nav(`/orders/${orderId}`, { replace: true });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPlacing(false);
    }
  };

  if (!cart.lines.length) {
    return <div className="mx-auto max-w-xl px-4 py-10"><Card><EmptyState title="Your cart is empty" body="Add dishes from the menu to check out." action={<Link to="/"><Button>Browse menu</Button></Link>} /></Card></div>;
  }

  const selected: Address | undefined = addresses.data?.find((a) => a.id === addressId);
  const blocking = quote && !quote.ok ? quote.errors : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold text-ink">Checkout</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {needContact && (
            <Card className="p-5">
              <h2 className="mb-3 font-bold">Your details</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={contactErr.full_name} autoComplete="name" />
                <Input label="Mobile number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={contactErr.phone} autoComplete="tel" hint="Our rider will call this number" />
              </div>
            </Card>
          )}

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold"><MapPin className="h-5 w-5 text-brand-700" /> Deliver to</h2>
              <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> New address</Button>
            </div>
            {addresses.loading ? <Spinner /> : !addresses.data?.length ? (
              <p className="text-sm text-gray-600">No saved address yet. <button className="font-semibold text-brand-700 underline" onClick={() => setAddOpen(true)}>Add one</button> to continue.</p>
            ) : (
              <div className="space-y-2" role="radiogroup" aria-label="Delivery address">
                {addresses.data.map((a) => (
                  <label key={a.id} className={clsx('flex cursor-pointer gap-3 rounded-xl border p-3', addressId === a.id ? 'border-brand-500 bg-brand-50' : 'border-gray-200')}>
                    <input type="radio" name="addr" className="mt-1 accent-brand-700" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                    <span><span className="block text-sm font-semibold">{a.label}</span><span className="block text-sm text-gray-600">{a.line}</span>
                      {a.landmark && <span className="block text-xs text-gray-500">Landmark: {a.landmark}</span>}</span>
                  </label>
                ))}
              </div>
            )}
            {selected && quote?.distance_km != null && <p className="mt-2 text-xs text-gray-500">{quote.distance_km} km from our kitchen</p>}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-bold">Your order</h2>
            {(quote?.lines.length ? quote.lines : []).map((l) => (
              <div key={`${l.item_id}:${l.variant_id}`} className="flex items-center gap-3 py-1.5 text-sm">
                <VegDot veg={l.is_veg} />
                <span className="flex-1">{l.name}{l.variant_name && <span className="text-gray-500"> · {l.variant_name}</span>} × {l.qty}</span>
                <span className="font-semibold">{inr(l.line_total)}</span>
              </div>
            ))}
            {!quote && <Spinner />}
            <Textarea className="mt-3" placeholder="Note for the kitchen (e.g. less spicy, no onion)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note for the kitchen" />
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-bold">Payment</h2>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
              {([['online', 'Pay online', 'UPI, cards, netbanking, wallets', CreditCard], ['cod', 'Cash on delivery', 'Pay cash or UPI to the rider', Banknote]] as const).map(([v, t, d, Icon]) => (
                <label key={v} className={clsx('flex cursor-pointer items-start gap-3 rounded-xl border p-3', method === v ? 'border-brand-500 bg-brand-50' : 'border-gray-200')}>
                  <input type="radio" name="pm" className="mt-1 accent-brand-700" checked={method === v} onChange={() => setMethod(v)} />
                  <Icon className="mt-0.5 h-5 w-5 text-brand-700" />
                  <span><span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-gray-500">{d}</span></span>
                </label>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><Tag className="h-5 w-5 text-saffron-600" /> Offers</h2>
            {coupon && quote?.coupon_code ? (
              <div className="flex items-center justify-between rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-sm">
                <span><b>{quote.coupon_code}</b> applied · saving {inr(quote.discount)}</span>
                <button onClick={() => { setCoupon(null); setCouponInput(''); }} aria-label="Remove coupon"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (couponInput.trim()) setCoupon(couponInput.trim().toUpperCase()); }}>
                <Input aria-label="Coupon code" placeholder="Enter coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} />
                <Button type="submit" variant="outline" disabled={!couponInput.trim()}>Apply</Button>
              </form>
            )}
            {quote?.coupon_error && coupon && <p className="mt-2 text-xs text-red-600">{quote.coupon_error}</p>}
            {!coupon && offers.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {offers.map((o) => (
                  <button key={o.id} onClick={() => { setCouponInput(o.code); setCoupon(o.code); }} className="rounded-full border border-dashed border-saffron-400 px-2.5 py-1 text-xs font-bold text-saffron-700 hover:bg-saffron-50" title={o.description}>{o.code}</button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center justify-between font-bold">Bill details {quoting && <Spinner className="h-4 w-4" />}</h2>
            {quote ? <BillBreakdown q={quote} /> : <PageLoader label="Calculating…" />}
            {blocking.length > 0 && (
              <div className="mt-3 space-y-1 rounded-xl bg-red-50 p-3 text-xs text-red-700" role="alert">
                {blocking.map((e) => <p key={e} className="flex gap-1"><AlertCircle className="h-3.5 w-3.5 shrink-0" /> {e}</p>)}
              </div>
            )}
            <Button block size="lg" className="mt-4" loading={placing}
              disabled={!quote || !quote.ok || quoting || !addressId || !openNow || (!!coupon && !!quote.coupon_error)}
              onClick={place}>
              {method === 'online' ? `Pay ${inr(quote?.grand_total ?? 0)}` : `Place order · ${inr(quote?.grand_total ?? 0)}`}
            </Button>
            <p className="mt-2 text-center text-[11px] text-gray-500">Prices include all charges shown. See our <Link to="/refund" className="underline">refund policy</Link>.</p>
          </Card>
        </div>
      </div>
      {addOpen && <AddressFormModal open onClose={() => setAddOpen(false)} onSaved={(a) => { setAddOpen(false); setAddressId(a.id); void addresses.reload(); }} />}
    </div>
  );
}
