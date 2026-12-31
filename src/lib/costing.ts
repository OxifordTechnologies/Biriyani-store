// Pure costing, stock, price-trend, and CSV helpers (testable with Node).

export interface RecipeItemCostInput {
  ingredientId: number;
  name: string;
  quantityPerBatch: number;
  unitCost: number;
}

export interface RecipeCostInput {
  batchPortions: number;
  gasCostPerBatch: number;
  packagingCostPerPortion: number;
  labourCostPerBatch: number;
  targetMarginPercent: number;
  sellingPrice: number;
  items: RecipeItemCostInput[];
}

export interface RecipeCostResult {
  ingredientCostPerBatch: number;
  ingredientCostPerPortion: number;
  gasCostPerPortion: number;
  labourCostPerPortion: number;
  packagingCostPerPortion: number;
  totalCostPerPortion: number;
  actualProfitPerPortion: number;
  actualMarginPercent: number;
  recommendedSellingPrice: number;
  isComplete: boolean;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeRecipeCost(input: RecipeCostInput): RecipeCostResult {
  const portions = Math.max(1, input.batchPortions || 1);
  const ingredientCostPerBatch = input.items.reduce(
    (sum, i) => sum + Math.max(0, i.quantityPerBatch) * Math.max(0, i.unitCost),
    0,
  );
  const ingredientCostPerPortion = ingredientCostPerBatch / portions;
  const gasCostPerPortion = Math.max(0, input.gasCostPerBatch) / portions;
  const labourCostPerPortion = Math.max(0, input.labourCostPerBatch) / portions;
  const packagingCostPerPortion = Math.max(0, input.packagingCostPerPortion);

  const totalCostPerPortion =
    ingredientCostPerPortion +
    gasCostPerPortion +
    labourCostPerPortion +
    packagingCostPerPortion;

  const selling = Math.max(0, input.sellingPrice);
  const actualProfitPerPortion = selling - totalCostPerPortion;
  const actualMarginPercent =
    selling > 0 ? (actualProfitPerPortion / selling) * 100 : 0;

  const marginRatio = Math.min(0.9, Math.max(0, input.targetMarginPercent / 100));
  const recommendedSellingPrice =
    totalCostPerPortion > 0 ? totalCostPerPortion / (1 - marginRatio) : 0;

  const isComplete =
    input.items.length > 0 && input.items.every((i) => i.unitCost > 0);

  return {
    ingredientCostPerBatch: round2(ingredientCostPerBatch),
    ingredientCostPerPortion: round2(ingredientCostPerPortion),
    gasCostPerPortion: round2(gasCostPerPortion),
    labourCostPerPortion: round2(labourCostPerPortion),
    packagingCostPerPortion: round2(packagingCostPerPortion),
    totalCostPerPortion: round2(totalCostPerPortion),
    actualProfitPerPortion: round2(actualProfitPerPortion),
    actualMarginPercent: round2(actualMarginPercent),
    recommendedSellingPrice: round2(recommendedSellingPrice),
    isComplete,
  };
}

export function computeAvailableBiryani(stock: {
  preparedQty: number;
  reservedQty: number;
  soldQty: number;
  wastedQty: number;
}): { availableQty: number; unsoldQty: number; wastagePercent: number } {
  const prepared = Math.max(0, stock.preparedQty);
  const reserved = Math.max(0, stock.reservedQty);
  const sold = Math.max(0, stock.soldQty);
  const wasted = Math.max(0, stock.wastedQty);
  const availableQty = Math.max(0, prepared - reserved - sold - wasted);
  const unsoldQty = Math.max(0, prepared - sold);
  const wastagePercent = prepared > 0 ? round2((wasted / prepared) * 100) : 0;
  return { availableQty, unsoldQty, wastagePercent };
}

export interface PriceObservation {
  itemName: string;
  unit: string;
  businessDate: string;
  unitPrice: number;
  category: string;
}

export interface PriceTrend {
  itemName: string;
  unit: string;
  category: string;
  latestDate: string;
  latestPrice: number;
  previousAvgPrice: number;
  minPrice: number;
  maxPrice: number;
  delta: number;
  percentChange: number;
  observations: number;
  isRising: boolean;
}

export function detectRisingPrices(records: PriceObservation[]): PriceTrend[] {
  const grouped = new Map<string, PriceObservation[]>();
  for (const r of records) {
    // Ignore lump-sum "bill" entries (simple direct-amount mode) so they don't trigger false per-kg alerts
    if (r.unit.trim().toLowerCase() === "bill") continue;
    const key = `${r.itemName.trim().toLowerCase()}||${r.unit.trim().toLowerCase()}`;
    const list = grouped.get(key) ?? [];
    list.push(r);
    grouped.set(key, list);
  }

  const trends: PriceTrend[] = [];
  for (const list of grouped.values()) {
    const sorted = [...list].sort((a, b) =>
      a.businessDate.localeCompare(b.businessDate),
    );
    const latest = sorted[sorted.length - 1];
    const prior = sorted.slice(0, -1);
    const previousAvgPrice = prior.length
      ? prior.reduce((s, p) => s + p.unitPrice, 0) / prior.length
      : latest.unitPrice;
    const minPrice = Math.min(...sorted.map((p) => p.unitPrice));
    const maxPrice = Math.max(...sorted.map((p) => p.unitPrice));
    const delta = latest.unitPrice - previousAvgPrice;
    const percentChange =
      previousAvgPrice > 0 ? (delta / previousAvgPrice) * 100 : 0;

    trends.push({
      itemName: latest.itemName,
      unit: latest.unit,
      category: latest.category,
      latestDate: latest.businessDate,
      latestPrice: round2(latest.unitPrice),
      previousAvgPrice: round2(previousAvgPrice),
      minPrice: round2(minPrice),
      maxPrice: round2(maxPrice),
      delta: round2(delta),
      percentChange: round2(percentChange),
      observations: sorted.length,
      isRising: prior.length > 0 && percentChange > 2,
    });
  }

  return trends.sort((a, b) => b.percentChange - a.percentChange);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildUtf8Csv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  // UTF-8 BOM so Microsoft Excel renders Malayalam script and ₹ symbol accurately
  return "\uFEFF" + lines.join("\r\n");
}
