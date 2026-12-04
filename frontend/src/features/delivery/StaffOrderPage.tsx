import clsx from 'clsx';
import { Search, ShoppingBag, Store } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import type { Quote } from '../../types/db';
import { errMsg, hoursLabel, inr } from '../../lib/format';
import { useDebounced } from '../../lib/hooks';
import { Button, Card, EmptyState, ErrorState, Modal, PageLoader, QtyStepper, Spinner, Textarea, Toggle, VegDot } from '../../components/ui';
import { MenuItemCard } from '../customer/MenuItemCard';

/**
 * Staff food for delivery partners: browse the same menu as customers and order for yourself.
 * Takeaway only: collect it at the counter and pay there. No delivery or packaging fee; GST as per settings.
 */
export default function StaffOrderPage() {
  const { settings, categories, menu, loading, error, reload, openNow } = useCatalog();
  const cart = useCart();
  const [q, setQ] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { document.title = 'Staff food · VV Delivery'; }, []);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return menu.filter((m) => (!vegOnly || m.is_veg) && (!cat || m.category_id === cat)
      && (!term || m.name.toLowerCase().includes(term) || m.description.toLowerCase().includes(term)));
  }, [menu, q, vegOnly, cat]);
  const cats = categories.filter((c) => c.is_active && menu.some((m) => m.category_id === c.id));

  if (loading) return <PageLoader label="Loading menu…" />;
  if (error || !settings) return <ErrorState message={error ?? 'Could not load the menu'} onRetry={reload} />;

  return (
    <div className="space-y-3 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold">Staff food</h1>
          <p className="text-xs text-gray-500">Order your meal from the kitchen · <b>takeaway only</b> · pay at the counter · no delivery or packaging fee</p>
        </div>
        <Link to="/delivery/staff-orders" className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-bold text-brand-700 ring-1 ring-gray-200">My staff orders →</Link>
      </div>
      {!openNow && (
        <Card className="flex items-center gap-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><Store className="h-4 w-4 shrink-0" /> The kitchen is closed right now ({hoursLabel(settings)}). You can order when it opens.</Card>
      )}
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" aria-label="Search dishes" className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm" />
      </label>
      <div className="flex items-center justify-between gap-2">
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1">
          <button onClick={() => setCat(null)} className={clsx('whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold', !cat ? 'bg-brand-500 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200')}>All</button>
          {cats.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={clsx('whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold', cat === c.id ? 'bg-brand-500 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200')}>{c.name}</button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-green-700"><Toggle size="sm" checked={vegOnly} onChange={setVegOnly} label="Veg only" /> Veg</label>
      </div>
      {!list.length ? <Card><EmptyState title="No dishes found" /></Card> : (
        <div className="grid gap-3">
          {list.map((m) => <MenuItemCard key={m.id} item={m} disabled={!openNow} />)}
        </div>
      )}

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-[60px] z-20 mx-auto max-w-md px-4">
          <button onClick={() => setOpen(true)} className="flex w-full items-center justify-between rounded-2xl bg-brand-600 px-4 py-3 font-bold text-white shadow-lg shadow-brand-600/30">
            <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" /> {cart.count} item{cart.count > 1 ? 's' : ''} · {inr(cart.subtotal)}</span>
            <span>View order →</span>
          </button>
        </div>
      )}
      {open && <StaffCart onClose={() => setOpen(false)} />}
    </div>
  );
}

function StaffCart({ onClose }: { onClose: () => void }) {
  const cart = useCart();
  const nav = useNavigate();
  const { openNow } = useCatalog();
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [qErr, setQErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lines = useDebounced(cart.lines, 300);

  useEffect(() => {
    if (!lines.length) { setQuote(null); return; }
    let alive = true;
    api.quoteStaffOrder(lines.map(({ item_id, variant_id, qty }) => ({ item_id, variant_id, qty })))
      .then((r) => { if (alive) { setQuote(r); setQErr(null); } })
      .catch((e) => { if (alive) setQErr(errMsg(e)); });
    return () => { alive = false; };
  }, [lines]);

  const place = async () => {
    setBusy(true);
    try {
      await api.placeStaffOrder(cart.lines.map(({ item_id, variant_id, qty }) => ({ item_id, variant_id, qty })), note.trim() || null);
      cart.clear();
      toast.success('Staff order placed. We’ll tell you when it’s ready at the counter.', { duration: 5000 });
      onClose();
      nav('/delivery/staff-orders');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const problems = quote?.errors ?? [];
  return (
    <Modal open onClose={onClose} title="Your staff order"
      footer={<Button block size="lg" loading={busy} disabled={!cart.count || !quote?.ok || !openNow} onClick={place}>
        Place takeaway order{quote?.ok ? ` · ${inr(quote.grand_total)}` : ''}
      </Button>}>
      {!cart.count ? <EmptyState title="Your order is empty" /> : (
        <div className="space-y-4">
          <div className="space-y-2">
            {cart.view.map((l) => (
              <div key={l.key} className="flex items-center gap-2 text-sm">
                <VegDot veg={l.isVeg} />
                <span className={clsx('flex-1', !l.available && 'text-red-600 line-through')}>{l.name}{l.variantName && ` · ${l.variantName}`}</span>
                <QtyStepper size="sm" qty={l.qty} onInc={() => cart.setQty(l.key, l.qty + 1)} onDec={() => cart.setQty(l.key, l.qty - 1)} />
                <span className="w-16 text-right font-semibold">{inr(l.price * l.qty)}</span>
              </div>
            ))}
          </div>
          <Textarea label="Note for the kitchen (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. less spicy" />
          <div className="rounded-xl bg-gray-50 p-3 text-sm">
            {!quote && !qErr ? <Spinner className="mx-auto h-5 w-5" /> : qErr ? <p className="text-red-600">{qErr}</p> : quote && (
              <div className="space-y-1">
                <div className="flex justify-between"><span>Item total</span><span>{inr(quote.items_total)}</span></div>
                <div className="flex justify-between text-green-700"><span>Delivery & packaging</span><span>None (takeaway)</span></div>
                <div className="flex justify-between"><span>GST ({quote.gst_percent}%)</span><span>{inr(quote.tax)}</span></div>
                <div className="flex justify-between border-t border-dashed pt-1.5 text-base font-bold"><span>Pay at counter</span><span>{inr(quote.grand_total)}</span></div>
              </div>
            )}
          </div>
          {problems.map((p) => <p key={p} className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{p}</p>)}
          <p className="text-xs text-gray-500">Takeaway only: collect it at the counter and pay in cash/UPI there. It won’t count towards your delivery earnings.</p>
        </div>
      )}
    </Modal>
  );
}
