import { createRequire } from "node:module";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:3100";
assert(
  ["localhost", "127.0.0.1"].includes(new URL(base).hostname),
  "Run against a local disposable instance",
);
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? {
        executablePath: process.env.CHROMIUM_PATH,
        args: ["--enable-unsafe-swiftshader"],
      }
    : {},
);
const errors = [];

async function checkCustomer(width, pickup) {
  const page = await browser.newPage({
    viewport: { width, height: 880 },
    reducedMotion: width === 390 ? "reduce" : "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  page.setDefaultTimeout(20000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const fill = (label, value) => page.getByPlaceholder(label).fill(value);
  const go = async (path) => {
    await page.goto(base + path);
    await page.waitForLoadState("networkidle");
  };

  await go("/signup");
  await fill("Full Name", "Demo Buyer");
  await fill("Gmail ID", crypto.randomUUID() + "@example.test");
  await fill("Mobile Number", "9000000000");
  await fill("Password", crypto.randomUUID());
  const request=page.waitForResponse(r=>r.url().endsWith("/api/auth/sign-up/email"));
  await page.locator('form button[type="submit"]').click();
  const result=await request;
  assert.equal(result.status(),200,"Sign-up returned HTTP "+result.status());
  await page.waitForURL("**/account");
  const confirmation = process.env.TEST_DEVICE_ONLY
    ? "Saved in this browser"
    : "Preferences saved";
  await button("Edit preferences").click();
  await page.getByLabel("Sunlight").selectOption("Low Light");
  await page.getByLabel("Budget per plant").selectOption("500");
  await page.getByLabel("Easy care").check();
  await button("Save preferences").click();
  await page.getByText(confirmation, { exact: true }).waitFor();
  await go("/");
  await page.getByText(confirmation, { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Sunlight").inputValue(), "Low Light");
  assert.equal(await page.getByLabel("Budget per plant").inputValue(), "500");
  assert(await page.getByLabel("Easy care").isChecked());
  if (width === 1440) {
    await button("Pause animation").click();
    await button("Resume animation").click();
  }
  await button("More matches").click();
  await button("Show fewer").click();
  await button("Show Desi rose").click();
  await page.locator('.scene-picker a[href*="rose-desi"]').waitFor();
  await button("Explore the nursery").click();
  await fill("Search plant", "Monstera deliciosa");
  const card = page
    .locator("#catalog article")
    .filter({ hasText: "Monstera deliciosa" })
    .first();
  await card
    .getByRole("button", { name: "Like Monstera", exact: true })
    .click();
  await card.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("dialog").getByText("Checkout").click();
  await page.waitForURL("**/checkout");
  await page.getByPlaceholder("House / Flat").waitFor();
  if (pickup) {
    await page.getByRole("button", { name: /Nursery Station Pickup/ }).click();
    await page.getByPlaceholder("House / Flat").waitFor({ state: "detached" });
  } else {
    await fill("House / Flat", "Unit 7, Testing Street");
    await fill("City", "Kolhapur");
    await fill("State", "Maharashtra");
    await fill("PIN Code", "416006");
  }
  await fill("Full Name", "Demo Buyer");
  await fill("Phone Number", "9000000000");
  await button("Confirm Nursery Order").click();
  await page.waitForURL("**/account?placed=*");
  await page.reload();
  await page.getByText("Monstera", { exact: false }).first().waitFor();
  await page
    .getByText(pickup ? /Use chat for pickup/ : /Testing Street/)
    .first()
    .waitFor();
  await button("Buy again").click();
  await page
    .getByRole("dialog")
    .getByText("Monstera", { exact: false })
    .first()
    .waitFor();
  await go("/wishlist");
  await page.getByText("Monstera", { exact: false }).first().waitFor();
  await go("/plants/monstera");
  await button("Add to Cart").waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await go("/account");
  await page
    .locator(".history-row")
    .getByText("Monstera", { exact: false })
    .first()
    .waitFor();
  await button("Clear history").click();
  await page.locator(".history-row").waitFor({ state: "detached" });
  console.log(
    "PASS",
    width,
    "preferences, buy again, recent history",
    pickup ? "pickup" : "delivery",
    "order reload, wishlist and details",
  );
  await page.close();
}

async function checkAdmin() {
  assert(
    process.env.PLANERIA_ADMIN_PASSWORD,
    "Set the local test admin password",
  );
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(14000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(base + "/login");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("you@gmail.com").fill("admin@planeria.invalid");
  await page
    .locator("input[type=password]")
    .fill(process.env.PLANERIA_ADMIN_PASSWORD);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/admin");
  for (const days of [7, 90, 30]) {
    await button(days + " days").click();
    assert.equal(await page.locator(".bars button").count(), days);
  }
  await page.getByLabel("Chart metric").selectOption("orders");
  assert(
    await page
      .locator(".bars i")
      .evaluateAll((bars) => bars.some((b) => b.style.height === "100%")),
  );
  if (process.env.TEST_SCREENSHOTS)
    await page.screenshot({ path: "../dashboard.jpg" });
  async function exportCheck(label, file) {
    const download = page.waitForEvent("download");
    await button(label).click();
    assert.equal(
      (await download).suggestedFilename(),
      "planeria-" + file + ".csv",
    );
  }
  await exportCheck("Sales CSV", "sales-30d");
  await button("Orders Queue").click();
  await page.getByLabel("Fulfillment method").selectOption("NURSERY_PICKUP");
  await page
    .getByLabel("Order status", { exact: true })
    .selectOption("pending");
  await page
    .getByPlaceholder("Search order, customer or item")
    .fill("Demo Buyer");
  await page.getByText("Pickup at nursery", { exact: true }).first().waitFor();
  await exportCheck("Orders CSV", "orders");
  await button("Plants & Stock").click();
  await page.getByPlaceholder("Search name, category or SKU").fill("Monstera");
  await page.getByText("1 product", { exact: true }).waitFor();
  await exportCheck("Stock CSV", "stock");
  await button("Hide from shop").click();
  await button("Show in shop").click();
  await button("Hide from shop").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Overview").click();
  await page.locator(".bars").waitFor();
  if (process.env.TEST_SCREENSHOTS)
    await page.screenshot({ path: "../dashmobile.jpg" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.close();
  console.log(
    "PASS period controls, sales/order/stock CSV, queue search, fulfillment filters, catalog visibility and admin layout",
  );
}
try {
  await checkCustomer(390, true);
  await checkCustomer(1440, false);
  await checkAdmin();
  assert.deepEqual(errors, []);
  console.log("PASS zero browser or HTTP errors");
} finally {
  await browser.close();
}
