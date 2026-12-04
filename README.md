# VV Foods — online ordering (React + Java Spring Boot)

Food ordering web app for **VV Foods, Hyderabad** with its own delivery team. One codebase, three roles:

| Role | URL | What they do |
|---|---|---|
| **Customer** | `/#/` | Sign up with name, email, mobile & password · forgot password (emailed code) · browse the photo menu by category · veg filter & search · cart · saved addresses with map pin · coupons · pay online (Razorpay) or cash · live tracking with the rider on a map · live “Food ready in mm:ss” / “Arriving in mm:ss” timers and “Delivered in X min” · delivery OTP · reorder · ratings |
| **Admin** (owner/staff) | `/#/admin` | Live order board (real-time, with sound alerts) · accept/reject · preparing/ready · assign riders · staff takeaway orders (flagged, “Handed over”) · KOT & bill printing · menu/category/coupon management with photo upload · riders + **rider-wise earnings per day** (CSV) · temporary passwords for riders/customers · customers · settings · reports + CSV · change password |
| **Delivery partner** | `/#/delivery` | Online/offline · assigned orders · accept/decline · navigation · Picked up → Out for delivery → Delivered (customer OTP) · live GPS · earnings · **Staff food** (order your own meal, takeaway, pay at counter) with live status · change password |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | **React 18** + TypeScript + Vite + Tailwind CSS, React Router (hash routes), Leaflet/OpenStreetMap, Recharts, installable PWA |
| Backend | **Java 17 + Spring Boot 3.3** — Spring Web (REST), Spring Security (JWT, BCrypt), Spring Data JPA (Hibernate), Bean Validation, Server-Sent Events for live updates |
| Database | **PostgreSQL** in production · H2 file database for zero-setup local development (tables are created automatically) |
| Payments | Razorpay (server-side order creation, HMAC signature verification, webhook). Without keys, a built-in demo gateway is used. |

```
vv-foods/
├─ frontend/                     React app
│  ├─ public/images/menu/*.webp  one photo per dish (44) + hero
│  └─ src/
│     ├─ api/javaApi.ts          REST + SSE client for the Spring Boot API (JWT in localStorage)
│     ├─ features/customer|admin|delivery|legal
│     ├─ context/                Auth, Catalog, Cart
│     └─ lib/                    formatting, validation (zod), pricing preview, maps, Razorpay
├─ backend/                      Spring Boot API
│  └─ src/main/java/com/vvfoods/
│     ├─ config/                 Security (JWT filter, CORS), errors, properties
│     ├─ model/                  JPA entities: User, Address, Category, MenuItem, ItemVariant, Coupon,
│     │                          RestaurantSettings, Order, OrderItem, StatusHistory, RiderStatus, RiderLocation, Review
│     ├─ repo/                   Spring Data repositories
│     ├─ service/                AuthService, CatalogService, OrderService (pricing + state machine),
│     │                          PaymentService (Razorpay), EventHub (SSE), DataSeeder
│     └─ web/                    REST controllers + DTOs
├─ Dockerfile                    builds React + Java into one image (port 8080)
└─ docker-compose.yml            app + PostgreSQL
```

## Run it locally (development)

Prerequisites: **Java 17+**, **Maven 3.9+**, **Node 20+**.

On Windows, run `install-and-run.bat` from the project folder to install frontend dependencies, build the frontend and backend, and start the integrated app at **http://localhost:8080**. The local H2 database starts automatically; no separate database service is needed. Stop it with **Ctrl+C**.

For frontend/backend hot-reload development, use the separate commands below:

```bash
# 1) API  →  http://localhost:8080  (creates ./data/vvfoods.mv.db and loads the menu on first start)
cd backend
mvn spring-boot:run

# 2) React app  →  http://localhost:5173  (proxies /api to :8080)
cd frontend
npm install
npm run dev
```

First-start accounts (change the passwords from **Profile → Change password**, or **My account** in the admin and **Account** in the delivery app):

| Who | Sign in with | Password |
|---|---|---|
| Admin / owner | `owner@vvfoods.in` | `Admin@123` (set `ADMIN_EMAIL` / `ADMIN_PASSWORD` before first start to choose your own) |
| Sample rider | `ravi@vvfoods.in` | `Rider@123` (set `DEMO_RIDER=false` to skip) |
| Customers | Register at `/#/register` | — |

Riders and admins use the same Sign in page as customers; they land on their own dashboards.

**Forgot password** (everyone): *Sign in → Forgot password?* → enter email or mobile → a 6-digit code is emailed (valid 10 minutes, 5 tries, max 1 request/minute and 5/hour per account; the answer never reveals whether an account exists) → enter the code and a new password. All existing sign-ins of that account are ended. Without `MAIL_HOST` the code is written to the server log (`[DEV] Password reset code …`). Fallback: an admin can set a **temporary password** for a rider (*Riders → key icon*) or customer (*Customers → key icon*); the user must choose a new password right after signing in.

## Run in production

### Option A — Docker (recommended)
```bash
cp .env.example .env      # set JWT_SECRET, DB_PASSWORD, ADMIN_PASSWORD, Razorpay keys
docker compose up -d --build
# open http://<server>:8080
```
Put Nginx/Caddy in front for HTTPS (`your-domain → localhost:8080`). For live updates through Nginx, disable buffering on `/api/events` (`proxy_buffering off;`).

### Option B — single jar
```bash
cd frontend && npm ci && npm run build      # produces frontend/dist
cd ../backend && mvn -B package             # bundles frontend/dist into the jar
DB_URL=jdbc:postgresql://localhost:5432/vvfoods DB_USER=vvfoods DB_PASSWORD=*** \
JWT_SECRET=<32+ random chars> java -jar target/vv-foods-api-2.0.0.jar
```

### Option C — frontend on GitHub Pages, API elsewhere
Build the frontend with `VITE_API_URL=https://api.your-domain.in npm run build`, deploy `frontend/dist`, and set `CORS_ORIGINS=https://<you>.github.io` on the API.

### Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | H2 file `./data/vvfoods` | Database. Use PostgreSQL in production. |
| `JWT_SECRET` | dev value | **Required in production** — 32+ random characters |
| `JWT_TTL_HOURS` | `720` | Sign-in lifetime (30 days) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE` | `owner@vvfoods.in` / `Admin@123` | First admin, created only if no admin exists |
| `DEMO_RIDER` | `true` | Create the sample rider on first start |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed browser origins when the frontend is hosted separately |
| `UPLOAD_DIR` | `./uploads` | Where menu photos uploaded from the admin are stored (served at `/uploads/**`) |
| `PUBLIC_BASE_URL` | request URL | Public URL used for uploaded photo links |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | empty → reset codes are logged, not emailed | SMTP for password-reset emails. Gmail: `smtp.gmail.com`, `587`, your Gmail address and a 16-character **App password**. Port 465 uses SSL, others STARTTLS. Note: Render’s free instances block outbound SMTP on ports 25/465/587; use a paid instance or an SMTP relay on port 2525 (e.g. Brevo `smtp-relay.brevo.com:2525`). |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | empty → demo payments | Razorpay. Webhook URL: `https://<api>/api/payments/webhook` (events `payment.captured`, `order.paid`) |

## API overview

All JSON is `snake_case`. Errors are `{"error": "message"}`. Authenticated calls send `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` (email **or** mobile + password) · `POST /api/auth/forgot` · `POST /api/auth/reset` · `GET/PATCH /api/me` · `POST /api/me/password` (returns a fresh token) |
| Catalog (public) | `GET /api/settings` · `/api/categories` · `/api/menu` · `/api/coupons/public` |
| Customer | `GET/POST /api/addresses` · `DELETE /api/addresses/{id}` · `POST /api/orders/quote` · `POST /api/orders` · `GET /api/orders/mine` · `GET /api/orders/{id}` · `POST /api/orders/{id}/cancel` · `/review` · `/pay` · `GET /api/orders/{id}/rider-location` · `POST /api/payments/verify` |
| Admin | `/api/admin/settings` · `/categories` · `/menu` · `/uploads` · `/coupons` · `/orders` · `/orders/{id}/status` · `/orders/{id}/assign` · `/riders` · `/users/{id}/active` · `/users/{id}/temp-password` · `/customers` · `GET /reports/rider-earnings?from=YYYY-MM-DD&to=YYYY-MM-DD` |
| Rider | `/api/rider/status` · `/online` · `/deliveries` · `/orders/{id}/action` · `/orders/{id}/complete` · `/location` · `POST /staff-orders/quote` · `POST/GET /staff-orders` |
| Live | `GET /api/events?access_token=…` (Server-Sent Events: `order`, `rider_location`, `rider_status`) |

### Business rules enforced on the server
- Prices, discounts, packaging, delivery fee, GST and totals are computed only in Java (`OrderService.quote`). The browser sends item ids + quantities.
- Placing an order checks: signed in, name + phone present, restaurant open (IST hours, overnight supported), items/variants available, quantity 1–50, minimum order, address belongs to the user and is within the delivery radius, coupon rules (active, dates, min order, total & per-user limits, first-order-only), max 3 active orders.
- Strict status state machine: `placed → accepted|rejected → preparing → ready → assigned → picked_up → out_for_delivery → delivered`; cancel with reason. Riders can only complete with the customer's **4-digit OTP** (10 attempts max) and never see the OTP.
- Online orders stay `payment_pending` (hidden from the kitchen) until Razorpay's signature or webhook is verified; unpaid ones auto-cancel after 30 minutes.
- Customers see rider location only for their own order while it is on the way. Deactivated users are signed out immediately.
- A password change, reset or admin temporary password ends every existing sign-in of that account (token version in the JWT).
- **Staff takeaway** (`order_type = takeaway`): only delivery partners, from `/api/rider/staff-orders`. Server-side prices, item availability and opening hours as usual; no address, delivery fee, packaging fee, minimum order or coupon; GST as per settings; pay at the counter. Flow: `placed → accepted → preparing → ready → delivered` (shown as **Collected**, admin “Handed over”). No rider assignment or OTP. Never counted in rider earnings and shown separately in reports. Riders cannot place delivery orders.
- Order timers: each order stores a kitchen estimate (Settings → *Food preparation time*, default 20 min, or the slowest dish if longer) and a ride estimate (5 min + distance at Settings → *Average rider speed*, default 20 km/h). The tracking page counts down from the server’s accepted / picked-up timestamps.
- Rider earnings (admin → Riders → *Rider earnings*): per IST day or range, deliveries, earnings (payout recorded on each delivered order — same as the rider’s own Earnings screen), COD cash collected and order value, with totals and CSV.

## Tests
```bash
cd backend && mvn test        # register/login, full order lifecycle, staff takeaway + rider earnings, temp/changed passwords, forgot-password flow (MockMvc, in-memory H2)
cd frontend && npm run typecheck
```

## Menu photos
`frontend/public/images/menu/` has one photo per dish, named after the dish (e.g. `chicken-65.webp`). They are AI-generated, styled to match the real dishes — replace them with photos of your own food before launch (Admin → Menu → edit item → upload photo).

## Going-live checklist
- [ ] Strong `JWT_SECRET`, new admin password, `DEMO_RIDER=false`
- [ ] PostgreSQL with daily backups (`pg_dump`)
- [ ] HTTPS domain; update `CORS_ORIGINS` / `PUBLIC_BASE_URL`
- [ ] Razorpay KYC → live keys + live webhook
- [ ] FSSAI, GSTIN, address, phone, kitchen pin, radius, fees, hours in Admin → Settings
- [ ] Review the Terms / Privacy / Refund / Contact pages (required by Razorpay)
- [ ] Real food photos
