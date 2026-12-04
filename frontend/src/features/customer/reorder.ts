import type { MenuItem, OrderItem } from '../../types/db';

/** Map past order lines onto today's menu, dropping items that no longer exist or are sold out. */
export function reorderLines(items: OrderItem[], menu: MenuItem[]) {
  const ok: { item_id: string; variant_id: string | null; qty: number }[] = [];
  let skipped = 0;
  for (const i of items) {
    const m = menu.find((x) => x.id === i.item_id);
    const variantOk = !i.variant_id || m?.variants.some((v) => v.id === i.variant_id && v.is_available);
    if (m && m.is_available && variantOk) ok.push({ item_id: m.id, variant_id: i.variant_id, qty: i.qty });
    else skipped++;
  }
  return { lines: ok, skipped };
}
