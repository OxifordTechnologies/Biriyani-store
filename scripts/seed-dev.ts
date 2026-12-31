import dotenv from "dotenv";
import { eq } from "drizzle-orm";
import { closeDb, getDb, getDbMode, schema } from "../src/db";
import { getIstDateString, shiftIstDate } from "../src/lib/ist";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  if (process.env.NODE_ENV === "production" || getDbMode() === "supabase") {
    console.error("ABORT: seed-dev.ts only runs on local dev database, never on live Supabase/production.");
    process.exit(1);
  }

  const db = getDb();
  const today = getIstDateString();
  const yesterday = shiftIstDate(today, -1);

  console.log("Seeding DEVELOPMENT-ONLY sample data into local offline Postgres...");

  const sampleIngredients = [
    { name: "Jeerakasala Biryani Rice", category: "rice", unit: "kg", openingStock: "20.000", currentStock: "12.500", lowStockThreshold: "15.000", unitCost: "110.00" },
    { name: "Fresh Chicken", category: "chicken", unit: "kg", openingStock: "15.000", currentStock: "9.000", lowStockThreshold: "10.000", unitCost: "195.00" },
    { name: "Cooking Oil (Sunflower)", category: "cooking_oil", unit: "L", openingStock: "10.000", currentStock: "7.500", lowStockThreshold: "3.000", unitCost: "145.00" },
    { name: "Onion", category: "onion", unit: "kg", openingStock: "12.000", currentStock: "6.000", lowStockThreshold: "4.000", unitCost: "42.00" },
    { name: "Packaging Boxes (750ml)", category: "packaging_boxes", unit: "pcs", openingStock: "200.000", currentStock: "45.000", lowStockThreshold: "50.000", unitCost: "6.50" },
  ];

  for (const ing of sampleIngredients) {
    await db
      .insert(schema.ingredients)
      .values(ing)
      .onConflictDoUpdate({
        target: schema.ingredients.name,
        set: { unitCost: ing.unitCost },
      });
  }

  const [scb] = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.slug, "scb"))
    .limit(1);

  if (scb) {
    await db
      .insert(schema.dailyBiryaniStock)
      .values({
        businessDate: today,
        productId: scb.id,
        preparedQty: 100,
        reservedQty: 5,
        soldQty: 28,
        wastedQty: 2,
        unitCostSnapshot: "68.50",
        notes: "Dev sample batch",
      })
      .onConflictDoUpdate({
        target: [
          schema.dailyBiryaniStock.businessDate,
          schema.dailyBiryaniStock.productId,
        ],
        set: { preparedQty: 100 },
      });
  }

  const existingExpenses = await db.select({ id: schema.expenses.id }).from(schema.expenses).limit(1);
  if (!existingExpenses.length) {
    await db.insert(schema.expenses).values([
      {
        businessDate: today,
        expenseTime: "07:30",
        itemName: "Fresh Chicken (Morning Batch)",
        category: "chicken",
        supplierName: "Malabar Poultry",
        quantity: "10.000",
        unit: "kg",
        unitPrice: "195.00",
        totalAmount: "1950.00",
        paymentMethod: "cash",
        notes: "[DEV SEED] Morning purchase",
      },
      {
        businessDate: today,
        expenseTime: "08:00",
        itemName: "Jeerakasala Rice",
        category: "rice",
        supplierName: "Kochi Traders",
        quantity: "10.000",
        unit: "kg",
        unitPrice: "110.00",
        totalAmount: "1100.00",
        paymentMethod: "upi",
        notes: "[DEV SEED] Rice bag",
      },
      {
        businessDate: yesterday,
        expenseTime: "08:15",
        itemName: "Packaging Boxes",
        category: "packaging_boxes",
        supplierName: "PackWell Kochi",
        quantity: "100.000",
        unit: "pcs",
        unitPrice: "6.50",
        totalAmount: "650.00",
        paymentMethod: "upi",
        notes: "[DEV SEED] Takeaway boxes",
      },
    ]);
  }

  await closeDb();
  console.log("Local development seed complete.");
}

main().catch((err) => {
  console.error("seed-dev failed:", err);
  process.exit(1);
});
