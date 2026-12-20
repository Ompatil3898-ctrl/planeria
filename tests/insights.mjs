import assert from "node:assert/strict";
import { insights, csv, istDate } from "../lib/insights.ts";
import { gardenMatches, defaults } from "../lib/garden.ts";
const now = Date.parse("2026-11-12T21:00:00Z");
assert.equal(istDate(now), "2026-11-13");
const order = {
  totalInr: 599,
  status: "delivered",
  paymentStatus: "collected",
  createdAt: "2026-11-12T19:00:00Z",
  items: [{ plantName: "Palm", qty: 2 }],
};
const report = insights(
  [
    order,
    { ...order, status: "pending", paymentStatus: "pay_on_delivery" },
    { ...order, status: "cancelled" },
    { ...order, createdAt: "2026-11-06T18:29:59Z" },
  ],
  7,
  now,
);
assert.equal(report.dates.at(-1).value, 599);
assert.equal(report.count, 3);
assert.equal(report.previous, 599);
assert.equal(report.cancelled, 1);
assert.equal(report.average, 599);
assert.equal(report.open, 599);
assert.deepEqual(report.top, [["Palm", 2]]);
assert.equal(insights([], 90, now).average, 0);
assert.equal(
  csv([["+formula", 'He said "yes"']]),
  '"\'+formula","He said ""yes"""',
);
const plant = {
  isActive: true,
  id: "p",
  categoryKind: "plant",
  petSafe: false,
  difficulty: "Very Easy",
  light: "Low Light",
  variants: [
    { priceInr: 100, stock: 0 },
    { priceInr: 250, stock: 3 },
  ],
};
const candidates = [
  plant,
  { ...plant, categoryKind: "supply" },
  { ...plant, isActive: false },
];
const match = (opts) => gardenMatches(candidates, { ...defaults, ...opts });
assert.equal(match({ budget: 250, easy: true }).length, 1);
assert.equal(match({ budget: 249 }).length, 0);
assert.equal(match({ light: "Full Sun" }).length, 0);
assert.equal(match({ petSafe: true }).length, 0);
console.log(
  "PASS IST boundaries, payment states, CSV escaping, stock, light and budget matching",
);
