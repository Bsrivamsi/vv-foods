import { ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { computeQuote } from '../../lib/pricing';
import { inr } from '../../lib/format';
import { Button, EmptyState, QtyStepper, VegDot } from '../../components/ui';
import { BillBreakdown } from './BillBreakdown';

export function CartDrawer() {
  const cart = useCart();
  const { settings, menu, categories, openNow } = useCatalog();
  const nav = useNavigate();

  useEffect(() => {
    if (!cart.isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cart.close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cart]);

  const preview = useMemo(() => {
    if (!settings) return null;
    const avail = cart.view.filter((l) => l.available);
    return computeQuote({ settings, menu, categories, lines: avail.map(({ item_id, variant_id, qty }) => ({ item_id, variant_id, qty })) });
  }, [settings, menu, categories, cart.view]);

  if (!cart.isOpen) return null;
  const unavailable = cart.view.filter((l) => !l.available);
  const belowMin = settings && cart.subtotal > 0 && cart.subtotal < settings.min_order;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onMouseDown={(e) => { if (e.target === e.currentTarget) cart.close(); }}>
      <aside role="dialog" aria-modal="true" aria-label="Your cart" className="flex h-full w-full max-w-md flex-col bg-cream shadow-2xl">
        <div className="flex items-center justify-between border-b bg-white px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShoppingBag className="h-5 w-5 text-brand-700" /> Your cart</h2>
          <button onClick={cart.close} className="rounded-full p-1.5 hover:bg-gray-100" aria-label="Close cart"><X className="h-5 w-5" /></button>
        </div>
        {cart.count === 0 ? (
          <EmptyState icon={<ShoppingBag className="h-14 w-14" />} title="Your cart is empty" body="Add some biryani, kebabs or a sweet Double ka Meetha to get started."
            action={<Button onClick={cart.close}>Browse menu</Button>} />
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-2xl bg-white p-4 shadow-card">
                {cart.view.map((l) => (
                  <div key={l.key} className="flex items-start gap-3 border-b border-dashed py-3 first:pt-0 last:border-0 last:pb-0">
                    <VegDot veg={l.isVeg} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900">{l.name}</p>
                      {l.variantName && <p className="text-xs text-gray-500">{l.variantName}</p>}
                      {!l.available && <p className="text-xs font-semibold text-red-600">Currently unavailable — remove to continue</p>}
                      <p className="mt-0.5 text-xs text-gray-500">{inr(l.price)} each</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {l.available ? <QtyStepper size="sm" qty={l.qty} onInc={() => cart.setQty(l.key, l.qty + 1)} onDec={() => cart.setQty(l.key, l.qty - 1)} />
                        : <button onClick={() => cart.setQty(l.key, 0)} className="text-xs font-semibold text-red-600">Remove</button>}
                      <span className="text-sm font-semibold">{inr(l.price * l.qty)}</span>
                    </div>
                  </div>
                ))}
              </div>
              {preview && (
                <div className="rounded-2xl bg-white p-4 shadow-card">
                  <p className="mb-2 text-sm font-bold text-gray-900">Bill estimate</p>
                  <BillBreakdown q={preview} compact />
                  <p className="mt-2 text-xs text-gray-500">Apply coupons and confirm your address at checkout. Final amount is calculated by our server.</p>
                </div>
              )}
              <button onClick={() => { if (confirm('Remove all items from your cart?')) cart.clear(); }} className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-red-600">
                <Trash2 className="h-3.5 w-3.5" /> Clear cart
              </button>
            </div>
            <div className="border-t bg-white p-4 pb-safe">
              {belowMin && <p className="mb-2 text-center text-xs font-semibold text-amber-700">Add {inr(settings!.min_order - cart.subtotal)} more to reach the minimum order of {inr(settings!.min_order)}</p>}
              {!openNow && <p className="mb-2 text-center text-xs font-semibold text-red-600">We're closed right now — checkout opens during business hours.</p>}
              <Button block size="lg" disabled={!openNow || !!belowMin || unavailable.length > 0} onClick={() => { cart.close(); nav('/checkout'); }}>
                Proceed to checkout · {inr(preview?.grand_total ?? cart.subtotal)}
              </Button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
