import assert from "node:assert/strict";
import test from "node:test";
import { EXPENSE_CATEGORIES } from "../src/db/schema";
import { EXPENSE_CATALOG, findGroupForCategory } from "../src/lib/expense-catalog";
import {
  buildUtf8Csv,
  computeAvailableBiryani,
  computeRecipeCost,
  detectRisingPrices,
} from "../src/lib/costing";

test("computeRecipeCost calculates single and batch costing accurately", () => {
  const result = computeRecipeCost({
    batchPortions: 100,
    gasCostPerBatch: 300,
    packagingCostPerPortion: 6.5,
    labourCostPerBatch: 1200,
    targetMarginPercent: 40,
    sellingPrice: 120,
    items: [
      { ingredientId: 1, name: "Rice", quantityPerBatch: 12, unitCost: 110 }, // 1320
      { ingredientId: 2, name: "Chicken", quantityPerBatch: 16, unitCost: 200 }, // 3200
    ],
  });

  // 4520 / 100 = 45.20, gas 3, labour 12, pack 6.50 -> 66.70
  assert.equal(result.ingredientCostPerBatch, 4520);
  assert.equal(result.ingredientCostPerPortion, 45.2);
  assert.equal(result.gasCostPerPortion, 3);
  assert.equal(result.labourCostPerPortion, 12);
  assert.equal(result.packagingCostPerPortion, 6.5);
  assert.equal(result.totalCostPerPortion, 66.7);
  assert.equal(result.actualProfitPerPortion, 53.3);
  assert.equal(result.isComplete, true);
  assert.equal(result.recommendedSellingPrice, 111.17);
});

test("computeRecipeCost flags incomplete when any ingredient has zero cost", () => {
  const incomplete = computeRecipeCost({
    batchPortions: 10,
    gasCostPerBatch: 0,
    packagingCostPerPortion: 0,
    labourCostPerBatch: 0,
    targetMarginPercent: 35,
    sellingPrice: 120,
    items: [{ ingredientId: 1, name: "Masala", quantityPerBatch: 1, unitCost: 0 }],
  });
  assert.equal(incomplete.isComplete, false);
});

test("computeAvailableBiryani matches spec example (100 - 80 - 5 - 2 = 13)", () => {
  const calc = computeAvailableBiryani({
    preparedQty: 100,
    soldQty: 80,
    reservedQty: 5,
    wastedQty: 2,
  });
  assert.equal(calc.availableQty, 13);
  assert.equal(calc.unsoldQty, 20);
  assert.equal(calc.wastagePercent, 2);
});

test("detectRisingPrices flags rising items across dates", () => {
  const trends = detectRisingPrices([
    { itemName: "ചിക്കൻ", unit: "kg", category: "chicken", businessDate: "2026-12-01", unitPrice: 180 },
    { itemName: "ചിക്കൻ", unit: "kg", category: "chicken", businessDate: "2026-12-10", unitPrice: 180 },
    { itemName: "ചിക്കൻ", unit: "kg", category: "chicken", businessDate: "2026-12-20", unitPrice: 225 },
    { itemName: "Onion", unit: "kg", category: "onion", businessDate: "2026-12-01", unitPrice: 50 },
    { itemName: "Onion", unit: "kg", category: "onion", businessDate: "2026-12-20", unitPrice: 45 },
  ]);

  const chicken = trends.find((t) => t.itemName === "ചിക്കൻ");
  const onion = trends.find((t) => t.itemName === "Onion");
  assert.ok(chicken);
  assert.equal(chicken.isRising, true);
  assert.equal(chicken.percentChange, 25);
  assert.ok(onion);
  assert.equal(onion.isRising, false);
});

test("buildUtf8Csv includes UTF-8 BOM and escapes Malayalam/commas/quotes", () => {
  const csv = buildUtf8Csv(
    ["Item", "Notes"],
    [["ചിക്കൻ ബിരിയാണി", 'Fresh, "hot"']],
  );
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('ചിക്കൻ ബിരിയാണി,"Fresh, ""hot"""'));
});

import { EN_DICT, ML_DICT } from "../src/lib/admin-i18n";

test("detectRisingPrices ignores lump-sum 'bill' entries from simple mode", () => {
  const trends = detectRisingPrices([
    { itemName: "Tomato", unit: "bill", category: "tomato", businessDate: "2026-12-01", unitPrice: 100 },
    { itemName: "Tomato", unit: "bill", category: "tomato", businessDate: "2026-12-20", unitPrice: 500 },
  ]);
  assert.equal(trends.length, 0);
});

test("EXPENSE_CATALOG maps every group and sub-item to valid DB categories with EN & ML labels", () => {
  const validCats = new Set<string>(EXPENSE_CATEGORIES);
  assert.ok(EXPENSE_CATALOG.length >= 10);
  for (const g of EXPENSE_CATALOG) {
    assert.ok(g.labelEn && g.labelMl, `Missing EN/ML label on group ${g.id}`);
    assert.ok(validCats.has(g.defaultCategory), `Invalid defaultCategory ${g.defaultCategory}`);
    assert.ok(g.items.length > 0, `Group ${g.id} has no sub-items`);
    for (const item of g.items) {
      assert.ok(item.labelEn && item.labelMl, `Missing EN/ML label on item ${item.id}`);
      assert.ok(validCats.has(item.category), `Invalid category ${item.category} on ${item.id}`);
    }
  }
  const tomatoGroup = findGroupForCategory("tomato");
  assert.equal(tomatoGroup.id, "vegetables");
});

test("EN and Malayalam admin dictionaries have complete 1:1 key coverage", () => {
  const enKeys = Object.keys(EN_DICT);
  const mlKeys = Object.keys(ML_DICT);
  assert.equal(enKeys.length, mlKeys.length);
  for (const key of enKeys) {
    assert.ok(ML_DICT[key as keyof typeof EN_DICT]?.length > 0, `Missing ML key: ${key}`);
  }
});
