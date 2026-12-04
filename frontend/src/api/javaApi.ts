// REST client for the VV Foods Spring Boot API.
// Auth: per-tab JWT in sessionStorage, sent as "Authorization: Bearer …".
// Live updates: one Server-Sent Events stream (/api/events) shared by every subscriber.
import type {
  Address, CartLineInput, Category, Coupon, CustomerInfo, MenuItem, Order, OrderDetail, OrderItem, OrderStatus, Profile, Quote,
  RazorpayStart, RestaurantSettings, RiderEarningsReport, RiderInfo, RiderLocation, RiderStatus,
} from '../types/db';
import type { Api, AuthUser, MenuItemInput, OrderInput, RegisterInput, RiderAction, Unsub } from './types';
import { API_URL } from '../lib/env';

const TOKEN_KEY = 'vv-token';
const PROFILE_KEY = 'vv-profile';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type EventName = 'order' | 'rider_location' | 'rider_status';
type Listener = (data: any) => void;

export class JavaApi implements Api {
  readonly mode = 'java' as const;
  private token: string | null = sessionStorage.getItem(TOKEN_KEY);
  private cached: Profile | null = (() => { try { return JSON.parse(sessionStorage.getItem(PROFILE_KEY) || 'null'); } catch { return null; } })();
  private authListeners = new Set<(u: AuthUser | null) => void>();
  private listeners: Record<EventName, Set<Listener>> = { order: new Set(), rider_location: new Set(), rider_status: new Set() };
  private es: EventSource | null = null;
  private esRetry: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_KEY);
  }

  // ------------------------------------------------------------------ http
  private async req<T>(method: string, path: string, body?: unknown, opts: { form?: FormData; auth?: boolean } = {}): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.token && opts.auth !== false) headers.Authorization = `Bearer ${this.token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api${path}`, {
        method, headers, body: opts.form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      });
    } catch {
      throw new ApiError('Cannot reach the VV Foods server. Check your internet connection and try again.', 0);
    }
    if (res.status === 401 && this.token && opts.auth !== false) {
      this.setSession(null, null);
      throw new ApiError('Your session expired. Please sign in again.', 401);
    }
    const text = await res.text();
    const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
    if (!res.ok) throw new ApiError((data && typeof data === 'object' && data.error) || `Request failed (${res.status})`, res.status);
    return data as T;
  }
  private get = <T,>(p: string) => this.req<T>('GET', p);
  private post = <T,>(p: string, b?: unknown) => this.req<T>('POST', p, b ?? {});

  private setSession(token: string | null, profile: Profile | null) {
    this.token = token;
    this.cached = profile;
    if (token) sessionStorage.setItem(TOKEN_KEY, token); else sessionStorage.removeItem(TOKEN_KEY);
    if (profile) sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); else sessionStorage.removeItem(PROFILE_KEY);
    this.restartStream();
    this.emitAuth(profile ? toAuthUser(profile) : null);
  }
  private emitAuth(u: AuthUser | null) { this.authListeners.forEach((l) => l(u)); }

  // ------------------------------------------------------------------ live updates (SSE)
  private on(name: EventName, cb: Listener): Unsub {
    this.listeners[name].add(cb);
    this.ensureStream();
    return () => { this.listeners[name].delete(cb); };
  }
  private ensureStream() {
    if (this.es || !this.token || typeof EventSource === 'undefined') return;
    const es = new EventSource(`${API_URL}/api/events?access_token=${encodeURIComponent(this.token)}`);
    (['order', 'rider_location', 'rider_status'] as EventName[]).forEach((name) => {
      es.addEventListener(name, (e) => {
        let data: any = null;
        try { data = JSON.parse((e as MessageEvent).data); } catch { /* ignore */ }
        this.listeners[name].forEach((l) => l(data));
      });
    });
    // after a reconnect, tell everyone to refetch in case events were missed
    es.addEventListener('ready', () => this.listeners.order.forEach((l) => l(null)));
    es.onerror = () => {
      es.close();
      this.es = null;
      if (this.esRetry) clearTimeout(this.esRetry);
      this.esRetry = setTimeout(() => this.ensureStream(), 4000);
    };
    this.es = es;
  }
  private restartStream() {
    this.es?.close();
    this.es = null;
    if (this.token) this.ensureStream();
  }

  // ------------------------------------------------------------------ auth
  async getUser() {
    if (!this.token) return null;
    if (this.cached) return toAuthUser(this.cached);
    const p = await this.getMyProfile().catch(() => null);
    return p ? toAuthUser(p) : null;
  }
  onAuthChange(cb: (u: AuthUser | null) => void): Unsub {
    this.authListeners.add(cb);
    return () => { this.authListeners.delete(cb); };
  }
  async register(input: RegisterInput) {
    const r = await this.req<{ token: string; profile: Profile }>('POST', '/auth/register', input, { auth: false });
    this.setSession(r.token, r.profile);
  }
  async signIn(identifier: string, password: string) {
    const r = await this.req<{ token: string; profile: Profile }>('POST', '/auth/login', { identifier, password }, { auth: false });
    this.setSession(r.token, r.profile);
  }
  async changePassword(currentPassword: string, newPassword: string) {
    const r = await this.post<{ token: string; profile: Profile }>('/me/password', { current_password: currentPassword, new_password: newPassword });
    if (r?.token) this.setSession(r.token, r.profile);
  }
  async requestPasswordReset(identifier: string) {
    return (await this.req<{ message: string }>('POST', '/auth/forgot', { identifier }, { auth: false })).message;
  }
  async resetPassword(identifier: string, code: string, newPassword: string) {
    return (await this.req<{ message: string }>('POST', '/auth/reset', { identifier, code, new_password: newPassword }, { auth: false })).message;
  }
  async signOut() { this.setSession(null, null); }
  async getMyProfile() {
    if (!this.token) return null;
    const p = await this.get<Profile>('/me');
    this.cached = p;
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    return p;
  }
  async updateMyProfile(patch: { full_name?: string; phone?: string }) {
    const p = await this.req<Profile>('PATCH', '/me', patch);
    this.cached = p;
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    return p;
  }

  // ------------------------------------------------------------------ catalog
  getSettings() { return this.get<RestaurantSettings>('/settings'); }
  updateSettings(patch: Partial<RestaurantSettings>) { return this.req<RestaurantSettings>('PUT', '/admin/settings', patch); }
  listCategories() { return this.get<Category[]>('/categories'); }
  saveCategory(c: Partial<Category> & { name: string }) { return this.post<Category>('/admin/categories', c); }
  async deleteCategory(id: string) { await this.req('DELETE', `/admin/categories/${id}`); }
  listMenu() { return this.get<MenuItem[]>('/menu'); }
  saveMenuItem(m: MenuItemInput) { return this.post<MenuItem>('/admin/menu', m); }
  async patchMenuItem(id: string, patch: Partial<Pick<MenuItem, 'is_available' | 'is_bestseller' | 'is_veg'>>) {
    await this.req('PATCH', `/admin/menu/${id}`, patch);
  }
  async deleteMenuItem(id: string) { await this.req('DELETE', `/admin/menu/${id}`); }
  async uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    const r = await this.req<{ url: string }>('POST', '/admin/uploads', undefined, { form });
    return r.url;
  }
  listPublicCoupons() { return this.get<Coupon[]>('/coupons/public'); }

  // ------------------------------------------------------------------ customer
  listAddresses() { return this.get<Address[]>('/addresses'); }
  saveAddress(a: Partial<Address> & Pick<Address, 'label' | 'line' | 'lat' | 'lng'>) { return this.post<Address>('/addresses', a); }
  async deleteAddress(id: string) { await this.req('DELETE', `/addresses/${id}`); }
  quoteOrder(input: OrderInput) { return this.post<Quote>('/orders/quote', input); }
  async placeOrder(input: OrderInput & { payment_method: 'cod' | 'online'; note: string | null }) {
    return (await this.post<{ id: string }>('/orders', input)).id;
  }
  startOnlinePayment(orderId: string) { return this.post<RazorpayStart>(`/orders/${orderId}/pay`); }
  async verifyOnlinePayment(p: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    await this.post('/payments/verify', p);
  }
  listMyOrders() { return this.get<Order[]>('/orders/mine'); }
  listMyOrderItems(orderIds: string[]) { return this.fetchOrderItems('/orders/items', orderIds); }
  getOrderDetail(id: string) { return this.get<OrderDetail>(`/orders/${id}`); }
  async cancelMyOrder(id: string, reason: string) { await this.post(`/orders/${id}/cancel`, { reason }); }
  async submitReview(orderId: string, rating: number, comment: string | null) { await this.post(`/orders/${orderId}/review`, { rating, comment }); }
  getRiderLocation(orderId: string) { return this.get<RiderLocation | null>(`/orders/${orderId}/rider-location`); }
  subscribeOrder(id: string, cb: () => void): Unsub {
    return this.on('order', (d) => { if (!d || d.id === id) cb(); });
  }
  subscribeRiderLocation(orderId: string, cb: (l: RiderLocation) => void): Unsub {
    return this.on('rider_location', (d) => { if (d && d.order_id === orderId) cb(d as RiderLocation); });
  }

  // ------------------------------------------------------------------ admin
  listOrders(opts: { since?: string; statuses?: OrderStatus[]; limit?: number }) {
    const q = new URLSearchParams();
    if (opts.since) q.set('since', opts.since);
    opts.statuses?.forEach((s) => q.append('statuses', s));
    if (opts.limit) q.set('limit', String(opts.limit));
    return this.get<Order[]>(`/admin/orders?${q}`);
  }
  async listOrderItems(orderIds: string[]) {
    return this.fetchOrderItems('/admin/order-items', orderIds);
  }
  private async fetchOrderItems(path: string, orderIds: string[]) {
    if (!orderIds.length) return [];
    const out: OrderItem[] = [];
    for (let i = 0; i < orderIds.length; i += 500) out.push(...await this.post<OrderItem[]>(path, { ids: orderIds.slice(i, i + 500) }));
    return out;
  }
  async adminSetStatus(id: string, status: OrderStatus, reason?: string) { await this.post(`/admin/orders/${id}/status`, { status, reason: reason ?? null }); }
  async adminAssignRider(id: string, riderId: string) { await this.post(`/admin/orders/${id}/assign`, { rider_id: riderId }); }
  subscribeAllOrders(cb: () => void): Unsub {
    const a = this.on('order', () => cb());
    const b = this.on('rider_status', () => cb());
    return () => { a(); b(); };
  }
  listCoupons() { return this.get<Coupon[]>('/admin/coupons'); }
  saveCoupon(c: Partial<Coupon> & Pick<Coupon, 'code' | 'type' | 'value'>) { return this.post<Coupon>('/admin/coupons', c); }
  async deleteCoupon(id: string) { await this.req('DELETE', `/admin/coupons/${id}`); }
  listRiders() { return this.get<RiderInfo[]>('/admin/riders'); }
  async createRider(input: { full_name: string; phone: string; email: string; password: string }) { await this.post('/admin/riders', input); }
  async setUserActive(id: string, active: boolean) { await this.req('PATCH', `/admin/users/${id}/active`, { active }); }
  listCustomers() { return this.get<CustomerInfo[]>('/admin/customers'); }
  async adminSetTempPassword(userId: string, password: string) { await this.post(`/admin/users/${userId}/temp-password`, { password }); }
  riderEarnings(from: string, to: string) {
    return this.get<RiderEarningsReport>(`/admin/reports/rider-earnings?${new URLSearchParams({ from, to })}`);
  }

  // ------------------------------------------------------------------ rider
  getMyRiderStatus() { return this.get<RiderStatus | null>('/rider/status'); }
  async setOnline(online: boolean) { await this.post('/rider/online', { online }); }
  listMyDeliveries(active: boolean) { return this.get<Order[]>(`/rider/deliveries?active=${active}`); }
  async riderAction(id: string, action: RiderAction) { await this.post(`/rider/orders/${id}/action`, { action }); }
  async completeDelivery(id: string, otp: string) { await this.post(`/rider/orders/${id}/complete`, { otp }); }
  async pushLocation(lat: number, lng: number, orderId: string | null) { await this.post('/rider/location', { lat, lng, order_id: orderId }); }
  subscribeMyDeliveries(riderId: string, cb: () => void): Unsub {
    return this.on('order', (d) => { if (!d || d.rider_id === riderId || !d.rider_id) cb(); });
  }
  quoteStaffOrder(lines: CartLineInput[]) { return this.post<Quote>('/rider/staff-orders/quote', { lines }); }
  async placeStaffOrder(lines: CartLineInput[], note: string | null) {
    return (await this.post<{ id: string }>('/rider/staff-orders', { lines, note })).id;
  }
  listMyStaffOrders() { return this.get<Order[]>('/rider/staff-orders'); }
  subscribeMyStaffOrders(userId: string, cb: () => void): Unsub {
    return this.on('order', (d) => { if (!d || d.customer_id === userId) cb(); });
  }
}

function toAuthUser(p: Profile): AuthUser {
  return { id: p.id, email: p.email, phone: p.phone };
}
