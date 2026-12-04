import type { Quote } from '../../types/db';
import { inr } from '../../lib/format';

export function BillBreakdown({ q, compact }: { q: Pick<Quote, 'items_total' | 'discount' | 'packaging_fee' | 'delivery_fee' | 'tax' | 'gst_percent' | 'grand_total' | 'coupon_code'>; compact?: boolean }) {
  const Row = ({ label, value, className }: { label: string; value: string; className?: string }) => (
    <div className={`flex justify-between text-sm ${className ?? 'text-gray-700'}`}><span>{label}</span><span>{value}</span></div>
  );
  return (
    <div className="space-y-1.5">
      <Row label="Item total" value={inr(q.items_total)} />
      {q.discount > 0 && <Row label={`Discount${q.coupon_code ? ` (${q.coupon_code})` : ''}`} value={`− ${inr(q.discount)}`} className="font-semibold text-green-700" />}
      <Row label="Packaging charges" value={inr(q.packaging_fee)} />
      <Row label="Delivery fee" value={q.delivery_fee === 0 && q.items_total > 0 ? 'FREE' : inr(q.delivery_fee)} className={q.delivery_fee === 0 && q.items_total > 0 ? 'text-green-700' : undefined} />
      <Row label={`GST (${q.gst_percent}%)`} value={inr(q.tax)} />
      <div className={`flex justify-between border-t border-dashed pt-2 font-bold text-gray-900 ${compact ? 'text-base' : 'text-lg'}`}>
        <span>{compact ? 'Estimated total' : 'To pay'}</span><span>{inr(q.grand_total)}</span>
      </div>
    </div>
  );
}
