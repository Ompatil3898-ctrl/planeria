"use client";

import Insights, { download } from "@/components/Insights";
import { istDate } from "@/lib/insights";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  Check,
  LockOpen,
  MessageSquare,
  Package,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { usePlaneriaAuth } from "@/components/PlaneriaProvider";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import type { PlantDTO } from "@/lib/store-queries";

type AdminTab =
  "overview" | "catalog" | "orders" | "chat" | "customers" | "sentinel";

interface AdminOverviewData {
  metrics: {
    totalRevenueInr: number;
    totalOrders: number;
    pendingOrders: number;
    totalCatalogItems: number;
    totalCustomers: number;
    lowStockCount: number;
    activeThreatAlerts: number;
    blockedIpCount: number;
  };
  lowStockVariants: Array<{
    plantName: string;
    potSize: string;
    sku: string;
    stock: number;
  }>;
  categories: Array<{ id: string; name: string; kind: string }>;
  plants: PlantDTO[];
  orders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    totalInr: number;
    createdAt: string;
    notes: string | null;
    address: {
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
    items: Array<{
      id: string;
      plantName: string;
      potSize: string;
      qty: number;
    }>;
  }>;
  customers: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    emailVerified: boolean;
    failedLoginCount: number;
    lockedUntil: string | null;
  }>;
  coupons: Array<{
    id: string;
    code: string;
    description: string;
    discountType: string;
    discountValue: number;
    minOrderInr: number;
    isActive: boolean;
  }>;
  sentinel: {
    events: Array<{
      id: string;
      eventType: string;
      severity: string;
      ipAddress: string;
      path: string;
      email: string | null;
      ruleTriggered: string;
      payloadExcerpt: string | null;
      blocked: boolean;
      resolved: boolean;
      createdAt: string;
    }>;
    blockedIps: Array<{
      id: string;
      ipAddress: string;
      reason: string;
      blockedBy: string;
      createdAt: string;
    }>;
    auditLogs: Array<{
      id: string;
      actorEmail: string;
      actorRole: string;
      action: string;
      targetId: string;
      summary: string;
      ipAddress: string;
      createdAt: string;
    }>;
  };
}

interface ChatThread {
  id: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  unreadAdminCount: number;
}

interface ChatMessage {
  id: string;
  threadId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export default function AdminPortalPage() {
  const { user, loading: authLoading } = usePlaneriaAuth();
  const showToast = usePlaneriaStore((s) => s.showToast);

  const [stockQuery, setStockQuery] = useState("");
  const [stockMode, setStockMode] = useState("All stock");
  const [orderQuery, setOrderQuery] = useState("");
  const [stage, setStage] = useState("All statuses");
  const [method, setMethod] = useState("All methods");
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  // New plant form
  const [newName, setNewName] = useState("");
  const [newScientific, setNewScientific] = useState("");
  const [newCategory, setNewCategory] = useState("cat-indoor");
  const [newPrice, setNewPrice] = useState(299);
  const [newStock, setNewStock] = useState(25);
  const [newLight, setNewLight] = useState("Bright Indirect");
  const [newWater, setNewWater] = useState("Once a week");
  const [newImage, setNewImage] = useState("");
  const [newPetSafe, setNewPetSafe] = useState(false);
  const [newTagline, setNewTagline] = useState("");

  // New coupon form
  const [cCode, setCCode] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cType, setCType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [cVal, setCVal] = useState(15);

  // Manual IP block form
  const [blockIpInput, setBlockIpInput] = useState("");
  const [blockReason, setBlockReason] = useState("");

  const isAuthorized = user && (user.role === "admin" || user.role === "staff");

  const loadAdmin = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" }).catch(
      () => null,
    );
    if (!res?.ok) return showToast("Could not refresh dashboard");
    if (res.ok) {
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" }).then(async (res) => {
      if (active && res.ok) {
        const json = (await res.json()) as AdminOverviewData;
        if (active) setData(json);
      }
    });
    const es = new EventSource("/api/chat/stream?scope=admin");
    es.onmessage = (ev) => {
      try {
        const chatData = JSON.parse(ev.data) as {
          threads: ChatThread[];
          messages: ChatMessage[];
        };
        setThreads(chatData.threads || []);
        setMessages(chatData.messages || []);
        setActiveThreadId((prev) => prev || chatData.threads[0]?.id || null);
      } catch {
        // ignore parse errors
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [isAuthorized]);

  if (authLoading) {
    return (
      <main className="py-36 text-center text-sm text-[#95d5b2]">
        Verifying administrator clearance...
      </main>
    );
  }

  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-lg px-4 py-36 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-[#ff7fb0]" />
        <h1 className="font-display mt-4 text-4xl uppercase">
          Admin Clearance Required
        </h1>
        <p className="mt-2 text-xs text-[#f5efe2]/70">
          This portal is protected by role-gated server authorization and
          Planeria Sentinel IDS.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-full bg-[#f5efe2] px-6 py-2.5 text-xs font-bold text-[#151510]"
          >
            Sign In as Admin
          </Link>
          <Link
            href="/"
            className="rounded-full border border-[#f5efe2]/20 px-6 py-2.5 text-xs text-[#f5efe2]"
          >
            Back to Storefront
          </Link>
        </div>
      </main>
    );
  }

  const handleCreatePlant = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/plants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        scientificName: newScientific,
        imageUrl: newImage.trim(),
        categoryId: newCategory,
        shortTagline: newTagline || `Fresh nursery-raised ${newName}`,
        description: `${newName} (${newScientific}) acclimated in Planeria's organic nursery station.`,
        careGuide: `Place in ${newLight} and water ${newWater}.`,
        light: newLight,
        water: newWater,
        petSafe: newPetSafe,
        priceInr: Number(newPrice),
        stock: Number(newStock),
      }),
    });
    if (res.ok) {
      setNewName("");
      setNewScientific("");
      setNewTagline("");
      setNewImage("");
      showToast("Created new catalog specimen!");
      loadAdmin();
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || "Failed to add plant");
    }
  };

  const handleUpdateVariant = async (
    plantId: string,
    variantId: string,
    priceInr: number,
    stock: number,
  ) => {
    const res = await fetch("/api/admin/plants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plantId,
        variantUpdates: [{ variantId, priceInr, stock }],
      }),
    });
    if (res.ok) {
      showToast("Price & stock saved to database");
      loadAdmin();
    }
  };

  const handleDeletePlant = async (plantId: string, name: string) => {
    if (
      !window.confirm(
        "Delete " + name + " from the catalog? You can hide it instead.",
      )
    )
      return;
    const res = await fetch(
      `/api/admin/plants?id=${encodeURIComponent(plantId)}`,
      {
        method: "DELETE",
      },
    );
    if (res.ok) {
      showToast(`Deleted ${name}`);
      loadAdmin();
    } else showToast("This product could not be deleted.");
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    if (
      ["cancelled", "delivered"].includes(status) &&
      !window.confirm(
        status === "cancelled"
          ? "Cancel this order and return stock?"
          : "Confirm handover and payment collection?",
      )
    )
      return;
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      showToast(`Order marked ${status}`);
      loadAdmin();
    } else showToast("Could not update this order. Refresh and try again.");
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !replyText.trim()) return;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadId: activeThreadId,
        body: replyText.trim(),
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { message: ChatMessage };
      setMessages((prev) => [...prev, d.message]);
      setReplyText("");
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: cCode,
        description: cDesc,
        discountType: cType,
        discountValue: Number(cVal),
        minOrderInr: 299,
      }),
    });
    if (res.ok) {
      setCCode("");
      setCDesc("");
      showToast("Promo coupon published");
      loadAdmin();
    }
  };

  const handleSentinelAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast("Sentinel IDS action executed");
      loadAdmin();
    }
  };

  const products = (data?.plants || []).filter((p) => {
    const q = stockQuery.trim().toLowerCase();
    if (
      ![p.name, p.categoryName, ...p.variants.map((v) => v.sku)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
      return false;
    if (stockMode === "Low stock") return p.variants.some((v) => v.stock <= 10);
    if (stockMode === "Sold out") return p.variants.some((v) => v.stock === 0);
    if (stockMode === "Hidden") return !p.isActive;
    if (stockMode === "Featured") return p.isFeatured;
    return true;
  });
  const queue = (data?.orders || []).filter(
    (o) =>
      [
        o.orderNumber,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        ...o.items.map((i) => i.plantName),
      ]
        .join(" ")
        .toLowerCase()
        .includes(orderQuery.toLowerCase().trim()) &&
      (stage === "All statuses" || o.status === stage) &&
      (method === "All methods" || method === o.paymentMethod),
  );
  async function toggle(plant: PlantDTO, field: "isActive" | "isFeatured") {
    const r = await fetch("/api/admin/plants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plantId: plant.id, [field]: !plant[field] }),
    }).catch(() => null);
    if (!r?.ok) return showToast("Could not update catalog");
    await loadAdmin();
    showToast("Catalog updated");
  }
  const activeMessages = messages.filter((m) => m.threadId === activeThreadId);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-24 sm:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f5efe2]/10 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#dcc8ff]">
            Nursery management
          </p>
          <h1 className="font-display mt-1 text-4xl uppercase sm:text-5xl">
            Planeria operations
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["overview", "Overview", Activity],
              ["catalog", "Plants & Stock", Sprout],
              ["orders", "Orders Queue", Package],
              ["chat", "Customer Inbox", MessageSquare],
              ["customers", "Users & Coupons", Users],
              ["sentinel", "Sentinel IDS", ShieldAlert],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                tab === id
                  ? "border-[#95d5b2] bg-[#14241a] text-[#95d5b2]"
                  : "border-[#f5efe2]/15 text-[#f5efe2]/75 hover:border-[#f5efe2]/35"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="py-24 text-center text-sm text-[#95d5b2]">
          Loading the dashboard…
        </div>
      ) : (
        <div className="mt-8">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-8">
              <Insights orders={data.orders} refresh={loadAdmin} />
              <div className="tools quick-controls">
                <button
                  onClick={() => {
                    setStage("pending");
                    setMethod("All methods");
                    setOrderQuery("");
                    setTab("orders");
                  }}
                >
                  {data.metrics.pendingOrders} pending orders ↗
                </button>
                <button
                  onClick={() => {
                    setStockMode("Low stock");
                    setStockQuery("");
                    setTab("catalog");
                  }}
                >
                  {data.metrics.lowStockCount} low-stock variants ↗
                </button>
                <button onClick={() => setTab("customers")}>
                  {data.metrics.totalCustomers} customers ↗
                </button>
                <button onClick={() => setTab("sentinel")}>
                  {data.metrics.activeThreatAlerts} alerts ·{" "}
                  {data.metrics.blockedIpCount} blocked IPs ↗
                </button>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6">
                  <h2 className="font-display text-2xl uppercase text-[#ffc48c]">
                    Low-Stock Variants (≤ 10 left)
                  </h2>
                  <div className="mt-4 max-h-64 space-y-2 overflow-y-auto text-xs">
                    {data.lowStockVariants.length === 0 ? (
                      <p className="text-[#f5efe2]/60">
                        All SKUs well stocked.
                      </p>
                    ) : (
                      data.lowStockVariants.map((v) => (
                        <div
                          key={v.sku}
                          className="flex items-center justify-between rounded-xl bg-[#070b08] px-3.5 py-2.5"
                        >
                          <span>
                            <strong>{v.plantName}</strong> ({v.potSize}) ·{" "}
                            {v.sku}
                          </span>
                          <span className="font-bold text-[#ffc48c]">
                            {v.stock} left
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6">
                  <h2 className="font-display text-2xl uppercase text-[#dcc8ff]">
                    Recent Sentinel IDS Events
                  </h2>
                  <div className="mt-4 max-h-64 space-y-2 overflow-y-auto text-xs">
                    {data.sentinel.events.slice(0, 8).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded-xl bg-[#070b08] px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-bold text-[#f5efe2]">
                            {ev.eventType}
                          </span>{" "}
                          <span className="text-[#f5efe2]/60">
                            · {ev.ipAddress} · {ev.path}
                          </span>
                        </div>
                        <span className="rounded-full bg-[#9c7be0]/20 px-2 py-0.5 text-[10px] font-bold text-[#dcc8ff]">
                          {ev.severity}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CATALOG & INVENTORY CRUD */}
          {tab === "catalog" && (
            <div className="space-y-8">
              <form
                onSubmit={handleCreatePlant}
                className="rounded-3xl border border-[#95d5b2]/30 bg-[#0b140e] p-6"
              >
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase text-[#95d5b2]">
                  <Plus className="h-5 w-5" />
                  Add New Plant or Supply
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Plant Name (e.g. Bird of Paradise)"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={newScientific}
                    onChange={(e) => setNewScientific(e.target.value)}
                    placeholder="Scientific Species"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    value={newImage}
                    onChange={(e) => setNewImage(e.target.value)}
                    placeholder="Product photo URL (https)"
                    className="rounded-xl border border-white/15 px-3 py-2 text-xs"
                  />
                  <input
                    value={newTagline}
                    onChange={(e) => setNewTagline(e.target.value)}
                    placeholder="Short botanical tagline"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    placeholder="Base Price ₹"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(Number(e.target.value))}
                    placeholder="Initial Stock"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <input
                    value={newLight}
                    onChange={(e) => setNewLight(e.target.value)}
                    placeholder="Light requirement"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <input
                    value={newWater}
                    onChange={(e) => setNewWater(e.target.value)}
                    placeholder="Watering cadence"
                    className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-3">
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={newPetSafe}
                        onChange={(e) => setNewPetSafe(e.target.checked)}
                        className="accent-[#95d5b2]"
                      />
                      Pet-Safe
                    </label>
                    <button
                      type="submit"
                      className="cursor-pointer rounded-full bg-[#f5efe2] px-4 py-2 text-xs font-bold text-[#151510]"
                    >
                      Publish Item
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-3">
                <div className="tools panel">
                  <input
                    placeholder="Search name, category or SKU"
                    value={stockQuery}
                    onChange={(e) => setStockQuery(e.target.value)}
                  />
                  <select
                    aria-label="Inventory filter"
                    value={stockMode}
                    onChange={(e) => setStockMode(e.target.value)}
                  >
                    {[
                      "All stock",
                      "Low stock",
                      "Sold out",
                      "Hidden",
                      "Featured",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <span>
                    {products.length}{" "}
                    {products.length === 1 ? "product" : "products"}
                  </span>
                  <button
                    className="pill"
                    onClick={() =>
                      download("stock", [
                        [
                          "Product",
                          "SKU",
                          "Size",
                          "Price INR",
                          "Stock",
                          "Visible",
                        ],
                        ...products.flatMap((p) =>
                          p.variants.map((v) => [
                            p.name,
                            v.sku,
                            v.potSize,
                            v.priceInr,
                            v.stock,
                            p.isActive ? "Yes" : "No",
                          ]),
                        ),
                      ])
                    }
                  >
                    Stock CSV
                  </button>
                </div>
                {products.map((p) => (
                  <AdminPlantRow
                    key={p.id + JSON.stringify(p.variants)}
                    onToggle={(field) => toggle(p, field)}
                    plant={p}
                    onSaveVariant={handleUpdateVariant}
                    onDelete={() => handleDeletePlant(p.id, p.name)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ORDERS QUEUE */}
          {tab === "orders" && (
            <div className="space-y-4">
              <div className="tools panel">
                <input
                  placeholder="Search order, customer or item"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                />
                <select
                  value={stage}
                  aria-label="Order status"
                  onChange={(e) => setStage(e.target.value)}
                >
                  {[
                    "All statuses",
                    "pending",
                    "confirmed",
                    "packed",
                    "shipped",
                    "delivered",
                    "cancelled",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <select
                  value={method}
                  aria-label="Fulfillment method"
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option>All methods</option>
                  <option value="NURSERY_PICKUP">Pickup</option>
                  <option value="PAY_ON_DELIVERY">Delivery</option>
                </select>
                <span>{queue.length} orders</span>
                <button
                  className="pill"
                  onClick={() =>
                    download("orders", [
                      [
                        "Order number",
                        "Date IST",
                        "Status",
                        "Method",
                        "Payment",
                        "Total INR",
                      ],
                      ...queue.map((o) => [
                        o.orderNumber,
                        istDate(Date.parse(o.createdAt)),
                        o.status,
                        o.paymentMethod,
                        o.paymentStatus,
                        o.totalInr,
                      ]),
                    ])
                  }
                >
                  Orders CSV
                </button>
              </div>
              {queue.length === 0 ? (
                <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-12 text-center text-xs text-[#f5efe2]/60">
                  No orders match this view.
                </div>
              ) : (
                queue.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-[#f5efe2]">
                          {ord.orderNumber} · {ord.customerName}
                        </p>
                        <p className="text-[#f5efe2]/60">
                          {ord.customerEmail} · {ord.customerPhone}
                        </p>
                        <p className="mt-2 break-words">
                          {ord.paymentMethod === "NURSERY_PICKUP"
                            ? "Pickup at nursery"
                            : [
                                ord.address.line1,
                                ord.address.line2,
                                ord.address.city,
                                ord.address.state,
                                ord.address.pincode,
                              ]
                                .filter(Boolean)
                                .join(", ")}
                        </p>
                        {ord.notes && (
                          <p className="mt-2 break-words text-[#ffc48c]">
                            {ord.notes}
                          </p>
                        )}
                        <p className="mt-1 text-[#95d5b2]">
                          Items:{" "}
                          {ord.items
                            .map(
                              (i) => `${i.plantName} (${i.potSize}) × ${i.qty}`,
                            )
                            .join(", ")}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-base font-bold text-[#f5efe2]">
                          ₹{ord.totalInr}
                        </span>
                        <select
                          aria-label={"Update " + ord.orderNumber}
                          disabled={["delivered", "cancelled"].includes(
                            ord.status,
                          )}
                          value={ord.status}
                          onChange={(e) =>
                            handleOrderStatus(ord.id, e.target.value)
                          }
                          className="rounded-full border border-[#95d5b2]/45 bg-[#122018] px-3.5 py-2 text-xs font-semibold text-[#95d5b2]"
                        >
                          {[
                            "pending",
                            "confirmed",
                            "packed",
                            "shipped",
                            "delivered",
                            "cancelled",
                          ]
                            .filter(
                              (s) =>
                                ord.paymentMethod !== "NURSERY_PICKUP" ||
                                s !== "shipped",
                            )
                            .map((s) => (
                              <option key={s} value={s}>
                                {ord.paymentMethod === "NURSERY_PICKUP" &&
                                s === "delivered"
                                  ? "COLLECTED"
                                  : s.toUpperCase()}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* REALTIME CUSTOMER CHAT INBOX */}
          {tab === "chat" && (
            <div className="grid h-[540px] overflow-hidden rounded-3xl border border-[#f5efe2]/15 bg-[#0b120e] lg:grid-cols-12">
              <div className="border-r border-[#f5efe2]/10 p-4 lg:col-span-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#95d5b2]">
                  Customer Threads ({threads.length})
                </p>
                <div className="mt-3 space-y-2 overflow-y-auto">
                  {threads.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={`w-full cursor-pointer rounded-2xl border p-3 text-left text-xs ${
                        activeThreadId === t.id
                          ? "border-[#95d5b2] bg-[#13221a]"
                          : "border-[#f5efe2]/10 bg-[#070b08]"
                      }`}
                    >
                      <div className="flex justify-between">
                        <span className="font-bold text-[#f5efe2]">
                          {t.customerName}
                        </span>
                        {t.unreadAdminCount > 0 && (
                          <span className="rounded-full bg-[#ff7fb0] px-2 text-[10px] font-bold text-[#151510]">
                            {t.unreadAdminCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#f5efe2]/60">
                        {t.subject}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col lg:col-span-8">
                <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
                  {activeMessages.map((m) => {
                    const isStaff =
                      m.senderRole === "admin" || m.senderRole === "staff";
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          isStaff ? "items-end" : "items-start"
                        }`}
                      >
                        <span className="mb-1 text-[10px] text-[#f5efe2]/45">
                          {m.senderName} ({m.senderRole})
                        </span>
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                            isStaff
                              ? "bg-[#52b788] text-[#08100b]"
                              : "border border-[#f5efe2]/15 bg-[#121c16] text-[#f5efe2]"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={handleSendAdminReply}
                  className="flex gap-2 border-t border-[#f5efe2]/10 p-4"
                >
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to customer as Planeria Botanist..."
                    className="flex-1 rounded-full border border-[#f5efe2]/15 bg-[#060907] px-4 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f5efe2] px-5 py-2 text-xs font-bold text-[#151510]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* USERS & COUPONS */}
          {tab === "customers" && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h2 className="font-display text-2xl uppercase">
                  Registered Users &amp; Staff Roles
                </h2>
                {data.customers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f5efe2]/12 bg-[#0b120e] p-4 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#f5efe2]">
                        {u.name}{" "}
                        {u.lockedUntil && (
                          <span className="ml-2 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-300">
                            LOCKED
                          </span>
                        )}
                      </p>
                      <p className="text-[#f5efe2]/60">
                        {u.email} ·{" "}
                        {u.emailVerified ? "Verified" : "Unverified"} · Failed
                        attempts: {u.failedLoginCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {u.lockedUntil && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSentinelAction({
                              action: "unlock_user",
                              userId: u.id,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#95d5b2]/20 px-3 py-1 text-[11px] font-semibold text-[#95d5b2]"
                        >
                          <LockOpen className="h-3 w-3" />
                          Unlock
                        </button>
                      )}
                      {user.role === "admin" && (
                        <select
                          value={u.role}
                          onChange={(e) =>
                            handleSentinelAction({
                              action: "set_role",
                              userId: u.id,
                              role: e.target.value,
                            })
                          }
                          className="rounded-full border border-[#f5efe2]/20 bg-[#060907] px-3 py-1 text-xs"
                        >
                          <option value="customer">customer</option>
                          <option value="staff">staff</option>
                          <option value="admin">admin</option>
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4 lg:col-span-5">
                <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                  <Tag className="h-5 w-5 text-[#ffc48c]" />
                  Promo Coupons
                </h2>
                <form
                  onSubmit={handleCreateCoupon}
                  className="space-y-2.5 rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5 text-xs"
                >
                  <input
                    required
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value.toUpperCase())}
                    placeholder="Coupon Code (e.g. MONSOON15)"
                    className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
                  />
                  <input
                    required
                    value={cDesc}
                    onChange={(e) => setCDesc(e.target.value)}
                    placeholder="Description"
                    className="w-full rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={cType}
                      onChange={(e) =>
                        setCType(e.target.value as "PERCENT" | "FLAT")
                      }
                      className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
                    >
                      <option value="PERCENT">Percent (%)</option>
                      <option value="FLAT">Flat (₹)</option>
                    </select>
                    <input
                      type="number"
                      required
                      value={cVal}
                      onChange={(e) => setCVal(Number(e.target.value))}
                      className="rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-[#f5efe2] py-2.5 font-bold text-[#151510]"
                  >
                    Create Coupon
                  </button>
                </form>

                {data.coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-2xl border border-[#f5efe2]/12 bg-[#0b120e] p-4 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#ffc48c]">{c.code}</p>
                      <p className="text-[#f5efe2]/65">{c.description}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        c.isActive
                          ? "bg-[#52b788]/20 text-[#95d5b2]"
                          : "bg-[#f5efe2]/10 text-[#f5efe2]/50"
                      }`}
                    >
                      {c.isActive ? "ACTIVE" : "PAUSED"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SENTINEL IDS SECURITY CENTER */}
          {tab === "sentinel" && (
            <div className="space-y-8">
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-3xl border border-[#9c7be0]/35 bg-[#120e1b] p-6 lg:col-span-5">
                  <h2 className="font-display flex items-center gap-2 text-2xl uppercase text-[#dcc8ff]">
                    <Ban className="h-5 w-5" />
                    Blocked IP Firewall
                  </h2>
                  <div className="mt-4 flex gap-2">
                    <input
                      value={blockIpInput}
                      onChange={(e) => setBlockIpInput(e.target.value)}
                      placeholder="IP Address (e.g. 203.0.113.42)"
                      className="flex-1 rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                    />
                    <input
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Reason"
                      className="flex-1 rounded-xl border border-[#f5efe2]/15 bg-[#060907] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!blockIpInput.trim()) return;
                        handleSentinelAction({
                          action: "block_ip",
                          ipAddress: blockIpInput.trim(),
                          reason: blockReason.trim() || "Manual Sentinel block",
                        });
                        setBlockIpInput("");
                        setBlockReason("");
                      }}
                      className="cursor-pointer rounded-xl bg-[#ff7fb0] px-4 py-2 text-xs font-bold text-[#151510]"
                    >
                      Block
                    </button>
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    {data.sentinel.blockedIps.length === 0 ? (
                      <p className="text-[#f5efe2]/60">
                        No blocked IPs active.
                      </p>
                    ) : (
                      data.sentinel.blockedIps.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between rounded-xl bg-[#08060c] px-3.5 py-2.5"
                        >
                          <div>
                            <p className="font-bold text-[#ff7fb0]">
                              {b.ipAddress}
                            </p>
                            <p className="text-[11px] text-[#f5efe2]/60">
                              {b.reason}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleSentinelAction({
                                action: "unblock_ip",
                                ipAddress: b.ipAddress,
                              })
                            }
                            className="cursor-pointer rounded-full border border-[#f5efe2]/20 px-3 py-1 text-[11px] hover:bg-[#f5efe2]/10"
                          >
                            Unblock
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6 lg:col-span-7">
                  <h2 className="font-display flex items-center gap-2 text-2xl uppercase">
                    <AlertTriangle className="h-5 w-5 text-[#ffc48c]" />
                    Sentinel Intrusion Events
                  </h2>
                  <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto text-xs">
                    {data.sentinel.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f5efe2]/10 bg-[#060907] p-3.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#f5efe2]">
                              {ev.eventType}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                ev.severity === "CRITICAL"
                                  ? "bg-rose-500/25 text-rose-200"
                                  : ev.severity === "HIGH"
                                    ? "bg-amber-500/25 text-amber-200"
                                    : "bg-[#9c7be0]/20 text-[#dcc8ff]"
                              }`}
                            >
                              {ev.severity}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#f5efe2]/65">
                            IP: {ev.ipAddress} · Rule: {ev.ruleTriggered} ·
                            Path: {ev.path}
                          </p>
                          {ev.payloadExcerpt && (
                            <p className="mt-1 truncate max-w-md text-[10px] text-[#f5efe2]/45">
                              {ev.payloadExcerpt}
                            </p>
                          )}
                        </div>
                        {!ev.resolved ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleSentinelAction({
                                action: "resolve_event",
                                eventId: ev.id,
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#95d5b2]/35 px-3 py-1 text-[11px] text-[#95d5b2]"
                          >
                            <Check className="h-3 w-3" />
                            Resolve
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#95d5b2]/65">
                            <ShieldCheck className="h-3 w-3" />
                            Resolved
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Immutable Admin Audit Log */}
              <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-6">
                <h2 className="font-display text-2xl uppercase">
                  Immutable Admin Audit Trail
                </h2>
                <div className="mt-4 max-h-72 space-y-2 overflow-y-auto text-xs">
                  {data.sentinel.auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#070b08] px-4 py-2.5"
                    >
                      <div>
                        <span className="font-bold text-[#95d5b2]">
                          {a.action}
                        </span>{" "}
                        <span className="text-[#f5efe2]/85">— {a.summary}</span>
                      </div>
                      <span className="text-[11px] text-[#f5efe2]/50">
                        {a.actorEmail} · {a.ipAddress} ·{" "}
                        {new Date(a.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function AdminPlantRow({
  onToggle,
  plant,
  onSaveVariant,
  onDelete,
}: {
  plant: PlantDTO;
  onToggle: (field: "isFeatured" | "isActive") => void;
  onSaveVariant: (
    plantId: string,
    variantId: string,
    priceInr: number,
    stock: number,
  ) => void;
  onDelete: () => void;
}) {
  const [edits, setEdits] = useState<
    Record<string, { priceInr: number; stock: number }>
  >(() =>
    Object.fromEntries(
      plant.variants.map((v) => [
        v.id,
        { priceInr: v.priceInr, stock: v.stock },
      ]),
    ),
  );

  return (
    <div className="rounded-3xl border border-[#f5efe2]/12 bg-[#0b120e] p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#f5efe2]">
            {plant.name}{" "}
            <span className="italic font-normal text-[#95d5b2]">
              ({plant.scientificName})
            </span>
          </p>
          <p className="text-[#f5efe2]/55">{plant.categoryName}</p>
        </div>
        <div className="tools">
          <button className="pill" onClick={() => onToggle("isActive")}>
            {plant.isActive ? "Hide from shop" : "Show in shop"}
          </button>
          <button className="pill" onClick={() => onToggle("isFeatured")}>
            {plant.isFeatured ? "Unfeature" : "Feature"}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-500/30 px-3 py-1 text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 md:grid-cols-3">
        {plant.variants.map((v) => {
          const val = edits[v.id] || { priceInr: v.priceInr, stock: v.stock };
          return (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f5efe2]/10 bg-[#060907] p-3"
            >
              <div>
                <p className="font-semibold text-[#f5efe2]">{v.potSize}</p>
                <p className="text-[10px] text-[#f5efe2]/50">{v.sku}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-[10px] text-[#f5efe2]/60">
                  ₹
                  <input
                    type="number"
                    value={val.priceInr}
                    onChange={(e) =>
                      setEdits((prev) => ({
                        ...prev,
                        [v.id]: { ...val, priceInr: Number(e.target.value) },
                      }))
                    }
                    className="ml-1 w-16 rounded-lg border border-[#f5efe2]/15 bg-[#0e1511] px-1.5 py-1 text-xs text-[#f5efe2]"
                  />
                </label>
                <label className="text-[10px] text-[#f5efe2]/60">
                  Qty
                  <input
                    type="number"
                    value={val.stock}
                    onChange={(e) =>
                      setEdits((prev) => ({
                        ...prev,
                        [v.id]: { ...val, stock: Number(e.target.value) },
                      }))
                    }
                    className="ml-1 w-14 rounded-lg border border-[#f5efe2]/15 bg-[#0e1511] px-1.5 py-1 text-xs text-[#f5efe2]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onSaveVariant(plant.id, v.id, val.priceInr, val.stock)
                  }
                  className="cursor-pointer rounded-lg bg-[#95d5b2]/20 px-2.5 py-1 text-[11px] font-semibold text-[#95d5b2] hover:bg-[#95d5b2]/35"
                >
                  Save
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
