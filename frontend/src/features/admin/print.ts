import type { Order, OrderItem, RestaurantSettings } from '../../types/db';
import { fmtDateTime, inr } from '../../lib/format';

const esc = (s: string | null | undefined) => (s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function open(html: string, title: string) {
  const w = window.open('', '_blank', 'width=400,height=640');
  if (!w) { alert('Allow pop-ups to print'); return; }
  w.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    body{font-family:ui-monospace,Menlo,Consolas,monospace;width:72mm;margin:0 auto;padding:8px;font-size:12px;color:#000}
    h1{font-size:16px;text-align:center;margin:4px 0} .c{text-align:center} .r{text-align:right}
    table{width:100%;border-collapse:collapse} td{padding:2px 0;vertical-align:top} hr{border:0;border-top:1px dashed #000;margin:6px 0}
    .big{font-size:14px;font-weight:bold} @page{size:80mm auto;margin:4mm}
  </style></head><body>${html}<script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300)}</script></body></html>`);
  w.document.close();
}

/** Kitchen Order Ticket: items + notes, no prices. */
export function printKOT(o: Order, items: OrderItem[]) {
  open(`
    <h1>KOT · #${o.order_no}</h1>
    <p class="c">${fmtDateTime(o.placed_at ?? o.created_at)}</p><hr/>
    <table>${items.map((i) => `<tr><td class="big">${i.qty} ×</td><td class="big">${esc(i.name)}${i.variant_name ? ` (${esc(i.variant_name)})` : ''} ${i.is_veg ? '[V]' : '[NV]'}</td></tr>`).join('')}</table>
    <hr/>${o.note ? `<p><b>NOTE:</b> ${esc(o.note)}</p><hr/>` : ''}
    <p>${o.order_type === 'takeaway' ? `STAFF TAKEAWAY · ${esc(o.contact_name)} · PAY AT COUNTER` : `Delivery · ${o.payment_method === 'cod' ? 'COD' : 'PAID ONLINE'}`}</p>`, `KOT ${o.order_no}`);
}

/** Customer bill / tax invoice (simplified). */
export function printBill(o: Order, items: OrderItem[], s: RestaurantSettings | null) {
  const row = (l: string, v: string) => `<tr><td>${l}</td><td class="r">${v}</td></tr>`;
  open(`
    <h1>${esc(s?.restaurant_name ?? 'VV Foods')}</h1>
    <p class="c">${esc(s?.address)}<br/>${esc(s?.phone)}${s?.gstin ? `<br/>GSTIN: ${esc(s.gstin)}` : ''}${s?.fssai_no ? `<br/>FSSAI: ${esc(s.fssai_no)}` : ''}</p><hr/>
    <p>Bill #${o.order_no} · ${fmtDateTime(o.created_at)}<br/>${esc(o.contact_name)} · ${esc(o.contact_phone)}<br/>${esc(o.address.line)}</p><hr/>
    <table>${items.map((i) => row(`${i.qty} × ${esc(i.name)}${i.variant_name ? ` (${esc(i.variant_name)})` : ''}`, inr(i.line_total))).join('')}</table><hr/>
    <table>
      ${row('Item total', inr(o.items_total))}
      ${o.discount ? row(`Discount ${esc(o.coupon_code)}`, '-' + inr(o.discount)) : ''}
      ${row('Packaging', inr(o.packaging_fee))}
      ${row('Delivery', inr(o.delivery_fee))}
      ${row(`GST (CGST ${(Number(s?.gst_percent ?? 5) / 2).toFixed(1)}% + SGST ${(Number(s?.gst_percent ?? 5) / 2).toFixed(1)}%)`, inr(o.tax))}
      <tr><td class="big">TOTAL</td><td class="r big">${inr(o.grand_total)}</td></tr>
    </table><hr/>
    <p class="c">${o.order_type === 'takeaway' ? 'Staff takeaway · pay at counter' : o.payment_method === 'cod' ? 'Cash on delivery' : 'Paid online'} · ${o.payment_status.toUpperCase()}</p>
    <p class="c">Thank you for ordering from VV Foods!</p>`, `Bill ${o.order_no}`);
}
