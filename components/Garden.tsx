"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { ArrowUpRight, RotateCcw, Check, ArrowRight, Leaf } from "lucide-react";
import { usePlaneriaAuth } from "./PlaneriaProvider";
import ProductPhoto from "./ProductPhoto";
import type { PlantDTO } from "@/lib/store-queries";
import {
  defaults,
  gardenMatches,
  lightChoices,
  type Garden,
} from "@/lib/garden";
import { usePlaneriaStore } from "@/lib/store/cart-store";

function historyKey(id?: string) {
  return "planeria.views." + (id || "guest");
}
function recent(id?: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(historyKey(id)) || "[]");
    return Array.isArray(saved)
      ? saved.filter((v) => typeof v === "string").slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function RecordView({ plantId }: { plantId: string }) {
  const { user, loading } = usePlaneriaAuth();
  useEffect(() => {
    if (loading) return;
    try {
      localStorage.setItem(
        historyKey(user?.id),
        JSON.stringify(
          [plantId, ...recent(user?.id).filter((v) => v !== plantId)].slice(
            0,
            6,
          ),
        ),
      );
    } catch {}
  }, [loading, user, plantId]);
  return null;
}

export function AccountGarden() {
  const [plants, setPlants] = useState<PlantDTO[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/catalog", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setPlants(d.plants || []))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  return plants.length ? <GardenFinder plants={plants} account /> : null;
}

export function GardenFinder({
  plants,
  account = false,
}: {
  plants: PlantDTO[];
  account?: boolean;
}) {
  const { user, loading } = usePlaneriaAuth();
  return (
    <section className="garden-wrap" id="finder">
      {!loading && (
        <GardenPanel
          key={user?.id || "guest"}
          plants={plants}
          account={account}
          id={user?.id}
        />
      )}
    </section>
  );
}
function GardenPanel({
  plants,
  account,
  id,
}: {
  plants: PlantDTO[];
  account: boolean;
  id?: string;
}) {
  const [views, setViews] = useState(() => recent(id));
  const [prefs, setPrefs] = useState<Garden>(defaults);
  const [editing, setEditing] = useState(!account);
  const [status, setStatus] = useState(id ? "Loading preferences…" : "");
  const likes = usePlaneriaStore((s) => s.wishlistIds);
  const [limit, setLimit] = useState(3);
  const [localOnly, setLocalOnly] = useState(false);
  const deviceKey = "planeria.garden." + id;
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    fetch("/api/garden", { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const { garden, deviceOnly } = await r.json();
        setLocalOnly(Boolean(deviceOnly));
        if (!garden) {
          try {
            const saved = JSON.parse(localStorage.getItem(deviceKey) || "null");
            if (
              saved &&
              lightChoices.includes(saved.light) &&
              [0, 250, 500, 750, 1000].includes(saved.budget) &&
              typeof saved.easy === "boolean" &&
              typeof saved.petSafe === "boolean"
            ) {
              setPrefs(saved);
              setStatus("Saved in this browser");
              setDirty(!deviceOnly);
              return;
            }
          } catch {}
        }
        setPrefs(garden || defaults);
        setStatus(garden ? "Preferences saved" : "");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus("Could not load preferences.");
      });
    return () => ctrl.abort();
  }, [id, deviceKey]);
  function change(update: Partial<Garden>) {
    setLimit(3);
    setPrefs({ ...prefs, ...update });
    setDirty(true);
    setStatus("");
  }
  async function save() {
    setStatus("Saving…");
    try {
      if (localOnly) {
        localStorage.setItem(deviceKey, JSON.stringify(prefs));
        setStatus("Saved in this browser");
        setDirty(false);
        if (account) setEditing(false);
        return;
      }
      const r = await fetch("/api/garden", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!r.ok) throw Error();
      try {
        localStorage.removeItem(deviceKey);
      } catch {}
      setStatus("Preferences saved");
      setDirty(false);
      if (account) setEditing(false);
    } catch {
      setStatus("Could not save. Try again.");
    }
  }
  const matches = gardenMatches(plants, prefs, likes);
  const past = views
    .map((v) => plants.find((p) => p.id === v))
    .filter((p): p is PlantDTO => !!p);
  const busy = status.endsWith("…");
  return (
    <>
      <div className="garden-panel">
        <div>
          <p className="eyebrow">
            <Leaf size={15} /> Plant finder
          </p>
          <h2>{account ? "Your garden" : "Find your plant"}</h2>
          {editing ? (
            <fieldset disabled={busy}>
              <div className="garden-inputs">
                <label>
                  Sunlight
                  <select
                    value={prefs.light}
                    onChange={(e) =>
                      change({ light: e.target.value as Garden["light"] })
                    }
                  >
                    {lightChoices.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Budget per plant
                  <select
                    value={prefs.budget}
                    onChange={(e) => change({ budget: +e.target.value })}
                  >
                    {[0, 250, 500, 750, 1000].map((b) => (
                      <option key={b} value={b}>
                        {b ? "Up to ₹" + b : "Any budget"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="garden-options">
                <label>
                  <input
                    type="checkbox"
                    checked={prefs.easy}
                    onChange={(e) => change({ easy: e.target.checked })}
                  />{" "}
                  Easy care
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={prefs.petSafe}
                    onChange={(e) => change({ petSafe: e.target.checked })}
                  />{" "}
                  Pet-safe only
                </label>
                <button onClick={() => change(defaults)}>
                  <RotateCcw size={12} /> Reset
                </button>
              </div>
              {id ? (
                <button
                  className="pill"
                  onClick={save}
                  disabled={!dirty || busy}
                >
                  <Check size={15} /> Save preferences
                </button>
              ) : (
                <Link className="garden-login" href="/login">
                  Sign in to save preferences <ArrowRight size={15} />
                </Link>
              )}
            </fieldset>
          ) : (
            <>
              <p className="mb-5 text-sm">
                {[
                  prefs.light,
                  prefs.easy ? "Easy care" : "Any care level",
                  prefs.petSafe ? "Pet-safe only" : "",
                  prefs.budget ? "Up to ₹" + prefs.budget : "Any budget",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <button className="pill" onClick={() => setEditing(true)}>
                Edit preferences
              </button>
            </>
          )}
          <span aria-live="polite" className="ml-2 text-xs">
            {status}
          </span>
        </div>
        <div className="min-w-0">
          <p className="eyebrow" aria-live="polite">
            {matches.length
              ? matches.length + " matches · Top picks"
              : "No exact matches"}
          </p>
          {matches.length ? (
            <div className="pick-grid">
              {matches.slice(0, limit).map(({ plant: p, variant: v }) => (
                <Link
                  key={p.id}
                  href={
                    "/plants/" + p.slug + "?variant=" + encodeURIComponent(v.id)
                  }
                >
                  <ProductPhoto
                    src={p.imageUrl}
                    alt=""
                    className="pick-photo"
                  />
                  <strong>
                    {p.name} <ArrowUpRight size={14} />
                  </strong>
                  <small>
                    ₹{v.priceInr} · {v.potSize}
                  </small>
                  <small>
                    {p.light} · {p.difficulty}
                  </small>
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-7 text-sm">
              Try another light level or a higher budget to see more plants in
              stock.
            </p>
          )}
          {matches.length > limit && (
            <button
              className="garden-login cursor-pointer mt-3"
              onClick={() => setLimit(limit + 6)}
            >
              More matches <ArrowRight size={14} />
            </button>
          )}
          {limit > 3 && (
            <button
              className="garden-login cursor-pointer mt-3 ml-4"
              onClick={() => {
                setLimit(3);
                document.getElementById("finder")?.scrollIntoView();
              }}
            >
              Show fewer
            </button>
          )}
        </div>
      </div>
      {account && past.length > 0 && (
        <div className="history-row">
          <div className="mb-3 flex justify-between">
            <h3>Recently viewed</h3>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem(historyKey(id));
                } catch {}
                setViews([]);
              }}
            >
              Clear history
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto">
            {past.map((p) => (
              <Link key={p.id} href={"/plants/" + p.slug}>
                <ProductPhoto
                  src={p.imageUrl}
                  alt=""
                  className="size-12 rounded-full object-cover"
                />
                {p.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function BuyAgain({
  items,
}: {
  items: { variantId: string; qty: number }[];
}) {
  const [busy, setBusy] = useState(false);
  const { syncCartItemToServer, user } = usePlaneriaAuth();
  async function buy() {
    setBusy(true);
    const state = usePlaneriaStore.getState;
    try {
      const r = await fetch("/api/catalog", { cache: "no-store" });
      if (!r.ok) throw Error();
      const { plants }: { plants: PlantDTO[] } = await r.json();
      const jobs: Promise<void>[] = [];
      let added = 0;
      if (!user || user.id !== state().owner) return;
      for (const row of items) {
        const p = plants.find((item) =>
          item.variants.some((v) => v.id === row.variantId),
        );
        const v = p?.variants.find((v) => v.id === row.variantId);
        if (!p || !v) continue;
        const before = state().cart.find((i) => i.variantId === v.id)?.qty || 0;
        const qty = Math.min(row.qty, Math.min(25, v.stock) - before);
        if (qty <= 0) continue;
        state().addToCart(
          {
            ...v,
            variantId: v.id,
            plantId: p.id,
            name: p.name,
            scientificName: p.scientificName,
            slug: p.slug,
            imageUrl: p.imageUrl,
          },
          qty,
        );
        jobs.push(syncCartItemToServer(v.id, before + qty));
        added += qty;
      }
      await Promise.all(jobs);
      state().showToast(
        added === items.reduce((n, i) => n + i.qty, 0)
          ? "Added at current prices"
          : added
            ? "Only available quantities added"
            : "No more stock available for these items",
      );
    } catch {
      state().showToast("Could not check inventory. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className="pill mt-4" disabled={busy} onClick={buy}>
      <RotateCcw size={14} />
      {busy ? "Checking availability…" : "Buy again"}
    </button>
  );
}
