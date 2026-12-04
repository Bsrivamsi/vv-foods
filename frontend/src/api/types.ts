import type {
  Address, CartLineInput, Category, Coupon, CustomerInfo, MenuItem, Order, OrderDetail, OrderItem, OrderStatus,
  PaymentMethod, Profile, Quote, RazorpayStart, RestaurantSettings, RiderInfo, RiderLocation, RiderStatus,
} from '../types/db';

export type Unsub = () => void;

export interface RegisterInput {
  full_name: string;
  email: string;
  phone: string;
  password: string;
}

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
}

export interface OrderInput {
  lines: CartLineInput[];
  address_id: string | null;
  coupon_code: string | null;
}

export type MenuItemInput = Omit<MenuItem, 'id' | 'variants'> & {
  id?: string;
  variants: { id?: string; name: string; price: number; sort: number; is_available: boolean }[];
};

export type RiderAction = 'accept' | 'decline' | 'picked_up' | 'out_for_delivery';

/**
 * The single data-access surface used by every screen.
 * Implemented by JavaApi (REST + Server-Sent Events against the Spring Boot backend).
 */
export interface Api {
  readonly mode: 'java';

  // ---- auth ----
  getUser(): Promise<AuthUser | null>;
  onAuthChange(cb: (u: AuthUser | null) => void): Unsub;
  /** Create a customer account (name, email, mobile, password) and sign in. */
  register(input: RegisterInput): Promise<void>;
  /** Sign in with email or mobile number + password (customers, staff and riders). */
  signIn(identifier: string, password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  signOut(): Promise<void>;
  getMyProfile(): Promise<Profile | null>;
  updateMyProfile(patch: { full_name?: string; phone?: string }): Promise<Profile>;

  // ---- catalog ----
  getSettings(): Promise<RestaurantSettings>;
  updateSettings(patch: Partial<RestaurantSettings>): Promise<RestaurantSettings>;
  listCategories(): Promise<Category[]>;
  saveCategory(c: Partial<Category> & { name: string }): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  listMenu(): Promise<MenuItem[]>;
  saveMenuItem(m: MenuItemInput): Promise<MenuItem>;
  patchMenuItem(id: string, patch: Partial<Pick<MenuItem, 'is_available' | 'is_bestseller' | 'is_veg'>>): Promise<void>;
  deleteMenuItem(id: string): Promise<void>;
  uploadImage(file: File): Promise<string>;
  listPublicCoupons(): Promise<Coupon[]>;

  // ---- customer ----
  listAddresses(): Promise<Address[]>;
  saveAddress(a: Partial<Address> & Pick<Address, 'label' | 'line' | 'lat' | 'lng'>): Promise<Address>;
  deleteAddress(id: string): Promise<void>;
  quoteOrder(input: OrderInput): Promise<Quote>;
  placeOrder(input: OrderInput & { payment_method: PaymentMethod; note: string | null }): Promise<string>;
  startOnlinePayment(orderId: string): Promise<RazorpayStart>;
  verifyOnlinePayment(p: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<void>;
  listMyOrders(): Promise<Order[]>;
  listMyOrderItems(orderIds: string[]): Promise<OrderItem[]>;
  getOrderDetail(id: string): Promise<OrderDetail>;
  cancelMyOrder(id: string, reason: string): Promise<void>;
  submitReview(orderId: string, rating: number, comment: string | null): Promise<void>;
  getRiderLocation(orderId: string): Promise<RiderLocation | null>;
  subscribeOrder(id: string, cb: () => void): Unsub;
  subscribeRiderLocation(orderId: string, cb: (l: RiderLocation) => void): Unsub;

  // ---- admin ----
  listOrders(opts: { since?: string; statuses?: OrderStatus[]; limit?: number }): Promise<Order[]>;
  listOrderItems(orderIds: string[]): Promise<OrderItem[]>;
  adminSetStatus(id: string, status: OrderStatus, reason?: string): Promise<void>;
  adminAssignRider(id: string, riderId: string): Promise<void>;
  subscribeAllOrders(cb: () => void): Unsub;
  listCoupons(): Promise<Coupon[]>;
  saveCoupon(c: Partial<Coupon> & Pick<Coupon, 'code' | 'type' | 'value'>): Promise<Coupon>;
  deleteCoupon(id: string): Promise<void>;
  listRiders(): Promise<RiderInfo[]>;
  createRider(input: { full_name: string; phone: string; email: string; password: string }): Promise<void>;
  setUserActive(id: string, active: boolean): Promise<void>;
  listCustomers(): Promise<CustomerInfo[]>;

  // ---- rider ----
  getMyRiderStatus(): Promise<RiderStatus | null>;
  setOnline(online: boolean): Promise<void>;
  listMyDeliveries(active: boolean): Promise<Order[]>;
  riderAction(id: string, action: RiderAction): Promise<void>;
  completeDelivery(id: string, otp: string): Promise<void>;
  pushLocation(lat: number, lng: number, orderId: string | null): Promise<void>;
  subscribeMyDeliveries(riderId: string, cb: () => void): Unsub;
}
