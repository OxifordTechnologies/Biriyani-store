import dotenv from "dotenv";
import { eq, like, sql } from "drizzle-orm";
import { closeDb, getDb, getDbMode, getLocalPgDataDir, schema } from "../src/db";
import type {
  ExpenseCategory,
  OrderSource,
  OrderStatus,
} from "../src/db/schema";
import { ensureCustomerAuthSchema } from "../src/lib/customer-auth";
import { getIstDateString, shiftIstDate } from "../src/lib/ist";
import { hashPassword } from "../src/lib/password";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  // STRICT SAFETY GUARD: NEVER run sample seeding on Supabase or production!
  if (
    process.env.NODE_ENV === "production" ||
    getDbMode() !== "local_pglite" ||
    Boolean(process.env.DATABASE_URL?.trim())
  ) {
    console.error(
      "ABORT: seed-dev.ts only runs on the LOCAL offline database (.local-pgdata/), NEVER on Supabase or production.",
    );
    process.exit(1);
  }

  console.log(`Target: LOCAL offline PostgreSQL (${getLocalPgDataDir()})`);
  console.log("Safety check passed: Supabase will NOT be touched.");

  await ensureCustomerAuthSchema();
  const db = getDb();
  const today = getIstDateString();

  // --------------------------------------------------------------------------
  // 1. Ingredients (10 realistic Kerala biriyani kitchen items)
  // --------------------------------------------------------------------------
  const sampleIngredients = [
    { name: "Jeerakasala Biryani Rice", category: "rice", unit: "kg", openingStock: "50.000", currentStock: "12.500", lowStockThreshold: "15.000", unitCost: "118.00" },
    { name: "Fresh Chicken", category: "chicken", unit: "kg", openingStock: "40.000", currentStock: "8.500", lowStockThreshold: "10.000", unitCost: "205.00" },
    { name: "Cooking Oil (Sunflower)", category: "cooking_oil", unit: "L", openingStock: "20.000", currentStock: "11.000", lowStockThreshold: "4.000", unitCost: "148.00" },
    { name: "Onion", category: "onion", unit: "kg", openingStock: "30.000", currentStock: "14.000", lowStockThreshold: "6.000", unitCost: "46.00" },
    { name: "Tomato", category: "tomato", unit: "kg", openingStock: "18.000", currentStock: "9.500", lowStockThreshold: "4.000", unitCost: "38.00" },
    { name: "Garam Masala & Whole Spices", category: "spices_masala", unit: "kg", openingStock: "6.000", currentStock: "3.200", lowStockThreshold: "1.500", unitCost: "680.00" },
    { name: "Pure Ghee", category: "cooking_oil", unit: "L", openingStock: "8.000", currentStock: "4.500", lowStockThreshold: "2.000", unitCost: "620.00" },
    { name: "Cashews & Raisins", category: "spices_masala", unit: "kg", openingStock: "5.000", currentStock: "2.800", lowStockThreshold: "1.000", unitCost: "780.00" },
    { name: "Packaging Boxes (750ml)", category: "packaging_boxes", unit: "pcs", openingStock: "400.000", currentStock: "45.000", lowStockThreshold: "60.000", unitCost: "6.50" },
    { name: "Carry Bags (Large)", category: "carry_bags", unit: "pcs", openingStock: "300.000", currentStock: "140.000", lowStockThreshold: "50.000", unitCost: "2.50" },
  ];

  const ingredientIdByName = new Map<string, number>();
  for (const ing of sampleIngredients) {
    const [row] = await db
      .insert(schema.ingredients)
      .values(ing)
      .onConflictDoUpdate({
        target: schema.ingredients.name,
        set: {
          currentStock: ing.currentStock,
          lowStockThreshold: ing.lowStockThreshold,
          unitCost: ing.unitCost,
        },
      })
      .returning({ id: schema.ingredients.id });
    ingredientIdByName.set(ing.name, row.id);
  }

  // --------------------------------------------------------------------------
  // 2. Primary Product + Recipe & Recipe Items (100-portion batch costing)
  // --------------------------------------------------------------------------
  const [scb] = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.slug, "scb"))
    .limit(1);

  if (scb) {
    const [recipe] = await db
      .insert(schema.recipes)
      .values({
        productId: scb.id,
        batchPortions: 100,
        gasCostPerBatch: "450.00",
        packagingCostPerPortion: "8.50",
        labourCostPerBatch: "900.00",
        targetMarginPercent: "38.00",
        notes: "[DEV SEED] Signature Kerala Special Chicken Biriyani 100-plate batch",
      })
      .onConflictDoUpdate({
        target: schema.recipes.productId,
        set: {
          batchPortions: 100,
          gasCostPerBatch: "450.00",
          packagingCostPerPortion: "8.50",
          labourCostPerBatch: "900.00",
          targetMarginPercent: "38.00",
        },
      })
      .returning({ id: schema.recipes.id });

    const recipeSpec: { name: string; qty: string }[] = [
      { name: "Fresh Chicken", qty: "18.000" },
      { name: "Jeerakasala Biryani Rice", qty: "12.000" },
      { name: "Onion", qty: "8.000" },
      { name: "Cooking Oil (Sunflower)", qty: "2.500" },
      { name: "Garam Masala & Whole Spices", qty: "0.750" },
      { name: "Pure Ghee", qty: "1.000" },
      { name: "Cashews & Raisins", qty: "0.500" },
    ];

    for (const item of recipeSpec) {
      const ingId = ingredientIdByName.get(item.name);
      if (!ingId) continue;
      await db
        .insert(schema.recipeItems)
        .values({
          recipeId: recipe.id,
          ingredientId: ingId,
          quantityPerBatch: item.qty,
        })
        .onConflictDoUpdate({
          target: [schema.recipeItems.recipeId, schema.recipeItems.ingredientId],
          set: { quantityPerBatch: item.qty },
        });
    }

    // ------------------------------------------------------------------------
    // 3. Daily Biryani Stock (last 14 days)
    // ------------------------------------------------------------------------
    const stockPlan = [
      { offset: 0, prepared: 110, reserved: 6, sold: 82, wasted: 2 },
      { offset: -1, prepared: 100, reserved: 4, sold: 91, wasted: 2 },
      { offset: -2, prepared: 120, reserved: 8, sold: 108, wasted: 3 },
      { offset: -3, prepared: 95, reserved: 3, sold: 84, wasted: 2 },
      { offset: -4, prepared: 90, reserved: 5, sold: 76, wasted: 1 },
      { offset: -5, prepared: 105, reserved: 4, sold: 94, wasted: 2 },
      { offset: -6, prepared: 115, reserved: 6, sold: 101, wasted: 2 },
      { offset: -7, prepared: 100, reserved: 5, sold: 88, wasted: 3 },
      { offset: -8, prepared: 85, reserved: 3, sold: 71, wasted: 1 },
      { offset: -9, prepared: 95, reserved: 4, sold: 79, wasted: 2 },
      { offset: -10, prepared: 110, reserved: 5, sold: 96, wasted: 2 },
      { offset: -11, prepared: 100, reserved: 4, sold: 85, wasted: 2 },
      { offset: -12, prepared: 80, reserved: 3, sold: 64, wasted: 1 },
      { offset: -13, prepared: 90, reserved: 4, sold: 73, wasted: 2 },
    ];

    for (const s of stockPlan) {
      await db
        .insert(schema.dailyBiryaniStock)
        .values({
          businessDate: shiftIstDate(today, s.offset),
          productId: scb.id,
          preparedQty: s.prepared,
          reservedQty: s.reserved,
          soldQty: s.sold,
          wastedQty: s.wasted,
          unitCostSnapshot: "68.50",
          notes: "[DEV SEED] Sample daily batch",
        })
        .onConflictDoUpdate({
          target: [
            schema.dailyBiryaniStock.businessDate,
            schema.dailyBiryaniStock.productId,
          ],
          set: {
            preparedQty: s.prepared,
            reservedQty: s.reserved,
            soldQty: s.sold,
            wastedQty: s.wasted,
            unitCostSnapshot: "68.50",
          },
        });
    }
  }

  // --------------------------------------------------------------------------
  // 4. Expenses across last 14 days (idempotent refresh of [DEV SEED] rows)
  // --------------------------------------------------------------------------
  await db
    .delete(schema.expenses)
    .where(like(schema.expenses.notes, "[DEV SEED]%"));

  type SeedExpense = {
    businessDate: string;
    expenseTime: string;
    itemName: string;
    category: ExpenseCategory;
    supplierName: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    totalAmount: string;
    paymentMethod: "cash" | "upi" | "bank_transfer" | "card" | "credit";
    notes: string;
  };

  const expenseRows: SeedExpense[] = [];
  for (let offset = 0; offset >= -13; offset--) {
    const d = shiftIstDate(today, offset);
    const chickenQty = offset % 3 === 0 ? 14 : offset % 2 === 0 ? 12 : 10;
    const chickenRate = offset <= -8 ? 190 : offset <= -4 ? 198 : 205;
    expenseRows.push({
      businessDate: d,
      expenseTime: "07:20",
      itemName: "Fresh Chicken (Morning Batch)",
      category: "chicken",
      supplierName: "Malabar Poultry",
      quantity: `${chickenQty}.000`,
      unit: "kg",
      unitPrice: chickenRate.toFixed(2),
      totalAmount: (chickenQty * chickenRate).toFixed(2),
      paymentMethod: offset % 2 === 0 ? "cash" : "upi",
      notes: "[DEV SEED] Daily chicken purchase",
    });

    if (offset % 2 === 0) {
      const riceQty = 10;
      const riceRate = offset <= -7 ? 110 : 118;
      expenseRows.push({
        businessDate: d,
        expenseTime: "08:00",
        itemName: "Jeerakasala Biryani Rice",
        category: "rice",
        supplierName: "Kochi Traders",
        quantity: `${riceQty}.000`,
        unit: "kg",
        unitPrice: riceRate.toFixed(2),
        totalAmount: (riceQty * riceRate).toFixed(2),
        paymentMethod: "upi",
        notes: "[DEV SEED] Rice bag",
      });
    }

    if (offset % 3 === 0) {
      const onionRate = offset <= -9 ? 36 : offset <= -3 ? 42 : 46;
      expenseRows.push({
        businessDate: d,
        expenseTime: "08:30",
        itemName: "Onion",
        category: "onion",
        supplierName: "Ernakulam Market",
        quantity: "8.000",
        unit: "kg",
        unitPrice: onionRate.toFixed(2),
        totalAmount: (8 * onionRate).toFixed(2),
        paymentMethod: "cash",
        notes: "[DEV SEED] Fresh shallots & onion",
      });
    }

    if (offset % 4 === 0) {
      expenseRows.push({
        businessDate: d,
        expenseTime: "09:00",
        itemName: "Packaging Boxes (750ml)",
        category: "packaging_boxes",
        supplierName: "PackWell Kochi",
        quantity: "100.000",
        unit: "pcs",
        unitPrice: "6.50",
        totalAmount: "650.00",
        paymentMethod: "upi",
        notes: "[DEV SEED] Takeaway boxes",
      });
    }
  }

  // Additional realistic operational costs
  expenseRows.push(
    {
      businessDate: today,
      expenseTime: "10:15",
      itemName: "Kitchen Helper Wage",
      category: "labour_salary",
      supplierName: "Staff Daily Wage",
      quantity: "1.000",
      unit: "unit",
      unitPrice: "650.00",
      totalAmount: "650.00",
      paymentMethod: "cash",
      notes: "[DEV SEED] Daily kitchen wage",
    },
    {
      businessDate: shiftIstDate(today, -1),
      expenseTime: "09:40",
      itemName: "Garam Masala & Whole Spices",
      category: "spices_masala",
      supplierName: "Spice Hub Mattancherry",
      quantity: "1.500",
      unit: "kg",
      unitPrice: "680.00",
      totalAmount: "1020.00",
      paymentMethod: "upi",
      notes: "[DEV SEED] Whole spice refill",
    },
    {
      businessDate: shiftIstDate(today, -2),
      expenseTime: "11:00",
      itemName: "Cooking Gas Cylinder",
      category: "gas",
      supplierName: "Indane Gas",
      quantity: "1.000",
      unit: "cylinder",
      unitPrice: "1820.00",
      totalAmount: "1820.00",
      paymentMethod: "upi",
      notes: "[DEV SEED] Commercial LPG cylinder",
    },
    {
      businessDate: shiftIstDate(today, -5),
      expenseTime: "14:20",
      itemName: "Cooking Oil (Sunflower)",
      category: "cooking_oil",
      supplierName: "Kochi Traders",
      quantity: "5.000",
      unit: "L",
      unitPrice: "148.00",
      totalAmount: "740.00",
      paymentMethod: "cash",
      notes: "[DEV SEED] Oil tin",
    },
    {
      businessDate: shiftIstDate(today, -7),
      expenseTime: "16:00",
      itemName: "Delivery Fuel",
      category: "transportation",
      supplierName: "IndianOil Kaloor",
      quantity: "1.000",
      unit: "unit",
      unitPrice: "500.00",
      totalAmount: "500.00",
      paymentMethod: "upi",
      notes: "[DEV SEED] Scooter delivery fuel",
    },
    {
      businessDate: shiftIstDate(today, -10),
      expenseTime: "12:00",
      itemName: "KSEB Electricity Bill",
      category: "electricity",
      supplierName: "KSEB",
      quantity: "1.000",
      unit: "unit",
      unitPrice: "1450.00",
      totalAmount: "1450.00",
      paymentMethod: "bank_transfer",
      notes: "[DEV SEED] Monthly electricity share",
    },
  );

  await db.insert(schema.expenses).values(expenseRows);

  // --------------------------------------------------------------------------
  // 5. Sales Records across last 14 days (deterministic idempotencyKey)
  // --------------------------------------------------------------------------
  const customerNames = [
    "Arjun Nair",
    "Meera Krishnan",
    "Faisal Rahman",
    "Deepa Menon",
    "Nikhil Thomas",
    "Sneha Varghese",
    "Walk-in Customer",
    "Ramesh Pillai",
  ];
  const sources: OrderSource[] = [
    "walk_in",
    "whatsapp",
    "phone",
    "website",
    "qr_code",
  ];
  const payMethods: ("cash" | "upi")[] = ["cash", "upi"];
  const fulfillments: ("pickup" | "delivery" | "dine_in")[] = [
    "pickup",
    "delivery",
    "dine_in",
  ];
  const times = ["11:30", "12:15", "12:45", "13:20", "14:05", "15:10", "16:30", "17:20"];

  let salesInserted = 0;
  for (let offset = 0; offset >= -13; offset--) {
    const d = shiftIstDate(today, offset);
    const entriesForDay = offset === 0 ? 7 : offset === -1 ? 6 : 3 + (Math.abs(offset) % 3);
    for (let i = 0; i < entriesForDay; i++) {
      const idx = Math.abs(offset) * 7 + i;
      const qty =
        offset === 0 && i === 0
          ? 6
          : i === 2
            ? 5
            : i % 3 === 0
              ? 4
              : i % 2 === 0
                ? 3
                : 2;
      const unitPrice = 120;
      const discount = qty >= 5 ? 20 : 0;
      const total = qty * unitPrice - discount;
      const costEstimate = qty * 68.5;
      const idempotencyKey = `dev-seed-sale-d${Math.abs(offset)}-${i}`;

      await db
        .insert(schema.salesRecords)
        .values({
          idempotencyKey,
          businessDate: d,
          saleTime: times[i % times.length],
          productId: scb?.id ?? null,
          productName: scb?.nameEn ?? "Special Chicken Biriyani",
          quantity: qty,
          unitPrice: unitPrice.toFixed(2),
          discount: discount.toFixed(2),
          totalAmount: total.toFixed(2),
          costEstimate: costEstimate.toFixed(2),
          paymentMethod: payMethods[idx % payMethods.length],
          fulfillmentType: fulfillments[idx % fulfillments.length],
          source: sources[idx % sources.length],
          customerName: customerNames[idx % customerNames.length],
          customerMobile:
            idx % customerNames.length === 0 ? "9876543210" : `98470010${String(idx % 90).padStart(2, "0")}`,
          notes: "[DEV SEED] Sample sale",
        })
        .onConflictDoNothing({ target: schema.salesRecords.idempotencyKey });
      salesInserted++;
    }
  }

  // --------------------------------------------------------------------------
  // 6. Customers (including test login customer 9876543210 / 123456)
  // --------------------------------------------------------------------------
  const seedCustomers = [
    {
      name: "Arjun Nair",
      mobile: "9876543210",
      whatsapp: "9876543210",
      email: "arjun@example.com",
      place: "Kaloor, Kochi",
      passwordHash: hashPassword("123456"),
      addresses: ["Rose Villa, Kaloor, Kochi - 682017"],
      totalOrders: 4,
      totalSpent: "1440.00",
      lastOrderDate: today,
    },
    {
      name: "Meera Krishnan",
      mobile: "9847123401",
      whatsapp: "9847123401",
      email: "meera@example.com",
      place: "Edappally, Kochi",
      passwordHash: null,
      addresses: ["Green Meadows, Edappally - 682024"],
      totalOrders: 2,
      totalSpent: "600.00",
      lastOrderDate: shiftIstDate(today, -1),
    },
    {
      name: "Faisal Rahman",
      mobile: "9745234502",
      whatsapp: "9745234502",
      email: null,
      place: "Aluva",
      passwordHash: null,
      addresses: ["Bank Junction, Aluva - 683101"],
      totalOrders: 2,
      totalSpent: "1200.00",
      lastOrderDate: shiftIstDate(today, -2),
    },
    {
      name: "Deepa Menon",
      mobile: "9633345603",
      whatsapp: "9633345603",
      email: "deepa@example.com",
      place: "Palarivattom",
      passwordHash: null,
      addresses: ["Metro Lane 4, Palarivattom - 682025"],
      totalOrders: 1,
      totalSpent: "240.00",
      lastOrderDate: shiftIstDate(today, -3),
    },
    {
      name: "Nikhil Thomas",
      mobile: "9447456704",
      whatsapp: "9447456704",
      email: null,
      place: "Kakkanad",
      passwordHash: null,
      addresses: ["Infopark Road, Kakkanad - 682042"],
      totalOrders: 2,
      totalSpent: "960.00",
      lastOrderDate: shiftIstDate(today, -5),
    },
    {
      name: "Sneha Varghese",
      mobile: "9562567805",
      whatsapp: "9562567805",
      email: "sneha@example.com",
      place: "Vyttila",
      passwordHash: null,
      addresses: ["Subhash Nagar, Vyttila - 682019"],
      totalOrders: 1,
      totalSpent: "360.00",
      lastOrderDate: shiftIstDate(today, -7),
    },
  ];

  const customerIdByMobile = new Map<string, number>();
  for (const c of seedCustomers) {
    const [row] = await db
      .insert(schema.customers)
      .values(c)
      .onConflictDoUpdate({
        target: schema.customers.mobile,
        set: {
          name: c.name,
          place: c.place,
          email: c.email,
          addresses: c.addresses,
          totalOrders: c.totalOrders,
          totalSpent: c.totalSpent,
          lastOrderDate: c.lastOrderDate,
          ...(c.passwordHash ? { passwordHash: c.passwordHash } : {}),
        },
      })
      .returning({ id: schema.customers.id });
    customerIdByMobile.set(c.mobile, row.id);
  }

  // --------------------------------------------------------------------------
  // 7. Storefront Orders & Order Items (12 orders; 4 for Arjun Nair)
  // --------------------------------------------------------------------------
  const seedOrders: {
    orderCode: string;
    dayOffset: number;
    mobile: string;
    name: string;
    qty: number;
    status: OrderStatus;
    fulfillment: "delivery" | "pickup";
    spice: string;
    time: string;
    address: string | null;
  }[] = [
    { orderCode: "KSB-DEV-001", dayOffset: 0, mobile: "9876543210", name: "Arjun Nair", qty: 3, status: "pending", fulfillment: "delivery", spice: "Spicy", time: "13:00", address: "Rose Villa, Kaloor, Kochi - 682017" },
    { orderCode: "KSB-DEV-002", dayOffset: 0, mobile: "9847123401", name: "Meera Krishnan", qty: 2, status: "preparing", fulfillment: "pickup", spice: "Normal", time: "13:30", address: null },
    { orderCode: "KSB-DEV-003", dayOffset: 0, mobile: "9745234502", name: "Faisal Rahman", qty: 5, status: "pending", fulfillment: "delivery", spice: "Extra Spicy", time: "14:00", address: "Bank Junction, Aluva - 683101" },
    { orderCode: "KSB-DEV-004", dayOffset: -1, mobile: "9876543210", name: "Arjun Nair", qty: 2, status: "delivered", fulfillment: "delivery", spice: "Normal", time: "12:45", address: "Rose Villa, Kaloor, Kochi - 682017" },
    { orderCode: "KSB-DEV-005", dayOffset: -1, mobile: "9847123401", name: "Meera Krishnan", qty: 3, status: "confirmed", fulfillment: "delivery", spice: "Spicy", time: "13:15", address: "Green Meadows, Edappally - 682024" },
    { orderCode: "KSB-DEV-006", dayOffset: -2, mobile: "9745234502", name: "Faisal Rahman", qty: 5, status: "delivered", fulfillment: "delivery", spice: "Spicy", time: "13:00", address: "Bank Junction, Aluva - 683101" },
    { orderCode: "KSB-DEV-007", dayOffset: -3, mobile: "9633345603", name: "Deepa Menon", qty: 2, status: "delivered", fulfillment: "pickup", spice: "Normal", time: "12:30", address: null },
    { orderCode: "KSB-DEV-008", dayOffset: -4, mobile: "9876543210", name: "Arjun Nair", qty: 4, status: "delivered", fulfillment: "delivery", spice: "Spicy", time: "13:30", address: "Rose Villa, Kaloor, Kochi - 682017" },
    { orderCode: "KSB-DEV-009", dayOffset: -5, mobile: "9447456704", name: "Nikhil Thomas", qty: 6, status: "delivered", fulfillment: "delivery", spice: "Extra Spicy", time: "13:00", address: "Infopark Road, Kakkanad - 682042" },
    { orderCode: "KSB-DEV-010", dayOffset: -6, mobile: "9447456704", name: "Nikhil Thomas", qty: 2, status: "cancelled", fulfillment: "pickup", spice: "Normal", time: "14:15", address: null },
    { orderCode: "KSB-DEV-011", dayOffset: -7, mobile: "9562567805", name: "Sneha Varghese", qty: 3, status: "delivered", fulfillment: "delivery", spice: "Normal", time: "13:10", address: "Subhash Nagar, Vyttila - 682019" },
    { orderCode: "KSB-DEV-012", dayOffset: -9, mobile: "9876543210", name: "Arjun Nair", qty: 3, status: "delivered", fulfillment: "pickup", spice: "Normal", time: "12:50", address: null },
  ];

  let ordersAdded = 0;
  for (const o of seedOrders) {
    const [existing] = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(eq(schema.orders.orderCode, o.orderCode))
      .limit(1);
    if (existing) continue;

    const unitPrice = 120;
    const subtotal = o.qty * unitPrice;
    const bDate = shiftIstDate(today, o.dayOffset);
    const [created] = await db
      .insert(schema.orders)
      .values({
        orderCode: o.orderCode,
        businessDate: bDate,
        customerId: customerIdByMobile.get(o.mobile) ?? null,
        customerName: o.name,
        customerMobile: o.mobile,
        customerWhatsapp: o.mobile,
        fulfillmentType: o.fulfillment,
        deliveryAddress: o.address,
        scheduledDate: bDate,
        scheduledTime: o.time,
        spicePreference: o.spice,
        subtotal: subtotal.toFixed(2),
        deliveryCharge: "0.00",
        extraCharge: "0.00",
        discountAmount: "0.00",
        totalAmount: subtotal.toFixed(2),
        paymentMethod: "cod",
        status: o.status,
        source: "website",
      })
      .returning({ id: schema.orders.id });

    await db.insert(schema.orderItems).values({
      orderId: created.id,
      productId: scb?.id ?? null,
      productName: scb?.nameEn ?? "Special Chicken Biriyani",
      quantity: o.qty,
      unitPrice: unitPrice.toFixed(2),
      lineTotal: subtotal.toFixed(2),
      estimatedUnitCost: "68.50",
    });
    ordersAdded++;
  }

  // --------------------------------------------------------------------------
  // 8. Party Enquiries (only if empty)
  // --------------------------------------------------------------------------
  const existingParty = await db
    .select({ id: schema.partyEnquiries.id })
    .from(schema.partyEnquiries)
    .limit(1);

  if (!existingParty.length) {
    await db.insert(schema.partyEnquiries).values([
      {
        customerName: "Anand Kumar",
        mobile: "9846011122",
        eventType: "Wedding",
        eventDate: shiftIstDate(today, 14),
        guestCount: 150,
        itemsRequired: "150 plates Special Chicken Biriyani with raita & curry",
        deliveryLocation: "Town Hall, Ernakulam",
        specialRequirements: "Medium spice, serve hot by 12:30 PM",
        status: "quoted",
        adminNotes: "Quoted ₹16,500 (₹110/plate bulk rate)",
      },
      {
        customerName: "Priya Joseph",
        mobile: "9895022233",
        eventType: "Corporate",
        eventDate: shiftIstDate(today, 5),
        guestCount: 45,
        itemsRequired: "45 packed Special Chicken Biriyani boxes",
        deliveryLocation: "Infopark Phase 2, Kakkanad",
        specialRequirements: "Individual packed boxes with raita & pickle",
        status: "confirmed",
        adminNotes: "Confirmed ₹5,175",
      },
      {
        customerName: "Vishnu Das",
        mobile: "9747033344",
        eventType: "Birthday",
        eventDate: shiftIstDate(today, 9),
        guestCount: 30,
        itemsRequired: "30 plates Special Chicken Biriyani",
        deliveryLocation: "Edappally, Kochi",
        specialRequirements: "Kids-friendly spice level for 10 plates",
        status: "new",
        adminNotes: null,
      },
    ]);
  }

  // --------------------------------------------------------------------------
  // 9. Notifications (only if empty)
  // --------------------------------------------------------------------------
  const existingNotifs = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .limit(1);

  if (!existingNotifs.length) {
    await db.insert(schema.notifications).values([
      {
        type: "low_ingredient_stock",
        severity: "warning",
        title: "Low Stock Alert: Fresh Chicken & Rice",
        message: "Fresh Chicken (8.5 kg), Jeerakasala Rice (12.5 kg), and Packaging Boxes (45 pcs) are below threshold.",
        linkUrl: "/admin/inventory",
      },
      {
        type: "party_enquiry",
        severity: "info",
        title: "New Birthday Party Enquiry (30 plates)",
        message: "Vishnu Das requested 30 plates in Edappally. Tap to quote on WhatsApp.",
        linkUrl: "/admin/party-orders",
      },
      {
        type: "daily_summary",
        severity: "info",
        title: "Today's Sample Batch Active",
        message: "110 plates prepared today — 82 sold so far across walk-in, WhatsApp, and website orders.",
        linkUrl: "/admin/sales",
      },
    ]);
  }

  // Print final row counts
  const [ingCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.ingredients);
  const [stkCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.dailyBiryaniStock);
  const [expCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.expenses);
  const [salCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.salesRecords);
  const [cusCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.customers);
  const [ordCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.orders);
  const [parCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.partyEnquiries);
  const [notCount] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.notifications);

  await closeDb();

  console.log("\nLOCAL sample data seeded successfully (.local-pgdata/ only):");
  console.log(`  Ingredients:        ${ingCount.c}`);
  console.log(`  Daily Stock rows:   ${stkCount.c}`);
  console.log(`  Expenses:           ${expCount.c}`);
  console.log(`  Sales Records:      ${salCount.c} (attempted ${salesInserted} idempotently)`);
  console.log(`  Customers:          ${cusCount.c}`);
  console.log(`  Orders:             ${ordCount.c} (+${ordersAdded} new)`);
  console.log(`  Party Enquiries:    ${parCount.c}`);
  console.log(`  Notifications:      ${notCount.c}`);
  console.log("\nSample Customer Login: mobile=9876543210  password=123456");
}

main().catch((err) => {
  console.error("seed-dev failed:", err);
  process.exit(1);
});
