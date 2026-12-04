// JSON shapes returned by the Spring Boot API (snake_case, see backend/src/main/java/com/vvfoods/model).

export type UserRole = 'customer' | 'admin' | 'delivery';
export type OrderStatus =
  | 'payment_pending' | 'placed' | 'accepted' | 'preparing' | 'ready' | 'assigned'
  | 'picked_up' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'rejected';
export type PaymentMethod = 'cod' | 'online';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refund_pending' | 'refunded';
export type CouponType = 'percent' | 'flat';

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  line: string;
  landmark: string | null;
  lat: number;
  lng: number;
  is_default: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  sort: number;
  image: string | null;
  is_active: boolean;
}

export interface ItemVariant {
  id: string;
  item_id: string;
  name: string;
  price: number;
  sort: number;
  is_available: boolean;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  is_veg: boolean;
  spice_level: number;
  image_url: string | null;
  is_available: boolean;
  is_bestseller: boolean;
  prep_minutes: number;
  sort: number;
  variants: ItemVariant[];
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  min_order: number;
  max_discount: number | null;
  valid_from: string | null;
  valid_to: string | null;
  usage_limit: number | null;
  per_user_limit: number | null;
  first_order_only: boolean;
  is_public: boolean;
  active: boolean;
}

export interface RestaurantSettings {
  id: number;
  restaurant_name: string;
  is_open: boolean;
  open_time: string; // HH:MM[:SS] IST
  close_time: string;
  delivery_fee: number;
  free_delivery_above: number;
  min_order: number;
  delivery_radius_km: number;
  lat: number;
  lng: number;
  gst_percent: number;
  packaging_fee: number;
  rider_fee_per_delivery: number;
  phone: string | null;
  email: string | null;
  address: string | null;
  fssai_no: string | null;
  gstin: string | null;
}

export interface AddressSnapshot {
  label: string;
  line: string;
  landmark: string | null;
  lat: number;
  lng: number;
}

export interface Order {
  id: string;
  order_no: number;
  customer_id: string;
  contact_name: string;
  contact_phone: string;
  address: AddressSnapshot;
  distance_km: number | null;
  items_total: number;
  discount: number;
  coupon_code: string | null;
  packaging_fee: number;
  delivery_fee: number;
  tax: number;
  grand_total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  note: string | null;
  status: OrderStatus;
  rider_id: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  rider_accepted_at: string | null;
  rider_fee: number;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  placed_at: string | null;
  accepted_at: string | null;
  preparing_at: string | null;
  ready_at: string | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  out_for_delivery_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  rejected_at: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_id: string | null;
  variant_id: string | null;
  name: string;
  variant_name: string | null;
  price: number;
  qty: number;
  is_veg: boolean;
  line_total: number;
}

export interface StatusHistory {
  id: number;
  order_id: string;
  status: OrderStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface RiderStatus {
  rider_id: string;
  is_online: boolean;
  last_seen_at: string;
}

export interface RiderLocation {
  rider_id: string;
  order_id: string | null;
  lat: number;
  lng: number;
  heading: number | null;
  updated_at: string;
}

export interface Review {
  id: string;
  order_id: string;
  customer_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

// ---------- Composite / RPC shapes ----------
export interface CartLineInput {
  item_id: string;
  variant_id: string | null;
  qty: number;
}

export interface QuoteLine extends CartLineInput {
  name: string;
  variant_name: string | null;
  price: number;
  is_veg: boolean;
  line_total: number;
}

export interface Quote {
  ok: boolean;
  errors: string[];
  coupon_error: string | null;
  coupon_code: string | null;
  lines: QuoteLine[];
  items_total: number;
  discount: number;
  packaging_fee: number;
  delivery_fee: number;
  tax: number;
  gst_percent: number;
  grand_total: number;
  distance_km: number | null;
  is_open: boolean;
}

export interface OrderDetail {
  order: Order;
  items: OrderItem[];
  history: StatusHistory[];
  otp: string | null; // null for riders (RLS)
  review: Review | null;
}

export interface RiderInfo {
  profile: Profile;
  status: RiderStatus | null;
  activeOrders: number;
  deliveredToday: number;
}

export interface CustomerInfo {
  profile: Profile;
  orders: number;
  spent: number;
  lastOrderAt: string | null;
}

export interface RazorpayStart {
  key_id: string;
  razorpay_order_id: string;
  amount: number;
  currency: 'INR';
  order_no: number;
  name: string;
  phone: string;
  email: string | null;
  demo?: boolean;
}
