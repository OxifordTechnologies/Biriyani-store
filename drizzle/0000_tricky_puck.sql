CREATE TYPE "public"."expense_category" AS ENUM('rice', 'chicken', 'beef', 'cooking_oil', 'onion', 'tomato', 'spices_masala', 'vegetables', 'gas', 'electricity', 'packaging_boxes', 'carry_bags', 'transportation', 'delivery_charges', 'labour_salary', 'marketing', 'maintenance', 'other');--> statement-breakpoint
CREATE TYPE "public"."ingredient_movement_type" AS ENUM('opening', 'purchase', 'used', 'wasted', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."notification_severity" AS ENUM('info', 'warning', 'critical');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('new_order', 'low_ingredient_stock', 'low_biryani_stock', 'payment_confirmation', 'order_status_change', 'party_enquiry', 'expense_spike', 'daily_summary', 'pending_order', 'excessive_wastage', 'system');--> statement-breakpoint
CREATE TYPE "public"."offer_type" AS ENUM('percentage', 'fixed', 'first_order', 'bogo', 'combo', 'free_delivery', 'festival', 'limited_stock');--> statement-breakpoint
CREATE TYPE "public"."order_fulfillment" AS ENUM('delivery', 'pickup');--> statement-breakpoint
CREATE TYPE "public"."order_payment_method" AS ENUM('cod');--> statement-breakpoint
CREATE TYPE "public"."order_source" AS ENUM('website', 'qr_code', 'whatsapp', 'walk_in', 'phone', 'instagram');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."party_status" AS ENUM('new', 'contacted', 'quoted', 'confirmed', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'upi', 'bank_transfer', 'card', 'credit');--> statement-breakpoint
CREATE TYPE "public"."sale_fulfillment" AS ENUM('delivery', 'pickup', 'dine_in');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('super_admin', 'manager', 'staff');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_email" varchar(191),
	"user_role" varchar(32),
	"action" varchar(80) NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" varchar(64),
	"before_data" jsonb,
	"after_data" jsonb,
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "banners" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(140) NOT NULL,
	"subtitle" varchar(255),
	"image_url" varchar(255) NOT NULL,
	"cta_label" varchar(60),
	"cta_href" varchar(255),
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name_en" varchar(100) NOT NULL,
	"name_ml" varchar(120),
	"description" varchar(255),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_name" varchar(120) NOT NULL,
	"rating" integer DEFAULT 5 NOT NULL,
	"comment" text NOT NULL,
	"source" varchar(40) DEFAULT 'whatsapp',
	"is_verified" boolean DEFAULT true NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"mobile" varchar(20) NOT NULL,
	"whatsapp" varchar(20),
	"email" varchar(191),
	"addresses" jsonb,
	"birthday" date,
	"loyalty_points" integer DEFAULT 0 NOT NULL,
	"promo_consent" boolean DEFAULT false NOT NULL,
	"total_orders" integer DEFAULT 0 NOT NULL,
	"total_spent" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"last_order_date" date,
	"is_bulk_customer" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_biryani_stock" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_date" date NOT NULL,
	"product_id" integer NOT NULL,
	"prepared_qty" integer DEFAULT 0 NOT NULL,
	"reserved_qty" integer DEFAULT 0 NOT NULL,
	"sold_qty" integer DEFAULT 0 NOT NULL,
	"wasted_qty" integer DEFAULT 0 NOT NULL,
	"unit_cost_snapshot" numeric(10, 2),
	"notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_date" date NOT NULL,
	"expense_time" varchar(5) DEFAULT '10:00' NOT NULL,
	"item_name" varchar(160) NOT NULL,
	"category" "expense_category" NOT NULL,
	"ingredient_id" integer,
	"supplier_id" integer,
	"supplier_name" varchar(140),
	"quantity" numeric(12, 3) DEFAULT '1.000' NOT NULL,
	"unit" varchar(24) DEFAULT 'unit' NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"total_amount" numeric(12, 2) NOT NULL,
	"payment_method" "payment_method" DEFAULT 'cash' NOT NULL,
	"receipt_url" varchar(255),
	"notes" text,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"created_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingredient_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"ingredient_id" integer NOT NULL,
	"movement_type" "ingredient_movement_type" NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"unit_cost" numeric(12, 2),
	"business_date" date NOT NULL,
	"reference_type" varchar(40),
	"reference_id" integer,
	"notes" text,
	"created_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingredients" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"category" varchar(64) DEFAULT 'other' NOT NULL,
	"unit" varchar(24) DEFAULT 'kg' NOT NULL,
	"opening_stock" numeric(12, 3) DEFAULT '0.000' NOT NULL,
	"current_stock" numeric(12, 3) DEFAULT '0.000' NOT NULL,
	"low_stock_threshold" numeric(12, 3) DEFAULT '0.000' NOT NULL,
	"unit_cost" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"expiry_date" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"identifier" varchar(191) NOT NULL,
	"ip_address" varchar(64) NOT NULL,
	"succeeded" boolean DEFAULT false NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" "notification_type" DEFAULT 'system' NOT NULL,
	"severity" "notification_severity" DEFAULT 'info' NOT NULL,
	"title" varchar(160) NOT NULL,
	"message" text NOT NULL,
	"link_url" varchar(255),
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(40) NOT NULL,
	"title" varchar(140) NOT NULL,
	"description" text,
	"type" "offer_type" DEFAULT 'percentage' NOT NULL,
	"discount_value" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"min_order_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"max_discount_amount" numeric(10, 2),
	"usage_limit" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"is_active" boolean DEFAULT true NOT NULL,
	"poster_url" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"product_id" integer,
	"product_name" varchar(140) NOT NULL,
	"portion_label" varchar(80),
	"addons_json" jsonb,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	"line_total" numeric(10, 2) NOT NULL,
	"estimated_unit_cost" numeric(10, 2)
);
--> statement-breakpoint
CREATE TABLE "order_status_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"from_status" varchar(32),
	"to_status" "order_status" NOT NULL,
	"note" varchar(255),
	"changed_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_code" varchar(40) NOT NULL,
	"business_date" date NOT NULL,
	"customer_id" integer,
	"customer_name" varchar(140) NOT NULL,
	"customer_mobile" varchar(20) NOT NULL,
	"customer_whatsapp" varchar(20),
	"fulfillment_type" "order_fulfillment" DEFAULT 'delivery' NOT NULL,
	"delivery_address" text,
	"landmark" varchar(160),
	"scheduled_date" date,
	"scheduled_time" varchar(5),
	"spice_preference" varchar(32) DEFAULT 'Normal',
	"cooking_instructions" text,
	"subtotal" numeric(10, 2) NOT NULL,
	"delivery_charge" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"extra_charge" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"discount_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"total_amount" numeric(10, 2) NOT NULL,
	"offer_id" integer,
	"coupon_code" varchar(40),
	"payment_method" "order_payment_method" DEFAULT 'cod' NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"source" "order_source" DEFAULT 'website' NOT NULL,
	"assigned_staff_id" integer,
	"stock_reserved" boolean DEFAULT false NOT NULL,
	"stock_committed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "party_enquiries" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_name" varchar(140) NOT NULL,
	"mobile" varchar(20) NOT NULL,
	"event_type" varchar(64) NOT NULL,
	"event_date" date NOT NULL,
	"guest_count" integer NOT NULL,
	"items_required" text,
	"delivery_location" text NOT NULL,
	"special_requirements" text,
	"status" "party_status" DEFAULT 'new' NOT NULL,
	"admin_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_addons" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"name_en" varchar(100) NOT NULL,
	"name_ml" varchar(120),
	"price" numeric(10, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_portions" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"label" varchar(80) NOT NULL,
	"label_ml" varchar(100),
	"price_delta" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"stock_units" numeric(6, 2) DEFAULT '1.00' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_id" integer NOT NULL,
	"slug" varchar(100) NOT NULL,
	"name_en" varchar(140) NOT NULL,
	"name_ml" varchar(160),
	"description" text,
	"image_url" varchar(255),
	"price" numeric(10, 2) NOT NULL,
	"offer_price" numeric(10, 2),
	"badge" varchar(60),
	"prep_time_minutes" integer DEFAULT 20 NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"is_popular" boolean DEFAULT false NOT NULL,
	"is_biryani_item" boolean DEFAULT false NOT NULL,
	"track_daily_stock" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipe_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipe_id" integer NOT NULL,
	"ingredient_id" integer NOT NULL,
	"quantity_per_batch" numeric(12, 3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"batch_portions" integer DEFAULT 1 NOT NULL,
	"gas_cost_per_batch" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"packaging_cost_per_portion" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"labour_cost_per_batch" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"target_margin_percent" numeric(5, 2) DEFAULT '35.00' NOT NULL,
	"notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"idempotency_key" varchar(80) NOT NULL,
	"order_id" integer,
	"business_date" date NOT NULL,
	"sale_time" varchar(5) DEFAULT '12:00' NOT NULL,
	"product_id" integer,
	"product_name" varchar(140) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	"discount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"total_amount" numeric(10, 2) NOT NULL,
	"cost_estimate" numeric(10, 2),
	"payment_method" "payment_method" DEFAULT 'cash' NOT NULL,
	"fulfillment_type" "sale_fulfillment" DEFAULT 'pickup' NOT NULL,
	"source" "order_source" DEFAULT 'walk_in' NOT NULL,
	"customer_name" varchar(140),
	"customer_mobile" varchar(20),
	"is_voided" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id_hash" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" varchar(64),
	"user_agent" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"business_name" varchar(120) DEFAULT 'Chankile Biriyani' NOT NULL,
	"business_name_ml" varchar(120) DEFAULT 'ചങ്കിലെ ബിരിയാണി' NOT NULL,
	"logo_url" varchar(255) DEFAULT '/assets/images/logo.webp' NOT NULL,
	"phone" varchar(32) DEFAULT '+91 85472 51619' NOT NULL,
	"whatsapp_number" varchar(24) DEFAULT '919656567490' NOT NULL,
	"address" text,
	"map_embed_url" text,
	"opening_time" varchar(5) DEFAULT '10:00' NOT NULL,
	"closing_time" varchar(5) DEFAULT '18:00' NOT NULL,
	"delivery_available" boolean DEFAULT true NOT NULL,
	"delivery_fee" numeric(10, 2),
	"free_delivery_min_amount" numeric(10, 2),
	"extra_charge" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"min_order_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"ordering_paused" boolean DEFAULT false NOT NULL,
	"pause_reason" varchar(255),
	"maintenance_mode" boolean DEFAULT false NOT NULL,
	"hero_heading" varchar(160) DEFAULT 'A little more joy in every bite.' NOT NULL,
	"hero_subheading" varchar(255) DEFAULT 'Fragrant rice, slow-cooked spices and the kind of comfort that brings everyone to the table.' NOT NULL,
	"announcement_text" varchar(255) DEFAULT 'പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ് • Freshly prepared daily until 6:00 PM' NOT NULL,
	"social_links" jsonb,
	"updated_by_user_id" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(140) NOT NULL,
	"phone" varchar(32),
	"address" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"email" varchar(191) NOT NULL,
	"phone" varchar(24),
	"password_hash" varchar(255) NOT NULL,
	"role" "user_role" DEFAULT 'staff' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_biryani_stock" ADD CONSTRAINT "daily_biryani_stock_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_movements" ADD CONSTRAINT "ingredient_movements_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_movements" ADD CONSTRAINT "ingredient_movements_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_changed_by_user_id_users_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_assigned_staff_id_users_id_fk" FOREIGN KEY ("assigned_staff_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_portions" ADD CONSTRAINT "product_portions_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_items" ADD CONSTRAINT "recipe_items_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_items" ADD CONSTRAINT "recipe_items_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_records" ADD CONSTRAINT "sales_records_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_records" ADD CONSTRAINT "sales_records_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_records" ADD CONSTRAINT "sales_records_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_unique" ON "categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_mobile_unique" ON "customers" USING btree ("mobile");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_stock_date_product_unique" ON "daily_biryani_stock" USING btree ("business_date","product_id");--> statement-breakpoint
CREATE INDEX "daily_stock_date_idx" ON "daily_biryani_stock" USING btree ("business_date");--> statement-breakpoint
CREATE INDEX "expenses_date_idx" ON "expenses" USING btree ("business_date","is_deleted");--> statement-breakpoint
CREATE INDEX "expenses_category_idx" ON "expenses" USING btree ("category");--> statement-breakpoint
CREATE INDEX "expenses_supplier_idx" ON "expenses" USING btree ("supplier_id");--> statement-breakpoint
CREATE INDEX "ing_mov_ingredient_idx" ON "ingredient_movements" USING btree ("ingredient_id","business_date");--> statement-breakpoint
CREATE UNIQUE INDEX "ingredients_name_unique" ON "ingredients" USING btree ("name");--> statement-breakpoint
CREATE INDEX "login_attempts_lookup_idx" ON "login_attempts" USING btree ("identifier","ip_address","attempted_at");--> statement-breakpoint
CREATE INDEX "notifications_read_idx" ON "notifications" USING btree ("is_read","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "offers_code_unique" ON "offers" USING btree ("code");--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_status_hist_order_idx" ON "order_status_history" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_code_unique" ON "orders" USING btree ("order_code");--> statement-breakpoint
CREATE INDEX "orders_date_status_idx" ON "orders" USING btree ("business_date","status");--> statement-breakpoint
CREATE INDEX "orders_mobile_idx" ON "orders" USING btree ("customer_mobile");--> statement-breakpoint
CREATE INDEX "party_status_idx" ON "party_enquiries" USING btree ("status","event_date");--> statement-breakpoint
CREATE INDEX "addons_product_idx" ON "product_addons" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "portions_product_idx" ON "product_portions" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_unique" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipe_item_unique" ON "recipe_items" USING btree ("recipe_id","ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipes_product_unique" ON "recipes" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_idempotency_unique" ON "sales_records" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "sales_date_idx" ON "sales_records" USING btree ("business_date","is_voided");--> statement-breakpoint
CREATE INDEX "sales_source_idx" ON "sales_records" USING btree ("source");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");