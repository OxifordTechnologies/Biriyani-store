import {
  boolean,
  date,
  decimal,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. Auth, RBAC, Audit & System Configuration
// ============================================================================

export const USER_ROLES = ["super_admin", "manager", "staff"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const userRoleEnum = pgEnum("user_role", USER_ROLES);

export const NOTIFICATION_TYPES = [
  "new_order",
  "low_ingredient_stock",
  "low_biryani_stock",
  "payment_confirmation",
  "order_status_change",
  "party_enquiry",
  "expense_spike",
  "daily_summary",
  "pending_order",
  "excessive_wastage",
  "system",
] as const;
export const notificationTypeEnum = pgEnum("notification_type", NOTIFICATION_TYPES);
export const notificationSeverityEnum = pgEnum("notification_severity", [
  "info",
  "warning",
  "critical",
]);

export const INGREDIENT_MOVEMENT_TYPES = [
  "opening",
  "purchase",
  "used",
  "wasted",
  "adjustment",
] as const;
export const ingredientMovementTypeEnum = pgEnum(
  "ingredient_movement_type",
  INGREDIENT_MOVEMENT_TYPES,
);

export const EXPENSE_CATEGORIES = [
  "rice",
  "chicken",
  "beef",
  "cooking_oil",
  "onion",
  "tomato",
  "spices_masala",
  "vegetables",
  "gas",
  "electricity",
  "packaging_boxes",
  "carry_bags",
  "transportation",
  "delivery_charges",
  "labour_salary",
  "marketing",
  "maintenance",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const expenseCategoryEnum = pgEnum("expense_category", EXPENSE_CATEGORIES);

export const PAYMENT_METHODS = [
  "cash",
  "upi",
  "bank_transfer",
  "card",
  "credit",
] as const;
export const paymentMethodEnum = pgEnum("payment_method", PAYMENT_METHODS);

export const OFFER_TYPES = [
  "percentage",
  "fixed",
  "first_order",
  "bogo",
  "combo",
  "free_delivery",
  "festival",
  "limited_stock",
] as const;
export const offerTypeEnum = pgEnum("offer_type", OFFER_TYPES);

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const orderStatusEnum = pgEnum("order_status", ORDER_STATUSES);

export const ORDER_SOURCES = [
  "website",
  "qr_code",
  "whatsapp",
  "walk_in",
  "phone",
  "instagram",
] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];
export const orderSourceEnum = pgEnum("order_source", ORDER_SOURCES);

export const orderFulfillmentEnum = pgEnum("order_fulfillment", [
  "delivery",
  "pickup",
]);
export const saleFulfillmentEnum = pgEnum("sale_fulfillment", [
  "delivery",
  "pickup",
  "dine_in",
]);
export const orderPaymentMethodEnum = pgEnum("order_payment_method", ["cod"]);
export const partyStatusEnum = pgEnum("party_status", [
  "new",
  "contacted",
  "quoted",
  "confirmed",
  "completed",
  "cancelled",
]);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 191 }).notNull(),
    phone: varchar("phone", { length: 24 }),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: userRoleEnum("role").notNull().default("staff"),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    idHash: varchar("id_hash", { length: 64 }).primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sessions_user_idx").on(table.userId),
    index("sessions_expires_idx").on(table.expiresAt),
  ],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    identifier: varchar("identifier", { length: 191 }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }).notNull(),
    succeeded: boolean("succeeded").notNull().default(false),
    attemptedAt: timestamp("attempted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("login_attempts_lookup_idx").on(
      table.identifier,
      table.ipAddress,
      table.attemptedAt,
    ),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    userEmail: varchar("user_email", { length: 191 }),
    userRole: varchar("user_role", { length: 32 }),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: varchar("entity_id", { length: 64 }),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    index("audit_logs_created_idx").on(table.createdAt),
  ],
);

export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey(),
  businessName: varchar("business_name", { length: 120 })
    .notNull()
    .default("Chankile Biriyani"),
  businessNameMl: varchar("business_name_ml", { length: 120 })
    .notNull()
    .default("ചങ്കിലെ ബിരിയാണി"),
  logoUrl: varchar("logo_url", { length: 255 })
    .notNull()
    .default("/assets/images/logo.webp"),
  phone: varchar("phone", { length: 32 }).notNull().default("+91 85472 51619"),
  whatsappNumber: varchar("whatsapp_number", { length: 24 })
    .notNull()
    .default("919656567490"),
  address: text("address"),
  mapEmbedUrl: text("map_embed_url"),
  openingTime: varchar("opening_time", { length: 5 }).notNull().default("10:00"),
  closingTime: varchar("closing_time", { length: 5 }).notNull().default("18:00"),
  deliveryAvailable: boolean("delivery_available").notNull().default(true),
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }),
  freeDeliveryMinAmount: decimal("free_delivery_min_amount", {
    precision: 10,
    scale: 2,
  }),
  extraCharge: decimal("extra_charge", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  orderingPaused: boolean("ordering_paused").notNull().default(false),
  pauseReason: varchar("pause_reason", { length: 255 }),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  heroHeading: varchar("hero_heading", { length: 160 })
    .notNull()
    .default("A little more joy in every bite."),
  heroSubheading: varchar("hero_subheading", { length: 255 })
    .notNull()
    .default(
      "Fragrant rice, slow-cooked spices and the kind of comfort that brings everyone to the table.",
    ),
  announcementText: varchar("announcement_text", { length: 255 })
    .notNull()
    .default("പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ് • Freshly prepared daily until 6:00 PM"),
  socialLinks: jsonb("social_links").$type<Record<string, string>>(),
  updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    type: notificationTypeEnum("type").notNull().default("system"),
    severity: notificationSeverityEnum("severity").notNull().default("info"),
    title: varchar("title", { length: 160 }).notNull(),
    message: text("message").notNull(),
    linkUrl: varchar("link_url", { length: 255 }),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("notifications_read_idx").on(table.isRead, table.createdAt)],
);

// ============================================================================
// 2. Menu & Catalog
// ============================================================================

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull(),
    nameEn: varchar("name_en", { length: 100 }).notNull(),
    nameMl: varchar("name_ml", { length: 120 }),
    description: varchar("description", { length: 255 }),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("categories_slug_unique").on(table.slug)],
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    slug: varchar("slug", { length: 100 }).notNull(),
    nameEn: varchar("name_en", { length: 140 }).notNull(),
    nameMl: varchar("name_ml", { length: 160 }),
    description: text("description"),
    imageUrl: varchar("image_url", { length: 255 }),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    offerPrice: decimal("offer_price", { precision: 10, scale: 2 }),
    badge: varchar("badge", { length: 60 }),
    prepTimeMinutes: integer("prep_time_minutes").notNull().default(20),
    isAvailable: boolean("is_available").notNull().default(true),
    isEnabled: boolean("is_enabled").notNull().default(true),
    isPopular: boolean("is_popular").notNull().default(false),
    isBiryaniItem: boolean("is_biryani_item").notNull().default(false),
    trackDailyStock: boolean("track_daily_stock").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("products_slug_unique").on(table.slug),
    index("products_category_idx").on(table.categoryId),
  ],
);

export const productPortions = pgTable(
  "product_portions",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 80 }).notNull(),
    labelMl: varchar("label_ml", { length: 100 }),
    priceDelta: decimal("price_delta", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    stockUnits: decimal("stock_units", { precision: 6, scale: 2 })
      .notNull()
      .default("1.00"),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("portions_product_idx").on(table.productId)],
);

export const productAddons = pgTable(
  "product_addons",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    nameEn: varchar("name_en", { length: 100 }).notNull(),
    nameMl: varchar("name_ml", { length: 120 }),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [index("addons_product_idx").on(table.productId)],
);

// ============================================================================
// 3. Inventory, Daily Biryani Production, Suppliers & Recipes
// ============================================================================

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 140 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  address: text("address"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const ingredients = pgTable(
  "ingredients",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 140 }).notNull(),
    category: varchar("category", { length: 64 }).notNull().default("other"),
    unit: varchar("unit", { length: 24 }).notNull().default("kg"),
    openingStock: decimal("opening_stock", { precision: 12, scale: 3 })
      .notNull()
      .default("0.000"),
    currentStock: decimal("current_stock", { precision: 12, scale: 3 })
      .notNull()
      .default("0.000"),
    lowStockThreshold: decimal("low_stock_threshold", { precision: 12, scale: 3 })
      .notNull()
      .default("0.000"),
    unitCost: decimal("unit_cost", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    expiryDate: date("expiry_date", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("ingredients_name_unique").on(table.name)],
);

export const ingredientMovements = pgTable(
  "ingredient_movements",
  {
    id: serial("id").primaryKey(),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    movementType: ingredientMovementTypeEnum("movement_type").notNull(),
    quantity: decimal("quantity", { precision: 12, scale: 3 }).notNull(),
    unitCost: decimal("unit_cost", { precision: 12, scale: 2 }),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    referenceType: varchar("reference_type", { length: 40 }),
    referenceId: integer("reference_id"),
    notes: text("notes"),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ing_mov_ingredient_idx").on(table.ingredientId, table.businessDate),
  ],
);

export const dailyBiryaniStock = pgTable(
  "daily_biryani_stock",
  {
    id: serial("id").primaryKey(),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    preparedQty: integer("prepared_qty").notNull().default(0),
    reservedQty: integer("reserved_qty").notNull().default(0),
    soldQty: integer("sold_qty").notNull().default(0),
    wastedQty: integer("wasted_qty").notNull().default(0),
    unitCostSnapshot: decimal("unit_cost_snapshot", {
      precision: 10,
      scale: 2,
    }),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("daily_stock_date_product_unique").on(
      table.businessDate,
      table.productId,
    ),
    index("daily_stock_date_idx").on(table.businessDate),
  ],
);

export const recipes = pgTable(
  "recipes",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    batchPortions: integer("batch_portions").notNull().default(1),
    gasCostPerBatch: decimal("gas_cost_per_batch", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    packagingCostPerPortion: decimal("packaging_cost_per_portion", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    labourCostPerBatch: decimal("labour_cost_per_batch", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    targetMarginPercent: decimal("target_margin_percent", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("35.00"),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("recipes_product_unique").on(table.productId)],
);

export const recipeItems = pgTable(
  "recipe_items",
  {
    id: serial("id").primaryKey(),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "restrict" }),
    quantityPerBatch: decimal("quantity_per_batch", {
      precision: 12,
      scale: 3,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("recipe_item_unique").on(table.recipeId, table.ingredientId),
  ],
);

// ============================================================================
// 4. Expenses (All 18 Required Categories)
// ============================================================================

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    expenseTime: varchar("expense_time", { length: 5 }).notNull().default("10:00"),
    itemName: varchar("item_name", { length: 160 }).notNull(),
    category: expenseCategoryEnum("category").notNull(),
    ingredientId: integer("ingredient_id").references(() => ingredients.id, {
      onDelete: "set null",
    }),
    supplierId: integer("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    supplierName: varchar("supplier_name", { length: 140 }),
    quantity: decimal("quantity", { precision: 12, scale: 3 })
      .notNull()
      .default("1.000"),
    unit: varchar("unit", { length: 24 }).notNull().default("unit"),
    unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
    totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cash"),
    receiptUrl: varchar("receipt_url", { length: 255 }),
    notes: text("notes"),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("expenses_date_idx").on(table.businessDate, table.isDeleted),
    index("expenses_category_idx").on(table.category),
    index("expenses_supplier_idx").on(table.supplierId),
  ],
);

// ============================================================================
// 5. Customers, Offers, Orders, Sales Records
// ============================================================================

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 140 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull(),
    whatsapp: varchar("whatsapp", { length: 20 }),
    email: varchar("email", { length: 191 }),
    place: varchar("place", { length: 140 }),
    passwordHash: varchar("password_hash", { length: 255 }),
    addresses: jsonb("addresses").$type<string[]>(),
    birthday: date("birthday", { mode: "string" }),
    loyaltyPoints: integer("loyalty_points").notNull().default(0),
    promoConsent: boolean("promo_consent").notNull().default(false),
    totalOrders: integer("total_orders").notNull().default(0),
    totalSpent: decimal("total_spent", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    lastOrderDate: date("last_order_date", { mode: "string" }),
    isBulkCustomer: boolean("is_bulk_customer").notNull().default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("customers_mobile_unique").on(table.mobile)],
);

export const customerSessions = pgTable(
  "customer_sessions",
  {
    idHash: varchar("id_hash", { length: 64 }).primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("customer_sessions_customer_idx").on(table.customerId),
    index("customer_sessions_expires_idx").on(table.expiresAt),
  ],
);

export const offers = pgTable(
  "offers",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 40 }).notNull(),
    title: varchar("title", { length: 140 }).notNull(),
    description: text("description"),
    type: offerTypeEnum("type").notNull().default("percentage"),
    discountValue: decimal("discount_value", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    maxDiscountAmount: decimal("max_discount_amount", {
      precision: 10,
      scale: 2,
    }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    posterUrl: varchar("poster_url", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("offers_code_unique").on(table.code)],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderCode: varchar("order_code", { length: 40 }).notNull(),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    customerName: varchar("customer_name", { length: 140 }).notNull(),
    customerMobile: varchar("customer_mobile", { length: 20 }).notNull(),
    customerWhatsapp: varchar("customer_whatsapp", { length: 20 }),
    fulfillmentType: orderFulfillmentEnum("fulfillment_type")
      .notNull()
      .default("delivery"),
    deliveryAddress: text("delivery_address"),
    landmark: varchar("landmark", { length: 160 }),
    scheduledDate: date("scheduled_date", { mode: "string" }),
    scheduledTime: varchar("scheduled_time", { length: 5 }),
    spicePreference: varchar("spice_preference", { length: 32 }).default(
      "Normal",
    ),
    cookingInstructions: text("cooking_instructions"),
    subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
    deliveryCharge: decimal("delivery_charge", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    extraCharge: decimal("extra_charge", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    discountAmount: decimal("discount_amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
    offerId: integer("offer_id").references(() => offers.id, {
      onDelete: "set null",
    }),
    couponCode: varchar("coupon_code", { length: 40 }),
    paymentMethod: orderPaymentMethodEnum("payment_method")
      .notNull()
      .default("cod"),
    status: orderStatusEnum("status").notNull().default("pending"),
    source: orderSourceEnum("source").notNull().default("website"),
    assignedStaffId: integer("assigned_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    stockReserved: boolean("stock_reserved").notNull().default(false),
    stockCommitted: boolean("stock_committed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("orders_code_unique").on(table.orderCode),
    index("orders_date_status_idx").on(table.businessDate, table.status),
    index("orders_mobile_idx").on(table.customerMobile),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    productName: varchar("product_name", { length: 140 }).notNull(),
    portionLabel: varchar("portion_label", { length: 80 }),
    addonsJson: jsonb("addons_json").$type<{ name: string; price: number }[]>(),
    quantity: integer("quantity").notNull(),
    unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
    lineTotal: decimal("line_total", { precision: 10, scale: 2 }).notNull(),
    estimatedUnitCost: decimal("estimated_unit_cost", {
      precision: 10,
      scale: 2,
    }),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)],
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 32 }),
    toStatus: orderStatusEnum("to_status").notNull(),
    note: varchar("note", { length: 255 }),
    changedByUserId: integer("changed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("order_status_hist_order_idx").on(table.orderId)],
);

export const salesRecords = pgTable(
  "sales_records",
  {
    id: serial("id").primaryKey(),
    idempotencyKey: varchar("idempotency_key", { length: 80 }).notNull(),
    orderId: integer("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    saleTime: varchar("sale_time", { length: 5 }).notNull().default("12:00"),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    productName: varchar("product_name", { length: 140 }).notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
    discount: decimal("discount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
    costEstimate: decimal("cost_estimate", { precision: 10, scale: 2 }),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cash"),
    fulfillmentType: saleFulfillmentEnum("fulfillment_type")
      .notNull()
      .default("pickup"),
    source: orderSourceEnum("source").notNull().default("walk_in"),
    customerName: varchar("customer_name", { length: 140 }),
    customerMobile: varchar("customer_mobile", { length: 20 }),
    isVoided: boolean("is_voided").notNull().default(false),
    notes: text("notes"),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("sales_idempotency_unique").on(table.idempotencyKey),
    index("sales_date_idx").on(table.businessDate, table.isVoided),
    index("sales_source_idx").on(table.source),
  ],
);

// ============================================================================
// 6. Party Enquiries, Banners & Verified Customer Reviews
// ============================================================================

export const partyEnquiries = pgTable(
  "party_enquiries",
  {
    id: serial("id").primaryKey(),
    customerName: varchar("customer_name", { length: 140 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull(),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    eventDate: date("event_date", { mode: "string" }).notNull(),
    guestCount: integer("guest_count").notNull(),
    itemsRequired: text("items_required"),
    deliveryLocation: text("delivery_location").notNull(),
    specialRequirements: text("special_requirements"),
    status: partyStatusEnum("status").notNull().default("new"),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("party_status_idx").on(table.status, table.eventDate)],
);

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 140 }).notNull(),
  subtitle: varchar("subtitle", { length: 255 }),
  imageUrl: varchar("image_url", { length: 255 }).notNull(),
  ctaLabel: varchar("cta_label", { length: 60 }),
  ctaHref: varchar("cta_href", { length: 255 }),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const customerReviews = pgTable("customer_reviews", {
  id: serial("id").primaryKey(),
  customerName: varchar("customer_name", { length: 120 }).notNull(),
  rating: integer("rating").notNull().default(5),
  comment: text("comment").notNull(),
  source: varchar("source", { length: 40 }).default("whatsapp"),
  isVerified: boolean("is_verified").notNull().default(true),
  isPublished: boolean("is_published").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
