/** Base URL of the Spring Boot API. Empty = same origin (the API serves the app, or Vite proxies /api in dev). */
export const API_URL = (import.meta.env.VITE_API_URL?.trim() || '').replace(/\/$/, '');
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim() || '';
export const BASE_URL = import.meta.env.BASE_URL;
/** Simulate rider GPS (moves from kitchen to customer) — handy when testing the delivery app on a laptop. */
export const SIMULATE_GPS = import.meta.env.VITE_SIMULATE_GPS === 'true';
