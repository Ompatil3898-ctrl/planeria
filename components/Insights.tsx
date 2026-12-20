"use client";
import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { csv, insights, type SalesOrder } from "@/lib/insights";

const money = (n: number) => "₹" + n.toLocaleString("en-IN");

export function download(name: string, rows: (string | number)[][]) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "planeria-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Insights({
  orders,
  refresh,
}: {
  orders: SalesOrder[];
  refresh: () => Promise<void>;
}) {
  const [chart, setChart] = useState<"value" | "orders">("value");
  const [period, setPeriod] = useState(30);
  const [index, setIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const {
    dates,
    total,
    count,
    cancelled,
    open,
    fulfilled,
    average,
    top,
    previous,
  } = insights(orders, period, now);
  const peak = Math.max(1, ...dates.map((d) => d[chart]));
  const active = dates[index ?? dates.length - 1];
  const delta = previous
    ? Math.round((100 * (total - previous)) / previous)
    : null;
  return (
    <section className="report">
      <div className="tools">
        <h2>Sales overview</h2>
        <div className="period">
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              aria-pressed={period === n}
              onClick={() => {
                setIndex(null);
                setPeriod(n);
              }}
            >
              {n} days
            </button>
          ))}
        </div>
        <button
          className="pill"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await refresh();
              setNow(Date.now());
            } finally {
              setBusy(false);
            }
          }}
        >
          <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
          Refresh
        </button>
        <button
          className="pill"
          onClick={() =>
            download("sales-" + period + "d", [
              ["Order date (IST)", "Orders", "Collected INR"],
              ...dates.map((d) => [d.date, d.orders, d.value]),
            ])
          }
        >
          <Download size={14} />
          Sales CSV
        </button>
      </div>
      <p className="context">
        Orders placed {dates[0].date} to {dates[dates.length - 1].date} · India
        time · Collected totals include shipping and discounts.
      </p>
      <div className="report-values">
        <div>
          Collected sales<b>{money(total)}</b>
          <small>
            {delta === null
              ? "Previous period " + money(previous)
              : (delta > 0 ? "+" : "") +
                delta +
                "% vs previous " +
                period +
                " days"}
          </small>
        </div>
        <div>
          Open order value<b>{money(open)}</b>
          <small>{count - cancelled - fulfilled} awaiting completion</small>
        </div>
        <div>
          Average collected<b>{money(average)}</b>
          <small>{fulfilled} completed orders</small>
        </div>
        <div>
          Orders placed<b>{count}</b>
          <small>{cancelled} cancelled</small>
        </div>
      </div>
      <div className="report-body">
        <div className="chart-panel">
          <div className="flex flex-wrap justify-between gap-2">
            <select
              className="cursor-pointer bg-[#0e1913] text-sm font-semibold"
              aria-label="Chart metric"
              value={chart}
              onChange={(e) =>
                setChart(e.target.value === "orders" ? "orders" : "value")
              }
            >
              <option value="value">Collected by order date</option>
              <option value="orders">Daily order volume</option>
            </select>
            <output>
              {active.date} · {active.orders} orders · {money(active.value)}
            </output>
          </div>
          <div className="bars" onMouseLeave={() => setIndex(null)}>
            {dates.map((d, i) => (
              <button
                key={d.date}
                aria-label={
                  d.date + ", " + money(d.value) + ", " + d.orders + " orders"
                }
                aria-pressed={index === i}
                onFocus={() => setIndex(i)}
                onPointerEnter={() => setIndex(i)}
                onClick={() => setIndex(i)}
              >
                <i
                  style={{ height: Math.max(1, (100 * d[chart]) / peak) + "%" }}
                />
              </button>
            ))}
            {!(chart === "orders" ? count : total) && (
              <small>
                {chart === "orders"
                  ? "No orders during this period"
                  : "No collected sales during this period"}
              </small>
            )}
          </div>
          <div className="flex justify-between text-xs opacity-70">
            <span>{dates[0].date}</span>
            <span>{dates[period - 1].date}</span>
          </div>
        </div>
        <div className="chart-panel">
          <h3>Top sellers · Units collected</h3>
          {!top.length && (
            <p className="context mt-4">Completed orders will appear here.</p>
          )}
          {top.map(([name, n]) => (
            <div className="seller" key={name}>
              <div className="flex justify-between gap-3">
                <span>{name}</span>
                <b>{n}</b>
              </div>
              <i style={{ width: (100 * n) / top[0][1] + "%" }} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
