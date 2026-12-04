import { ChevronRight, Package, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { useAsync } from '../../lib/hooks';
import { fmtDateTime, inr, isFinal } from '../../lib/format';
import { Button, Card, EmptyState, ErrorState, PageLoader, StatusBadge } from '../../components/ui';
import { reorderLines } from './reorder';
import { deliveredInMinutes } from '../../lib/timing';

export default function OrdersPage() {
  const { data, loading, error, reload } = useAsync(async () => {
    const orders = await api.listMyOrders();
    const items = await api.listMyOrderItems(orders.map((o) => o.id));
    return { orders, items };
  }, []);
  const cart = useCart();
  const { menu } = useCatalog();
  useEffect(() => { document.title = 'My orders · VV Foods'; }, []);

  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorState message={error ?? 'Failed to load'} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold text-ink">My orders</h1>
      {!data.orders.length ? (
        <Card className="mt-6"><EmptyState icon={<Package className="h-12 w-12" />} title="No orders yet" body="Your first biryani is a few taps away." action={<Link to="/"><Button>Order now</Button></Link>} /></Card>
      ) : (
        <div className="mt-6 space-y-3">
          {data.orders.map((o) => {
            const its = data.items.filter((i) => i.order_id === o.id);
            return (
              <Card key={o.id} className="p-4">
                <Link to={`/orders/${o.id}`} className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><p className="font-bold">#{o.order_no}</p><StatusBadge status={o.status} takeaway={o.order_type === 'takeaway'} /></div>
                    <p className="mt-1 line-clamp-2 text-sm text-gray-600">{its.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
                    <p className="mt-1 text-xs text-gray-500">{fmtDateTime(o.created_at)} · {inr(o.grand_total)}
                      {deliveredInMinutes(o) != null && <span className="ml-1 font-semibold text-green-700">· {o.order_type === 'takeaway' ? 'Collected' : 'Delivered'} in {deliveredInMinutes(o)} min</span>}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-gray-400" />
                </Link>
                {isFinal(o.status) && (
                  <div className="mt-3 flex justify-end border-t pt-3">
                    <Button size="sm" variant="outline" onClick={() => {
                      const { lines, skipped } = reorderLines(its, menu);
                      if (!lines.length) { toast.error('These items are not available right now'); return; }
                      cart.replace(lines);
                      if (skipped) toast(`${skipped} item(s) unavailable, skipped`);
                      cart.open();
                    }}><RotateCcw className="h-4 w-4" /> Reorder</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
