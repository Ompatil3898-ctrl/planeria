import {
  pgTable,
  text,
  integer, boolean, timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// 1. Better Auth Core Tables (+ Planeria role/security columns on `user`)
// ---------------------------------------------------------------------------
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified")
    .notNull()
    .default(false),
  image: text("image"),
  role: text("role").notNull().default("customer"), // 'customer' | 'admin' | 'staff'
  phone: text("phone"),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", {withTimezone: true}),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
  updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", {withTimezone: true}).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
  updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {withTimezone: true}),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {withTimezone: true}),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
  updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", {withTimezone: true}).notNull(),
  createdAt: timestamp("created_at", {withTimezone: true}),
  updatedAt: timestamp("updated_at", {withTimezone: true}),
});

// ---------------------------------------------------------------------------
// 2. Planeria Catalog & Variants
// ---------------------------------------------------------------------------
export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  kind: text("kind").notNull().default("plant"), // 'plant' | 'supply'
  displayOrder: integer("display_order").notNull().default(0),
});

export const plants = pgTable(
  "plants",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    scientificName: text("scientific_name").notNull(),
    shortTagline: text("short_tagline").notNull(),
    description: text("description").notNull(),
    careGuide: text("care_guide").notNull(),
    light: text("light").notNull(), // 'Low Light' | 'Bright Indirect' | 'Full Sun' | 'Partial Sun' | 'N/A'
    water: text("water").notNull(),
    humidity: text("humidity").notNull(),
    soil: text("soil").notNull(),
    temperature: text("temperature").notNull(),
    petSafe: boolean("pet_safe").notNull().default(false),
    difficulty: text("difficulty").notNull().default("Easy"), // 'Very Easy' | 'Easy' | 'Moderate' | 'Supply'
    origin: text("origin").notNull().default("India"),
    benefits: text("benefits").notNull(), // JSON array of strings
    accentColor: text("accent_color").notNull().default("#52B788"),
    imageUrl: text("image_url").notNull(),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    likesCount: integer("likes_count").notNull().default(0),
    createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
    updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
  },
  (table) => [
    index("plants_category_idx").on(table.categoryId),
    index("plants_active_idx").on(table.isActive),
  ]
);

export const plantVariants = pgTable(
  "plant_variants",
  {
    id: text("id").primaryKey(),
    plantId: text("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    potSize: text("pot_size").notNull(), // 'Small' | 'Medium' | 'Large' | 'Standard'
    label: text("label").notNull(),
    priceInr: integer("price_inr").notNull(),
    mrpInr: integer("mrp_inr").notNull(),
    stock: integer("stock").notNull().default(20),
    sku: text("sku").notNull().unique(),
    dimensions: text("dimensions").notNull().default("4-inch pot"),
    isDefault: boolean("is_default").notNull().default(false),
  },
  (table) => [index("variants_plant_idx").on(table.plantId)]
);

// ---------------------------------------------------------------------------
// 3. Wishlist (Like feature) & Database-Synced Cart
// ---------------------------------------------------------------------------
export const wishlist = pgTable(
  "wishlist",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    plantId: text("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
  },
  (table) => [
    uniqueIndex("wishlist_user_plant_unique").on(table.userId, table.plantId),
  ]
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    variantId: text("variant_id")
      .notNull()
      .references(() => plantVariants.id, { onDelete: "cascade" }),
    qty: integer("qty").notNull().default(1),
    updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
  },
  (table) => [
    uniqueIndex("cart_user_variant_unique").on(table.userId, table.variantId),
  ]
);

// ---------------------------------------------------------------------------
// 4. Customer Addresses, Coupons, Orders & Reviews
// ---------------------------------------------------------------------------
export const addresses = pgTable("addresses", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  label: text("label").notNull().default("Home"),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  line1: text("line1").notNull(),
  line2: text("line2"),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pincode: text("pincode").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const coupons = pgTable("coupons", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description").notNull(),
  discountType: text("discount_type").notNull(), // 'PERCENT' | 'FLAT'
  discountValue: integer("discount_value").notNull(),
  minOrderInr: integer("min_order_inr").notNull().default(0),
  maxDiscountInr: integer("max_discount_inr"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    orderNumber: text("order_number").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    addressSnapshot: text("address_snapshot").notNull(), // JSON
    status: text("status").notNull().default("pending"), // 'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled'
    paymentMethod: text("payment_method").notNull().default("PAY_ON_DELIVERY"), // 'PAY_ON_DELIVERY' | 'NURSERY_PICKUP'
    paymentStatus: text("payment_status").notNull().default("pay_on_delivery"),
    subtotalInr: integer("subtotal_inr").notNull(),
    discountInr: integer("discount_inr").notNull().default(0),
    shippingInr: integer("shipping_inr").notNull().default(0),
    totalInr: integer("total_inr").notNull(),
    couponCode: text("coupon_code"),
    notes: text("notes"),
    createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
    updatedAt: timestamp("updated_at", {withTimezone: true}).notNull(),
  },
  (table) => [index("orders_user_idx").on(table.userId)]
);

export const orderItems = pgTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  plantId: text("plant_id").notNull(),
  variantId: text("variant_id").notNull(),
  plantName: text("plant_name").notNull(),
  scientificName: text("scientific_name").notNull(),
  potSize: text("pot_size").notNull(),
  sku: text("sku").notNull(),
  unitPriceInr: integer("unit_price_inr").notNull(),
  qty: integer("qty").notNull(),
  lineTotalInr: integer("line_total_inr").notNull(),
});

export const reviews = pgTable("reviews", {
  id: text("id").primaryKey(),
  plantId: text("plant_id")
    .notNull()
    .references(() => plants.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  authorName: text("author_name").notNull(),
  rating: integer("rating").notNull(),
  title: text("title").notNull(),
  comment: text("comment").notNull(),
  verifiedPurchase: boolean("verified_purchase")
    .notNull()
    .default(false),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

// ---------------------------------------------------------------------------
// 5. Real-Time Customer <-> Admin Support Chatbox
// ---------------------------------------------------------------------------
export const chatThreads = pgTable("chat_threads", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  subject: text("subject").notNull().default("Plant Care & Order Support"),
  status: text("status").notNull().default("open"), // 'open' | 'resolved'
  unreadAdminCount: integer("unread_admin_count").notNull().default(0),
  unreadCustomerCount: integer("unread_customer_count").notNull().default(0),
  lastMessageAt: timestamp("last_message_at", {withTimezone: true}).notNull(),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const chatMessages = pgTable("chat_messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id")
    .notNull()
    .references(() => chatThreads.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull(),
  senderRole: text("sender_role").notNull(), // 'customer' | 'admin' | 'staff'
  senderName: text("sender_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

// ---------------------------------------------------------------------------
// 6. Sentinel IDS (Intrusion Detection System) & Audit Logging + Dev Mail Outbox
// ---------------------------------------------------------------------------
export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").notNull(),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  summary: text("summary").notNull(),
  ipAddress: text("ip_address").notNull(),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const securityEvents = pgTable(
  "security_events",
  {
    id: text("id").primaryKey(),
    eventType: text("event_type").notNull(), // 'SQLI_ATTEMPT' | 'XSS_ATTEMPT' | 'PATH_TRAVERSAL' | 'BRUTE_FORCE' | 'ACCOUNT_LOCKED' | 'RATE_LIMIT' | 'ADMIN_PROBE' | 'CHECKOUT_ANOMALY' | 'IP_BLOCKED' | 'SUSPICIOUS_UA'
    severity: text("severity").notNull(), // 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    ipAddress: text("ip_address").notNull(),
    userAgent: text("user_agent").notNull(),
    path: text("path").notNull(),
    email: text("email"),
    userId: text("user_id"),
    ruleTriggered: text("rule_triggered").notNull(),
    payloadExcerpt: text("payload_excerpt"),
    blocked: boolean("blocked").notNull().default(false),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
  },
  (table) => [index("security_events_created_idx").on(table.createdAt)]
);

export const blockedIps = pgTable("blocked_ips", {
  id: text("id").primaryKey(),
  ipAddress: text("ip_address").notNull().unique(),
  reason: text("reason").notNull(),
  blockedBy: text("blocked_by").notNull().default("sentinel-ids"),
  expiresAt: timestamp("expires_at", {withTimezone: true}),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const emailOutbox = pgTable("email_outbox", {
  id: text("id").primaryKey(),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  textBody: text("text_body").notNull(),
  kind: text("kind").notNull(), // 'verify_email' | 'reset_password' | 'order_confirmation' | 'security_alert'
  providerUsed: text("provider_used").notNull(),
  status: text("status").notNull().default("sent"),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull(),
});

export const gardenPreferences = pgTable("garden_preferences", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  light: text("light").notNull(),
  easy: boolean("easy").notNull(),
  petSafe: boolean("pet_safe").notNull(),
  budget: integer("budget").notNull(),
});
