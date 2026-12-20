import { createRequire } from "node:module";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:3100";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Run against a local disposable instance");
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ["--enable-unsafe-swiftshader"] }
  : {});
const errors = [];

async function checkCustomer(width, pickup) {
  const page = await browser.newPage({
    viewport: { width, height: 880 },
    reducedMotion: width === 390 ? "reduce" : "no-preference",
  });
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => {
    if (r.status() >= 400) errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  page.setDefaultTimeout(20000);
  const button = name => page.getByRole("button", { name, exact: true });
  const fill = (label, value) => page.getByPlaceholder(label).fill(value);
  const go = async path => {
    await page.goto(base + path);
    await page.waitForLoadState("networkidle");
  };

  await go("/signup");
  await fill("Full Name", "Demo Buyer");
  await fill("Gmail ID", crypto.randomUUID() + "@example.test");
  await fill("Mobile Number", "9000000000");
  await fill("Password", crypto.randomUUID());
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL("**/account");
  await go("/");
  await button("Show Desi rose").click();
  await page.locator('.scene-picker a[href*="rose-desi"]').waitFor();
  await button("Explore the nursery").click();
  await fill("Search plant", "Monstera deliciosa");
  const card = page.locator("#catalog article").filter({ hasText: "Monstera deliciosa" }).first();
  await card.getByRole("button", { name: "Like Monstera", exact: true }).click();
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
  await page.getByText(pickup ? /Use chat for pickup/ : /Testing Street/).first().waitFor();
  await go("/wishlist");
  await page.getByText("Monstera", { exact: false }).first().waitFor();
  await go("/plants/monstera");
  await button("Add to Cart").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("PASS", width, pickup ? "pickup" : "delivery", "order reload, wishlist and details");
  await page.close();
}

try {
  await checkCustomer(390, true);
  await checkCustomer(1440, false);
  assert.deepEqual(errors, []);
  console.log("PASS zero browser or HTTP errors");
} finally {
  await browser.close();
}
