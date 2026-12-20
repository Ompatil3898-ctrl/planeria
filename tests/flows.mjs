import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:3100";
assert(
  ["localhost", "127.0.0.1"].includes(new URL(base).hostname),
  "Use a local disposable test instance",
);
let checked = 0;
function client() {
  let cookie = "";
  return async (path, body, expected = 200, method = body ? "POST" : "GET") => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: { origin: base, cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await r.json().catch(() => ({}));
    if (expected)
      assert.equal(
        r.status,
        expected,
        path + " " + r.status + " " + (json.error || json.message || ""),
      );
    for (const value of r.headers.getSetCookie())
      if (value.includes("session_token=")) cookie = value.split(";")[0];
    checked++;
    return { ...json, httpStatus: r.status };
  };
}
const anon = client(),
  user = client(),
  admin = client(),
  other = client();
const { plants, categories } = await anon("catalog");
assert.equal(categories.length, 9);
assert.equal(plants.length, 39);
assert.equal(new Set(plants.map((p) => p.imageUrl)).size, 39);
for (const p of plants) {
  const r = await fetch(base + p.imageUrl);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Content-Type"), "image/webp");
  assert((await r.arrayBuffer()).byteLength > 5000);
  const detail = await anon("catalog/" + p.slug);
  assert.equal(detail.plant.id, p.id);
}
console.log("Catalog, variants and 39 images OK");
await anon("dev/outbox", undefined, 404);
await anon("orders", undefined, 401);
const credentials = {
  email: "buyer-" + randomUUID() + "@example.test",
  password: randomUUID(),
};
await user("auth/sign-up/email", { ...credentials, name: "Test buyer" });
assert.equal((await user("auth/me")).user.role, "customer");
await user("admin/overview", undefined, 403);
await other("auth/sign-up/email", {
  name: "Second buyer",
  email: "buyer-" + randomUUID() + "@example.test",
  password: randomUUID(),
});
await admin("auth/sign-in/email", {
  email: "admin@planeria.invalid",
  password: process.env.PLANERIA_ADMIN_PASSWORD,
});
assert.equal((await admin("auth/me")).user.role, "admin");
assert.equal((await admin("admin/overview")).metrics.totalCatalogItems, 39);
const p = plants.find((p) => p.slug === "monstera");
const variant = p.variants[0],
  variantId = variant.id,
  plantId = p.id;
await user("wishlist", { plantId, liked: true });
await user("wishlist", { plantId, liked: true });
assert.deepEqual((await user("wishlist")).plantIds, [plantId]);
assert.deepEqual((await other("wishlist")).plantIds, []);
await user("cart", { variantId, qty: 2 }, 200, "PUT");
await user("auth/sign-out", {});
assert.equal((await user("auth/me")).user, null);
await user("auth/sign-in/email", credentials);
assert.equal((await user("cart")).items[0].qty, 2);
await user("wishlist", { plantId, liked: false });
assert.deepEqual((await user("wishlist")).plantIds, []);
const address = {
  fullName: "Test buyer",
  line1: "Test Lane 1",
  phone: "9000000000",
  city: "Kolhapur",
  state: "Maharashtra",
  pincode: "416006",
};
const saved = await user("addresses", address, 201);
assert.equal((await other("addresses")).addresses.length, 0);
await user("addresses?id=" + saved.address.id, undefined, 200, "DELETE");
assert.equal((await user("addresses")).addresses.length, 0);
const chat = await user("chat", { body: "Test question" }, 201);
await other("chat", { threadId: chat.threadId, body: "Hello" }, 403);
await admin("chat", { threadId: chat.threadId, body: "Test reply" }, 201);
assert.equal((await user("chat")).messages.length, 2);
console.log(
  "Authentication, admin role, saved cart, wishlist, addresses and private chat OK",
);
const discount = await anon("coupons/validate", {
  code: "PLANERIA10",
  subtotalInr: 600,
});
assert.equal(discount.discountInr, 60);
await anon("coupons/validate", { code: "PLANERIA10", subtotalInr: 60 }, 400);
const review = await user(
  "catalog/" + p.slug,
  { rating: 4, title: "Great plant", comment: "Healthy and happy" },
  201,
);
assert.equal(review.review.verifiedPurchase, false);
const updateStock = (stock) =>
  admin(
    "admin/plants",
    {
      plantId,
      variantUpdates: [{ variantId, priceInr: variant.priceInr, stock }],
    },
    200,
    "PATCH",
  );
const order = {
  items: [{ variantId, qty: 1 }],
  address: { fullName: address.fullName, phone: address.phone },
  paymentMethod: "NURSERY_PICKUP",
  expectedTotal: variant.priceInr,
};
await user(
  "orders",
  { ...order, items: [...order.items, ...order.items] },
  400,
);
await user("orders", { ...order, expectedTotal: 1 }, 409);
await other("orders", { ...order, paymentMethod: "PAY_ON_DELIVERY" }, 400);
await updateStock(1);
try {
  const results = await Promise.all([
    user("orders", order, 0),
    other("orders", order, 0),
  ]);
  assert.deepEqual(results.map((o) => o.httpStatus).sort(), [201, 409]);
  const winner = results.find((o) => o.order).order;
  assert.equal(winner.shippingInr, 0);
  const stock = async () =>
    (await anon("catalog/" + p.slug)).plant.variants[0].stock;
  assert.equal(await stock(), 0);
  await admin(
    "admin/orders",
    { orderId: winner.id, status: "shipped" },
    409,
    "PATCH",
  );
  const cancel = () =>
    admin(
      "admin/orders",
      { orderId: winner.id, status: "cancelled" },
      200,
      "PATCH",
    );
  await Promise.all([cancel(), cancel()]);
  assert.equal(await stock(), 1);
  await admin(
    "admin/orders",
    { orderId: winner.id, status: "confirmed" },
    409,
    "PATCH",
  );
  assert.equal(
    (await user("orders")).orders.length +
      (await other("orders")).orders.length,
    1,
  );
  console.log(
    "Coupon, review, price validation, concurrent checkout and cancellation OK",
  );
} finally {
  await updateStock(variant.stock);
}
await anon("garden", undefined, 401);
const prefs = {
  light: "Bright Indirect",
  budget: 500,
  easy: true,
  petSafe: false,
};
await user("garden", { ...prefs, budget: -1 }, 400, "PUT");
await user("garden", { ...prefs, userId: "foreign" }, 400, "PUT");
await user("garden", prefs, 200, "PUT");
assert.deepEqual((await user("garden")).garden, prefs);
assert.equal((await other("garden")).garden, null);
await user("admin/plants", { plantId, isActive: false }, 403, "PATCH");
await admin("admin/plants", { plantId, isActive: false }, 200, "PATCH");
try {
  await anon("catalog/" + p.slug, undefined, 404);
} finally {
  await admin("admin/plants", { plantId, isActive: true }, 200, "PATCH");
}
assert.equal((await anon("catalog/" + p.slug)).plant.id, plantId);
console.log(
  "Private preferences, budget validation and reversible catalog visibility OK",
);
console.log("PASS", checked, "API requests plus 39 asset checks");
