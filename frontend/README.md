# VV Foods — online ordering for one restaurant

A production-ready food ordering web app (think Swiggy/Zomato, but only for **VV Foods**, Hyderabad) with its own in-house delivery team. One codebase, three roles:

| Role | Where | What they do |
|---|---|---|
| **Customer** | `/#/` | Browse menu (veg/non-veg, search, bestsellers), cart, OTP sign-in, addresses with map pin, coupons, pay online (Razorpay) or COD, live tracking with rider on a map, delivery OTP, history, reorder, ratings |
| **Admin** (owner/staff) | `/#/admin` | Live Kanban order board with sound + browser notifications, accept/reject, preparing/ready, assign rider, KOT & bill printing, menu/category/coupon CRUD with photo upload, riders, customers, settings, reports + CSV |
| **Delivery partner** | `/#/delivery` | Online/offline toggle, assigned orders, accept/decline, call customer, Google Maps navigation, COD amount, Picked up → Out for delivery → Delivered (customer OTP), live GPS sharing every ~10 s, earnings |

It is a static PWA (installable on phones) hosted free on **GitHub Pages**, with **Supabase** (free tier) as the backend and **Razorpay** for payments.

> **No backend yet? It still runs.** If `VITE_SUPABASE_URL` is not set, the app starts in **DEMO mode** with an in-browser mock database (seed menu + 30 days of sample orders) and a floating **"DEMO · switch role"** button so you can click through Customer → Admin → Delivery. Open the three roles in three browser tabs and watch an order move between them live.

---

## 1. Architecture

```
 Browser (React 18 + Vite + TS + Tailwind, HashRouter, PWA)          GitHub Pages (static)
   │  src/api/index.ts ──► SupabaseApi (prod)  |  MockApi (demo, localStorage + BroadcastChannel)
   │
   ├── supabase-js (anon key) ──► Supabase Postgres  ◄── Row Level Security on every table
   │        • SELECT via PostgREST (RLS decides what each role can see)
   │        • ALL writes that matter go through SECURITY DEFINER RPCs:
   │          quote_order · place_order · admin_update_order_status · admin_assign_rider
   │          customer_cancel_order · set_rider_online · rider_order_action
   │          rider_complete_delivery (OTP) · update_rider_location
   │        • Realtime: orders, order_status_history, rider_locations, rider_status
   │        • Storage bucket "menu-images" (public read, admin write)
   │
   ├── Edge Functions (Deno, service role, secrets in Supabase env)
   │        create-razorpay-order  → amount read from DB, never from the browser
   │        verify-payment         → HMAC-SHA256(order_id|payment_id, key_secret)
   │        razorpay-webhook       → HMAC of raw body with webhook secret (+ amount check)
   │        create-rider           → admin-only, creates rider auth user
   │
   └── Razorpay Checkout (UPI / cards / netbanking / wallets)   ·   Leaflet + OpenStreetMap (no API key)
```

**Security model**
- Prices, discounts, fees, GST and totals are computed only in Postgres (`_compute_quote`). The browser sends item ids + quantities.
- `place_order` validates: signed in, profile has name+phone, restaurant open (manual switch + hours in IST, overnight supported), every item/variant available, quantity limits, minimum order, address belongs to the user and is within the delivery radius (haversine), coupon rules (active, dates, min order, total & per-user limits, first-order-only), max 3 active orders per customer.
- Order status follows a strict state machine enforced in SQL. Admin: `placed → accepted|rejected`, `accepted → preparing`, `accepted|preparing → ready`, any open order → `cancelled` (reason required), assign/reassign rider until pickup. Rider: accept/decline assignment, `assigned → picked_up → out_for_delivery → delivered` **only with the correct 4-digit OTP** (10 attempts max).
- The OTP lives in a separate table `order_otps` that riders **cannot read** (customer + admin only).
- Riders see only orders assigned to them, and only the delivery snapshot stored on the order (name, phone, address). They cannot read customer profiles or address books.
- Customers see rider location only for their own order while it is picked up / out for delivery.
- Users cannot change their own `role` / `is_active` (trigger `profiles_guard`).
- Online orders start as `payment_pending` (hidden from the kitchen) and become `placed` only after signature verification or the webhook. `mark_order_paid` is callable only by the service role and is idempotent.
- No secrets in the frontend: only the Supabase **anon** key and Razorpay **key id** (both public by design).

**Folder structure**
```
vv-foods/
├─ .github/workflows/deploy.yml      GitHub Pages CI
├─ public/                           images/*.webp, icons, manifest.webmanifest, sw.js
├─ scripts/generate-seed-sql.mjs     src/data/seed.json → supabase/seed.sql
├─ src/
│  ├─ api/            types.ts (Api interface), supabaseApi.ts, mockApi.ts, index.ts
│  ├─ components/     ui.tsx, maps.tsx (Leaflet), StatusTimeline, guards (role routes), DemoBar
│  ├─ context/        Auth, Catalog (menu/settings), Cart (localStorage)
│  ├─ data/seed.json  44 menu items, 10 categories, variants, coupons, settings
│  ├─ features/customer|admin|delivery|legal
│  ├─ lib/            supabase.ts, env.ts, pricing.ts, format.ts (INR/IST), geo.ts, validation.ts (zod), razorpay.ts, notify.ts, csv.ts
│  └─ types/db.ts     row types
└─ supabase/
   ├─ migrations/     …01_schema.sql · …02_functions.sql · …03_security.sql
   ├─ seed.sql
   ├─ functions/      create-razorpay-order · verify-payment · razorpay-webhook · create-rider · _shared
   ├─ scripts/        make-admin.sql · make-rider.sql · schedule-cleanup.sql
   └─ tests/db.test.mjs   runs migrations + seed in PGlite and tests RLS + order lifecycle
```

---

## 2. Setup (step by step)

### 2.1 Prerequisites
- Node 20+, a GitHub account (Bsrivamsi), a free [Supabase](https://supabase.com) account, a [Razorpay](https://razorpay.com) account (test mode is fine to start).
- Supabase CLI: `npm i -g supabase` (or use `npx supabase …`).

### 2.2 Create the Supabase project
1. Supabase Dashboard → **New project** → region **Mumbai (ap-south-1)** → save the DB password.
2. Project Settings → API: copy **Project URL** and **anon public key**.

### 2.3 Run migrations and seed
```bash
cd vv-foods
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push                 # applies supabase/migrations/*
```
Then open Dashboard → **SQL Editor**, paste the contents of `supabase/seed.sql` and run it (menu, coupons, settings).
*(Alternative without the CLI: paste the three migration files in order into the SQL Editor, then the seed.)*

The migrations also create the **`menu-images` storage bucket** with its policies and add the tables to **Realtime**. Check Dashboard → Database → Publications → `supabase_realtime` lists `orders`, `order_status_history`, `rider_locations`, `rider_status`.

Then edit your real details in the app later (Admin → Settings): kitchen location pin, radius, fees, GST, hours, phone, FSSAI, GSTIN.

### 2.4 Auth providers
Dashboard → Authentication:
- **URL Configuration** → Site URL: `https://bsrivamsi.github.io/<repo>/` (and add `http://localhost:5173` to redirect URLs).
- **Email** (works out of the box, used as the OTP fallback): Authentication → Email Templates → **Magic Link** — include the code so users can type it:
  ```html
  <h2>Your VV Foods sign-in code</h2><p style="font-size:24px"><b>{{ .Token }}</b></p><p>Valid for 1 hour.</p>
  ```
  Also set a custom SMTP (Authentication → SMTP) before launch — the built-in mailer is rate-limited to a few emails/hour.
- **Phone (SMS OTP)**: Providers → Phone → enable and choose a provider. Supabase supports **Twilio, MessageBird, Vonage, Textlocal** natively. For Indian providers like **MSG91**, use Authentication → Hooks → **Send SMS hook** (a small Edge Function calling MSG91's OTP API). Indian SMS requires **DLT registration** (sender ID + OTP template) with your provider.
  Until SMS is configured customers can still sign in with **Email OTP**.

### 2.5 Deploy Edge Functions and set secrets
```bash
npx supabase secrets set \
  RAZORPAY_KEY_ID=rzp_test_xxxxx \
  RAZORPAY_KEY_SECRET=xxxxxxxxxxxx \
  RAZORPAY_WEBHOOK_SECRET=choose-a-long-random-string \
  ALLOWED_ORIGINS=https://bsrivamsi.github.io,http://localhost:5173

npx supabase functions deploy create-razorpay-order
npx supabase functions deploy verify-payment
npx supabase functions deploy create-rider
npx supabase functions deploy razorpay-webhook --no-verify-jwt
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically.)

### 2.6 Razorpay
1. Dashboard → Settings → API Keys → generate **test** keys (`rzp_test_…`). Key id goes to the frontend (`VITE_RAZORPAY_KEY_ID`) and to the Supabase secret; key secret **only** to Supabase secrets.
2. Settings → **Webhooks** → Add: URL `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`, secret = `RAZORPAY_WEBHOOK_SECRET`, events **payment.captured, order.paid, payment.failed**.
3. Test cards/UPI: https://razorpay.com/docs/payments/payments/test-card-details/

### 2.7 Make the first admin
Sign in once on the site with the owner's phone or email, then run `supabase/scripts/make-admin.sql` in the SQL Editor (edit the email/phone first). Sign out/in → you land on `/#/admin`.

### 2.8 Create riders
Admin → **Riders → Add rider** (name, mobile, email, temporary password). This calls the `create-rider` Edge Function. Riders sign in from the **Staff** tab (email + password) or with mobile OTP, and land on `/#/delivery`. Alternative: `supabase/scripts/make-rider.sql`.

### 2.9 Optional: auto-cancel abandoned online payments
Enable the `pg_cron` extension and run `supabase/scripts/schedule-cleanup.sql`.

---

## 3. Local development
```bash
cp .env.example .env        # fill VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_RAZORPAY_KEY_ID
npm install
npm run dev                 # http://localhost:5173
```
Leave `.env` empty (or set `VITE_DEMO=true`) to run in **demo mode**.

| Script | What |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | `tsc --noEmit` + production build to `dist/` |
| `npm run build:demo` | Demo build (mock backend, relative base) to `dist-demo/` |
| `npm run typecheck` | TypeScript only |
| `npm run test:db` | Runs all migrations + seed in an in-process Postgres (PGlite) and tests RLS and the full order lifecycle (35 checks) |
| `npm run seed:sql` | Regenerate `supabase/seed.sql` from `src/data/seed.json` (demo and DB share one menu) |

---

## 4. Deploy to GitHub Pages
1. Create a repo (e.g. `Bsrivamsi/vv-foods`) and push this folder to `main`.
2. Repo → Settings → **Secrets and variables → Actions** → New repository secret:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_RAZORPAY_KEY_ID`.
   (Optional repository *variable* `VITE_BASE`, e.g. `/vv-foods/`; default `./` works everywhere thanks to HashRouter.)
3. Repo → Settings → **Pages** → Source: **GitHub Actions**.
4. Push to `main` (or Actions → "Deploy to GitHub Pages" → Run). Site: `https://bsrivamsi.github.io/vv-foods/`.

If the secrets are missing the deployed site runs in demo mode — handy for showing the owner before the backend exists.

---

## 5. Going-live checklist
- [ ] **Razorpay KYC** completed and account activated; switch to **live keys** (`rzp_live_…`) in both GitHub secret `VITE_RAZORPAY_KEY_ID` and Supabase secrets; create a **live-mode webhook** too.
- [ ] Razorpay website review needs these pages live and linked in the footer (included as placeholders — **have them reviewed and edited**): `#/terms`, `#/privacy`, `#/refund`, `#/contact`. Business name, address, phone and email must match your KYC.
- [ ] **FSSAI licence number** and **GSTIN** filled in Admin → Settings (shown in footer and on bills). GST on restaurant food delivery is typically 5% without ITC — confirm with your CA.
- [ ] **Custom domain** (e.g. `vvfoods.in`): add a `CNAME` file in `public/` with the domain, configure DNS (`CNAME www → bsrivamsi.github.io`, apex A records to GitHub Pages IPs), enable "Enforce HTTPS". Update Supabase Site URL, `ALLOWED_ORIGINS`, and the absolute `og:image` URL in `index.html`.
- [ ] SMS OTP provider configured with DLT-approved template; custom SMTP for email OTP.
- [ ] Kitchen location pin, radius, fees, hours set in Admin → Settings. Real photos uploaded for menu items.
- [ ] Supabase: enable **Point-in-time recovery/backups** (paid) or schedule `pg_dump`; review Auth rate limits; enable leaked-password protection; turn on MFA for the dashboard.
- [ ] Schedule `cancel_stale_unpaid_orders` (pg_cron).
- [ ] Place a few real ₹1 test orders end-to-end (online + COD), test refunds from the Razorpay dashboard.
- [ ] Install the PWA on the kitchen tablet/phone and the riders' phones ("Add to Home screen"), allow notifications, keep the admin tab open for the sound alert.

---

## 6. Notes & known limitations
- **Refunds** are marked `refund_pending` automatically when a paid order is cancelled/rejected; issue the refund from the Razorpay dashboard (or extend with a `refund` Edge Function).
- **Push notifications while the app is closed** are not implemented (admin alerts use sound + Notification API while the dashboard tab is open). Web Push via a VAPID Edge Function is a natural next step.
- **Rider location** is shared from the browser; iOS Safari pauses GPS when the screen is locked — riders should keep the app in the foreground while delivering.
- Delivery ETA is a simple estimate (placed time + 40 min).
- Supabase free tier pauses projects after 7 days of inactivity — upgrade to Pro (~$25/mo) once live.
- Reports aggregate in the browser (fine for thousands of orders/month); move to SQL views if volume grows.
- Map tiles come from the public OpenStreetMap server (fair-use policy); for heavy traffic switch to a free-tier tile provider (MapTiler, Stadia).
