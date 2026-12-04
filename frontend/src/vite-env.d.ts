/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_RAZORPAY_KEY_ID?: string;
  readonly VITE_SIMULATE_GPS?: string;
  readonly VITE_BASE?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
