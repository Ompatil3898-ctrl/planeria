# Planeria

Planeria is a nursery storefront built with Next.js, TypeScript, Tailwind CSS, Three.js, Better Auth, Drizzle and PostgreSQL. The starter collection includes 26 plants and 13 garden supplies across 109 variants. Catalog images are AI-generated visual references. Replace them with photographs of actual stock before taking commercial orders.

## Local setup

Use Node.js 24, npm and a dedicated PostgreSQL database. Copy .env.example to .env.local. Set DATABASE_URL and generate separate random values for BETTER_AUTH_SECRET and PLANERIA_ADMIN_PASSWORD with `openssl rand -hex 32`. Keep all three server-side.

```sh
npm ci
node --env-file=.env.local node_modules/drizzle-kit/bin.cjs migrate
npm run dev
```

Visit http://localhost:3000. The first request seeds the catalog and offers. If the admin password is set before startup, the initial account is admin@planeria.invalid. Use the configured password at /login, then open /admin. Changing the variable later does not rotate the saved password. Customers register through /signup.

## Configuration

- Use a pooled connection at runtime and a direct URL for migrations. Apply migrations to an empty database before deployment. Set BETTER_AUTH_URL to the canonical HTTPS origin or use the Vercel production domain.
- Email delivery requires Gmail SMTP, Brevo or Resend credentials and a valid sender. The preview outbox only runs in local development. Google login requires OAuth credentials and the /api/auth/callback/google redirect.
- Checkout supports delivery and nursery pickup. Payments are collected offline. Store owners should confirm actual stock, pricing, delivery coverage, pickup location, privacy terms and returns before accepting real orders.
- Staff manage products, orders, coupons and chat. Admins can assign roles. Login lockouts are stored in PostgreSQL. Request throttling is per server instance.
- Product images are served locally from public/catalog. New catalog entries can include an HTTPS image URL.

## Checks

Run `npm run lint` and `npm run build`. For integration tests, use a disposable local database and a production build with the admin password configured. Start the app locally with `npm start`. In another terminal run the following with the same .env.local.

```sh
TEST_ORIGIN=http://localhost:3000 node --env-file=.env.local tests/flows.mjs
```

The tests create customers, chat messages, a review and an order. They exercise authentication, authorization, cart persistence, coupons, images, simultaneous purchases and cancellation. Do not point the local instance at production data.

For browser checks, install Playwright locally with `npm install --no-save --package-lock=false playwright@1.62.1` and `npx playwright install chromium`. With the same disposable test server running, use `TEST_ORIGIN=http://localhost:3000 node tests/storefront.mjs`. This creates two additional customers and orders to verify pickup on mobile and delivery on desktop.
