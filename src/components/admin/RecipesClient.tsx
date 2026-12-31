"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChefHat, Plus, Trash2, Save, CheckCircle2, AlertTriangle } from "lucide-react";
import { t } from "@/lib/admin-i18n";
import { computeRecipeCost } from "@/lib/costing";
import { formatINR } from "@/lib/format";
import { useAdminLang } from "./AdminLangProvider";

interface IngredientOpt {
  id: number;
  name: string;
  unit: string;
  unitCost: number;
}

interface ProductRecipe {
  productId: number;
  nameEn: string;
  nameMl: string | null;
  sellingPrice: number;
  hasRecipe: boolean;
  recipe: {
    batchPortions: number;
    gasCostPerBatch: number;
    packagingCostPerPortion: number;
    labourCostPerBatch: number;
    targetMarginPercent: number;
    notes: string;
    items: {
      ingredientId: number;
      name: string;
      unit: string;
      quantityPerBatch: number;
      unitCost: number;
    }[];
  };
}

export function RecipesClient() {
  const { lang } = useAdminLang();
  const [products, setProducts] = useState<ProductRecipe[]>([]);
  const [ingredients, setIngredients] = useState<IngredientOpt[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);

  const [batchPortions, setBatchPortions] = useState("1");
  const [gasCost, setGasCost] = useState("0");
  const [packCost, setPackCost] = useState("0");
  const [labourCost, setLabourCost] = useState("0");
  const [targetMargin, setTargetMargin] = useState("35");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<{ ingredientId: number; quantityPerBatch: string }[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/recipes", { cache: "no-store" });
      const json = (await res.json()) as {
        products?: ProductRecipe[];
        ingredients?: IngredientOpt[];
        error?: string;
      };
      if (res.ok && json.products) {
        setProducts(json.products);
        setIngredients(json.ingredients ?? []);
        if (!selectedId && json.products[0]) {
          const first = json.products[0];
          setSelectedId(first.productId);
          setBatchPortions(String(first.recipe.batchPortions));
          setGasCost(String(first.recipe.gasCostPerBatch));
          setPackCost(String(first.recipe.packagingCostPerPortion));
          setLabourCost(String(first.recipe.labourCostPerBatch));
          setTargetMargin(String(first.recipe.targetMarginPercent));
          setNotes(first.recipe.notes);
          setRows(
            first.recipe.items.map((i) => ({
              ingredientId: i.ingredientId,
              quantityPerBatch: String(i.quantityPerBatch),
            })),
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectProduct = (productId: number) => {
    setSelectedId(productId);
    setMsg(null);
    const p = products.find((x) => x.productId === productId);
    if (!p) return;
    setBatchPortions(String(p.recipe.batchPortions));
    setGasCost(String(p.recipe.gasCostPerBatch));
    setPackCost(String(p.recipe.packagingCostPerPortion));
    setLabourCost(String(p.recipe.labourCostPerBatch));
    setTargetMargin(String(p.recipe.targetMarginPercent));
    setNotes(p.recipe.notes);
    setRows(
      p.recipe.items.map((i) => ({
        ingredientId: i.ingredientId,
        quantityPerBatch: String(i.quantityPerBatch),
      })),
    );
  };

  const selectedProduct = products.find((p) => p.productId === selectedId);

  const liveCosting = useMemo(() => {
    const ingMap = new Map(ingredients.map((i) => [i.id, i]));
    return computeRecipeCost({
      batchPortions: Number(batchPortions) || 1,
      gasCostPerBatch: Number(gasCost) || 0,
      packagingCostPerPortion: Number(packCost) || 0,
      labourCostPerBatch: Number(labourCost) || 0,
      targetMarginPercent: Number(targetMargin) || 35,
      sellingPrice: selectedProduct?.sellingPrice ?? 0,
      items: rows
        .map((r) => {
          const ing = ingMap.get(r.ingredientId);
          return {
            ingredientId: r.ingredientId,
            name: ing?.name ?? "",
            quantityPerBatch: Number(r.quantityPerBatch) || 0,
            unitCost: ing?.unitCost ?? 0,
          };
        })
        .filter((i) => i.quantityPerBatch > 0),
    });
  }, [batchPortions, gasCost, packCost, labourCost, targetMargin, rows, ingredients, selectedProduct]);

  const saveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/recipes/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchPortions: Number(batchPortions) || 1,
          gasCostPerBatch: Number(gasCost) || 0,
          packagingCostPerPortion: Number(packCost) || 0,
          labourCostPerBatch: Number(labourCost) || 0,
          targetMarginPercent: Number(targetMargin) || 35,
          notes: notes || null,
          items: rows
            .filter((r) => r.ingredientId > 0 && Number(r.quantityPerBatch) > 0)
            .map((r) => ({
              ingredientId: r.ingredientId,
              quantityPerBatch: Number(r.quantityPerBatch),
            })),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ type: "err", text: json.error || "Failed to save recipe" });
      } else {
        setMsg({ type: "ok", text: t(lang, "recipeSaved") });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading && !products.length) {
    return <p className="text-sm text-muted">{t(lang, "loading")}</p>;
  }

  return (
    <div className={`space-y-6 ${lang === "ml" ? "font-ml" : ""}`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          {t(lang, "recipesEyebrow")}
        </p>
        <h1 className="font-serif text-3xl font-bold text-ivory">
          {t(lang, "recipesTitle")}
        </h1>
        <p className="mt-1 text-xs text-muted">{t(lang, "recipesSubtitle")}</p>
      </div>

      {msg ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            msg.type === "ok"
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-crimson/40 bg-[#fde8e6] text-crimson"
          }`}
        >
          {msg.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <span>{msg.text}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={saveRecipe} className="glass-card space-y-5 rounded-2xl p-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-muted">
              {t(lang, "selectProduct")}
              <select
                value={selectedId}
                onChange={(e) => selectProduct(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              >
                {products.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.nameEn} ({formatINR(p.sellingPrice)})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted">
              {t(lang, "batchPortions")}
              <input
                type="number"
                min="1"
                value={batchPortions}
                onChange={(e) => setBatchPortions(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-gold">
                Ingredients per Batch
              </p>
              <button
                type="button"
                disabled={!ingredients.length}
                onClick={() =>
                  setRows((prev) => [
                    ...prev,
                    { ingredientId: ingredients[0]?.id ?? 0, quantityPerBatch: "1" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-full border border-gold/40 px-3 py-1 text-xs font-bold text-gold hover:bg-surface-elevated disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                {t(lang, "addIngredientRow")}
              </button>
            </div>

            {!ingredients.length ? (
              <p className="rounded-xl bg-obsidian p-3 text-xs text-muted">
                Add ingredients first in Inventory &amp; Stock to link them here.
              </p>
            ) : !rows.length ? (
              <p className="rounded-xl bg-obsidian p-3 text-xs text-muted">
                No ingredients added to this recipe yet.
              </p>
            ) : (
              rows.map((r, idx) => {
                const ing = ingredients.find((i) => i.id === r.ingredientId);
                const lineCost = (Number(r.quantityPerBatch) || 0) * (ing?.unitCost ?? 0);
                return (
                  <div
                    key={idx}
                    className="grid items-center gap-2 rounded-xl border border-border-warm bg-obsidian p-2.5 sm:grid-cols-[1fr_110px_90px_36px]"
                  >
                    <select
                      value={r.ingredientId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, ingredientId: Number(e.target.value) } : x,
                          ),
                        )
                      }
                      className="rounded-lg border border-border-warm bg-espresso px-2.5 py-1.5 text-xs text-ivory"
                    >
                      {ingredients.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} ({formatINR(opt.unitCost)}/{opt.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={r.quantityPerBatch}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, quantityPerBatch: e.target.value } : x,
                          ),
                        )
                      }
                      className="rounded-lg border border-border-warm bg-espresso px-2.5 py-1.5 text-xs text-ivory"
                    />
                    <span className="text-right text-xs font-bold text-gold">
                      {formatINR(lineCost)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1.5 text-muted hover:text-crimson"
                      aria-label="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-muted">
              {t(lang, "gasCostBatch")}
              <input
                type="number"
                step="0.01"
                min="0"
                value={gasCost}
                onChange={(e) => setGasCost(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "packagingCostPortion")}
              <input
                type="number"
                step="0.01"
                min="0"
                value={packCost}
                onChange={(e) => setPackCost(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "labourCostBatch")}
              <input
                type="number"
                step="0.01"
                min="0"
                value={labourCost}
                onChange={(e) => setLabourCost(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "targetMargin")}
              <input
                type="number"
                min="0"
                max="90"
                value={targetMargin}
                onChange={(e) => setTargetMargin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
          </div>

          <textarea
            rows={2}
            placeholder={`${t(lang, "notes")} (${t(lang, "optional")})`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
          />

          <button
            type="submit"
            disabled={saving}
            className="gold-gradient inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? t(lang, "saving") : t(lang, "saveRecipe")}
          </button>
        </form>

        {/* Live Cost Breakdown */}
        <aside className="glass-card space-y-4 rounded-2xl border-gold/25 p-6 h-fit">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-gold" />
            <h2 className="font-serif text-xl font-bold text-ivory">
              {t(lang, "costBreakdown")}
            </h2>
          </div>

          {!liveCosting.isComplete ? (
            <p className="rounded-xl border border-saffron/40 bg-[#fff0dd] p-3 text-xs text-ivory">
              {t(lang, "incompleteRecipeWarn")}
            </p>
          ) : null}

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t(lang, "ingredientCostPerPortion")}</dt>
              <dd className="font-semibold">{formatINR(liveCosting.ingredientCostPerPortion)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Gas / portion</dt>
              <dd className="font-semibold">{formatINR(liveCosting.gasCostPerPortion)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Labour / portion</dt>
              <dd className="font-semibold">{formatINR(liveCosting.labourCostPerPortion)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Packaging / portion</dt>
              <dd className="font-semibold">{formatINR(liveCosting.packagingCostPerPortion)}</dd>
            </div>
            <div className="flex justify-between border-t border-border-warm pt-2.5 font-bold">
              <dt>{t(lang, "totalPrepCost")}</dt>
              <dd className="text-crimson">{formatINR(liveCosting.totalCostPerPortion)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{t(lang, "sellingPrice")}</dt>
              <dd className="font-bold text-ivory">{formatINR(selectedProduct?.sellingPrice ?? 0)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{t(lang, "profitPerPortion")}</dt>
              <dd
                className={`font-bold ${
                  liveCosting.actualProfitPerPortion >= 0 ? "text-emerald-700" : "text-crimson"
                }`}
              >
                {formatINR(liveCosting.actualProfitPerPortion)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{t(lang, "profitMargin")}</dt>
              <dd className="font-bold text-gold">{liveCosting.actualMarginPercent}%</dd>
            </div>
            <div className="flex justify-between rounded-xl bg-spice p-3">
              <dt className="text-xs font-semibold text-ivory">{t(lang, "recommendedPrice")}</dt>
              <dd className="font-serif text-lg font-bold text-gold">
                {formatINR(Math.ceil(liveCosting.recommendedSellingPrice))}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
