export type SalesOrder = {
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  totalInr: number;
  items: { plantName: string; qty: number }[];
};
const day = 86400000;
const offset = 330 * 60000;
export function istDate(time: number) {
  return new Date(time + offset).toISOString().slice(0, 10);
}
export function insights(orders: SalesOrder[], days: number, now: number) {
  const dates = Array.from({ length: days }, (_, i) => ({
    date: istDate(now - (days - 1 - i) * day),
    value: 0,
    orders: 0,
  }));
  const byDate = new Map(dates.map((row) => [row.date, row]));
  const ranking = new Map<string, number>();
  let total = 0,
    open = 0,
    cancelled = 0,
    count = 0,
    previous = 0,
    fulfilled = 0;
  const start = dates[0].date,
    priorStart = istDate(now - (days * 2 - 1) * day);
  for (const order of orders) {
    const date = istDate(Date.parse(order.createdAt));
    const collected =
      order.status === "delivered" && order.paymentStatus === "collected";
    if (date >= priorStart && date < start && collected)
      previous += order.totalInr;
    const bucket = byDate.get(date);
    if (!bucket) continue;
    bucket.orders++;
    count++;
    if (order.status === "cancelled") {
      cancelled++;
      continue;
    }
    if (!collected) {
      open += order.totalInr;
      continue;
    }
    bucket.value += order.totalInr;
    total += order.totalInr;
    fulfilled++;
    for (const i of order.items)
      ranking.set(i.plantName, (ranking.get(i.plantName) || 0) + i.qty);
  }
  return {
    dates,
    total,
    previous,
    count,
    cancelled,
    open,
    fulfilled,
    average: fulfilled ? Math.round(total / fulfilled) : 0,
    top: [...ranking].sort((a, b) => b[1] - a[1]).slice(0, 5),
  };
}
export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          const val = String(v);
          return (
            '"' +
            (/^[\s]*[=+@-]/.test(val) ? "'" : "") +
            val.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}
