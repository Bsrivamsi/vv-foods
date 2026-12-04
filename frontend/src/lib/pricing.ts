// Mirror of OrderService.quote() in the Java backend. Used only for the cart preview; the server always recomputes.
// The real server always recomputes; never trust these numbers for charging.
import type { Address, CartLineInput, Category, Coupon, MenuItem, Order, Quote, QuoteLine, RestaurantSettings } from '../types/db';
import { distanceKm } from './geo';

const r2 = (n: number) => Math.round(n * 100) / 100;

export function isOpenNow(s: Pick<RestaurantSettings, 'is_open' | 'open_time' | 'close_time'>, now = new Date()): boolean {
  if (!s.is_open) return false;
  const t = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false, hour: '2-digit', minute: '2-digit' });
  const o = s.open_time.slice(0, 5);
  const c = s.close_time.slice(0, 5);
  if (o === c) return true;
  if (o < c) return t >= o && t < c;
  return t >= o || t < c;
}

export interface QuoteContext {
  settings: RestaurantSettings;
  menu: MenuItem[];
  categories: Category[];
  lines: CartLineInput[];
  address?: Pick<Address, 'lat' | 'lng'> | null;
  coupon?: Coupon | null;
  couponCode?: string | null;
  /** Orders of this customer (for per-user / first-order coupon rules). */
  myOrders?: Order[];
  /** All orders using the coupon (for usage_limit). */
  couponUses?: number;
  now?: Date;
}

export function computeQuote(ctx: QuoteContext): Quote {
  const s = ctx.settings;
  const errors: string[] = [];
  const open = isOpenNow(s, ctx.now);
  if (!open) errors.push('VV Foods is closed right now. Please order during opening hours.');

  const lines: QuoteLine[] = [];
  let items = 0;
  if (!ctx.lines.length) errors.push('Your cart is empty.');
  for (const l of ctx.lines) {
    const mi = ctx.menu.find((m) => m.id === l.item_id);
    if (!mi) { errors.push('An item in your cart is no longer on the menu.'); continue; }
    const cat = ctx.categories.find((c) => c.id === mi.category_id);
    if (!mi.is_available || !cat?.is_active) { errors.push(`${mi.name} is currently unavailable.`); continue; }
    if (l.qty < 1 || l.qty > 50) { errors.push('Quantity must be between 1 and 50.'); continue; }
    let price = Number(mi.price);
    let vname: string | null = null;
    if (l.variant_id) {
      const v = mi.variants.find((x) => x.id === l.variant_id);
      if (!v || !v.is_available) { errors.push(`The selected option for ${mi.name} is unavailable.`); continue; }
      price = Number(v.price); vname = v.name;
    } else if (mi.variants.some((v) => v.is_available)) {
      errors.push(`Please choose an option for ${mi.name}.`); continue;
    }
    lines.push({ ...l, name: mi.name, variant_name: vname, price, is_veg: mi.is_veg, line_total: r2(price * l.qty) });
    items = r2(items + price * l.qty);
  }
  if (items > 0 && items < s.min_order) errors.push(`Minimum order is ₹${s.min_order}. Add ₹${r2(s.min_order - items)} more.`);

  let dist: number | null = null;
  if (ctx.address) {
    dist = distanceKm({ lat: s.lat, lng: s.lng }, ctx.address);
    if (dist > s.delivery_radius_km) errors.push(`Sorry, this address is ${dist.toFixed(1)} km away. We deliver within ${s.delivery_radius_km} km.`);
  }

  let discount = 0;
  let couponError: string | null = null;
  let couponCode: string | null = null;
  const code = ctx.couponCode?.trim();
  if (code) {
    const c = ctx.coupon;
    const now = ctx.now ?? new Date();
    const mine = (ctx.myOrders ?? []).filter((o) => !['cancelled', 'rejected', 'payment_pending'].includes(o.status));
    if (!c || !c.active) couponError = 'Invalid coupon code.';
    else if (c.valid_from && now < new Date(c.valid_from)) couponError = 'This coupon is not active yet.';
    else if (c.valid_to && now > new Date(c.valid_to)) couponError = 'This coupon has expired.';
    else if (items < c.min_order) couponError = `Add items worth ₹${r2(c.min_order - items)} more to use ${c.code}.`;
    else if (c.usage_limit != null && (ctx.couponUses ?? 0) >= c.usage_limit) couponError = 'This coupon has been fully redeemed.';
    else if (c.per_user_limit != null && mine.filter((o) => o.coupon_code?.toUpperCase() === c.code.toUpperCase()).length >= c.per_user_limit) couponError = 'You have already used this coupon.';
    else if (c.first_order_only && mine.length > 0) couponError = 'This coupon is valid on your first order only.';
    else {
      discount = c.type === 'flat' ? Number(c.value) : r2((items * Number(c.value)) / 100);
      if (c.type === 'percent' && c.max_discount != null) discount = Math.min(discount, Number(c.max_discount));
      discount = Math.min(discount, items);
      couponCode = c.code;
    }
  }

  const pack = items > 0 ? Number(s.packaging_fee) : 0;
  const delivery = items > 0 ? (items >= s.free_delivery_above ? 0 : Number(s.delivery_fee)) : 0;
  const tax = r2(((items - discount + pack) * Number(s.gst_percent)) / 100);
  const total = r2(items - discount + pack + delivery + tax);

  return {
    ok: errors.length === 0,
    errors,
    coupon_error: couponError,
    coupon_code: couponCode,
    lines,
    items_total: items,
    discount,
    packaging_fee: pack,
    delivery_fee: delivery,
    tax,
    gst_percent: Number(s.gst_percent),
    grand_total: total,
    distance_km: dist == null ? null : r2(dist),
    is_open: open,
  };
}
