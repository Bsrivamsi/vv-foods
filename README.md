# VV Foods — online ordering (React + Java Spring Boot)

Food ordering web app for **VV Foods, Hyderabad** with its own delivery team. One codebase, three roles:

| Role | URL | What they do |
|---|---|---|
| **Customer** | `/#/` | Sign up with name, email, mobile & password · browse the photo menu by category · veg filter & search · cart · saved addresses with map pin · coupons · pay online (Razorpay) or cash · live tracking with the rider on a map · delivery OTP · reorder · ratings |
| **Admin** (owner/staff) | `/#/admin` | Live order board (real-time, with sound alerts) · accept/reject · preparing/ready · assign riders · KOT & bill printing · menu/category/coupon management with photo upload · riders · customers · settings · reports + CSV |
| **Delivery partner** | `/#/delivery` | Online/offline · assigned orders · accept/decline · navigation · Picked up → Out for delivery → Delivered (customer OTP) · live GPS · earnings |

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

First-start accounts (change the passwords from **Profile → Change password**):

| Who | Sign in with | Password |
|---|---|---|
| Admin / owner | `owner@vvfoods.in` | `Admin@123` (set `ADMIN_EMAIL` / `ADMIN_PASSWORD` before first start to choose your own) |
| Sample rider | `ravi@vvfoods.in` | `Rider@123` (set `DEMO_RIDER=false` to skip) |
| Customers | Register at `/#/register` | — |

Riders and admins use the same Sign in page as customers; they land on their own dashboards.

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
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | empty → demo payments | Razorpay. Webhook URL: `https://<api>/api/payments/webhook` (events `payment.captured`, `order.paid`) |

## API overview

All JSON is `snake_case`. Errors are `{"error": "message"}`. Authenticated calls send `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` (email **or** mobile + password) · `GET/PATCH /api/me` · `POST /api/me/password` |
| Catalog (public) | `GET /api/settings` · `/api/categories` · `/api/menu` · `/api/coupons/public` |
| Customer | `GET/POST /api/addresses` · `DELETE /api/addresses/{id}` · `POST /api/orders/quote` · `POST /api/orders` · `GET /api/orders/mine` · `GET /api/orders/{id}` · `POST /api/orders/{id}/cancel` · `/review` · `/pay` · `GET /api/orders/{id}/rider-location` · `POST /api/payments/verify` |
| Admin | `/api/admin/settings` · `/categories` · `/menu` · `/uploads` · `/coupons` · `/orders` · `/orders/{id}/status` · `/orders/{id}/assign` · `/riders` · `/users/{id}/active` · `/customers` |
| Rider | `/api/rider/status` · `/online` · `/deliveries` · `/orders/{id}/action` · `/orders/{id}/complete` · `/location` |
| Live | `GET /api/events?access_token=…` (Server-Sent Events: `order`, `rider_location`, `rider_status`) |

### Business rules enforced on the server
- Prices, discounts, packaging, delivery fee, GST and totals are computed only in Java (`OrderService.quote`). The browser sends item ids + quantities.
- Placing an order checks: signed in, name + phone present, restaurant open (IST hours, overnight supported), items/variants available, quantity 1–50, minimum order, address belongs to the user and is within the delivery radius, coupon rules (active, dates, min order, total & per-user limits, first-order-only), max 3 active orders.
- Strict status state machine: `placed → accepted|rejected → preparing → ready → assigned → picked_up → out_for_delivery → delivered`; cancel with reason. Riders can only complete with the customer's **4-digit OTP** (10 attempts max) and never see the OTP.
- Online orders stay `payment_pending` (hidden from the kitchen) until Razorpay's signature or webhook is verified; unpaid ones auto-cancel after 30 minutes.
- Customers see rider location only for their own order while it is on the way. Deactivated users are signed out immediately.

## Tests
```bash
cd backend && mvn test        # register/login validation + full order lifecycle (MockMvc, in-memory H2)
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
