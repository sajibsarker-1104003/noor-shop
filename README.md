# NoorShop

Multi-vendor e-commerce marketplace: **NestJS + Next.js + PostgreSQL**.

## Features
- Customer: browse, search, cart, one checkout for many shops, order tracking, cancel, return request, notifications
- Seller: shop signup (admin approval), products and variants, price and stock, order fulfillment
- Admin: stats, approve/suspend shops, categories, returns, orders, audit log
- Safety: row locks against overselling, server-side pricing, role and ownership checks, rate limit, migrations

## Run with Docker (easiest)
```bash
cp .env.example .env          # change JWT_SECRET
docker compose up --build -d
docker compose exec api node dist/database/seed.js
```

## Run without Docker
Needs Node 22 and PostgreSQL. Create the database first:
```sql
CREATE USER noorshop WITH PASSWORD 'noorshop_local';
CREATE DATABASE noorshop OWNER noorshop;
```
Terminal 1 (API):
```bash
cd apps/api
cp .env.example .env          # change JWT_SECRET
npm install
npm run migration:run
npm run seed
npm run start:dev
```
Terminal 2 (web):
```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev
```
Web: http://localhost:3000 · API docs: http://localhost:4000/api/docs
(Windows PowerShell: `copy` instead of `cp`.)

## Demo accounts (local only, password `Password123!`)
| Role | Email |
|---|---|
| Admin | admin@noorshop.test |
| Customer | customer@noorshop.test |
| Seller | vendor1@noorshop.test, vendor2@noorshop.test |

## Tests
The tests **wipe** the database they run on, so use a separate one (`CREATE DATABASE noorshop_test OWNER noorshop;`).
```bash
cd apps/api
DATABASE_URL=postgres://noorshop:noorshop_local@localhost:5432/noorshop_test npm test
```

## Before going live
Not included yet:
- Online payment (bKash, SSLCommerz). Only cash on delivery.
- Image upload (sellers paste an image URL), email/SMS, password reset, email verification
- Vendor commission and payouts
- Login token is kept in localStorage; consider httpOnly cookies

Also do: set `NODE_ENV=production`, use strong database password and JWT secret, use HTTPS,
set `WEB_ORIGIN` and `NEXT_PUBLIC_API_URL`, do not run the demo seed, and create your admin:
```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' node dist/database/create-admin.js
```
