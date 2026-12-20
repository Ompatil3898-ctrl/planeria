# Planeria

Planeria is a nursery storefront built with Next.js, TypeScript, Tailwind CSS, Three.js, Better Auth, Drizzle and PostgreSQL. The starter collection includes 26 plants and 13 garden supplies across 109 variants. Catalog images are AI-generated visual references. Replace them with photographs of actual stock before taking commercial orders.

## Storefront and operations

- Three photographic scenes share an interactive WebGL canopy, an animated butterfly, scroll depth and optional audio. Visitors can pause the motion. The hero stays readable with WebGL off or reduced motion enabled.
- Plant finder matches in-stock variants by sunlight, budget, difficulty and pet safety. It prioritizes favourites. Signed-in customers can save preferences, reopen six recently viewed items on the same browser, clear their history and reorder available items at current prices. Buy again puts items in the cart for review.
- Sales reporting uses order dates in India time. Collected totals include only completed orders with collected payment, including shipping and discounts. Cancelled orders are excluded from open and collected values. The volume chart counts all orders placed. Top sellers are ranked by completed units.
- Staff can filter orders and inventory, export CSV reports, feature products or hide them without deleting the listing. Order exports omit customer contact and address details.

## Local setup

Use Node.js 24, npm and a dedicated PostgreSQL database. Copy .env.example to .env.local. Set DATABASE_URL and generate separate random values for BETTER_AUTH_SECRET and PLANERIA_ADMIN_PASSWORD with `openssl rand -hex 32`. Keep all three server-side.

```sh
npm ci
node --env-file=.env.local node_modules/drizzle-kit/bin.cjs migrate
npm run dev
```

Visit http://localhost:3000. The first request seeds the catalog and offers. If the admin password is set before startup, the initial account is admin@planeria.invalid. Use the configured password at /login, then open /admin. For initial setup, use at least 16 characters. Customers register through /signup.

## Rotating the nursery admin password

For the existing verified nursery administrator on planeria.vercel.app, rotate PLANERIA_ADMIN_PASSWORD in the Vercel Production environment and redeploy the current main branch. Use a unique single-line value of 8–128 characters, preferably at least 16. A successful Next.js production build checks the credential against Better Auth and syncs a changed value inside a transaction. This happens during the build, before promotion. A rollback of the web deployment will not undo a password change.

The build logs show the sync outcome without the password. A change expires prior nursery admin sessions, resets that account's failed-login counter and creates an audit entry. An unchanged value preserves sessions and lockouts. Local and preview builds skip the sync. Test this behavior with `node --env-file=.env.local tests/admin-rotation.mjs` against a disposable local instance only.

## Configuration

- Use a pooled connection at runtime and a direct URL for migrations. Apply pending migrations with Drizzle before deploying. The additive 0001_garden_preferences migration enables cross-device preferences. Until the table exists, the app saves them by account in the current browser only. Set BETTER_AUTH_URL to the canonical HTTPS origin or use the Vercel production domain.
- Email delivery requires Gmail SMTP, Brevo or Resend credentials and a valid sender. The preview outbox only runs in local development. Google login requires OAuth credentials and the /api/auth/callback/google redirect.
- Checkout supports delivery and nursery pickup. Payments are collected offline. Store owners should confirm actual stock, pricing, delivery coverage, pickup location, privacy terms and returns before accepting real orders.
- Staff manage products, orders, coupons and chat. Admins can assign roles. Login lockouts are stored in PostgreSQL. Request throttling is per server instance.
- Product images are served locally from public/catalog. New catalog entries can include an HTTPS image URL.

## Checks

Run `npm run lint`, `node tests/insights.mjs` and `npm run build`. For integration tests, use a disposable local database and a production build with the admin password configured. Start the app locally with `npm start`. In another terminal run the following with the same .env.local.

```sh
TEST_ORIGIN=http://localhost:3000 node --env-file=.env.local tests/flows.mjs
```

The tests create customers, chat messages, a review and an order. They exercise authentication, authorization, cart persistence, coupons, images, simultaneous purchases and cancellation. Do not point the local instance at production data.

For browser checks, install Playwright locally with `npm install --no-save --package-lock=false playwright@1.62.1` and `npx playwright install chromium`. With the same disposable test server running, use `TEST_ORIGIN=http://localhost:3000 node --env-file=.env.local tests/storefront.mjs`. This creates two additional customers and orders to verify pickup on mobile and delivery on desktop. It also tests saved preferences, reorder, browsing history, admin filters, visibility changes and CSV downloads. Start with a fresh local test server for each suite to avoid the authentication rate limit. When testing against the original schema, set TEST_DEVICE_ONLY=1 for the browser suite.
