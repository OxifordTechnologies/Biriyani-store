"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  Flame,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/db/schema";
import { STOCK_UNIT_OPTIONS, expenseCatLabel, t } from "@/lib/admin-i18n";
import { formatINR } from "@/lib/format";
import { getIstDateString } from "@/lib/ist";
import { useAdminLang } from "./AdminLangProvider";

interface DailyStockItem {
  productId: number;
  nameEn: string;
  nameMl: string | null;
  price: number;
  businessDate: string;
  preparedQty: number;
  reservedQty: number;
  soldQty: number;
  wastedQty: number;
  availableQty: number;
  unsoldQty: number;
  wastagePercent: number;
  unitCostSnapshot: number | null;
  notes: string | null;
}

interface IngredientRow {
  id: number;
  name: string;
  category: string;
  unit: string;
  openingStock: number;
  currentStock: number;
  lowStockThreshold: number;
  unitCost: number;
  expiryDate: string | null;
  isLowStock: boolean;
  isExpiringSoon: boolean;
  todayPurchased: number;
  todayUsed: number;
  todayWasted: number;
}

interface MovementRow {
  id: number;
  ingredientName: string;
  unit: string;
  movementType: string;
  quantity: number;
  unitCost: number | null;
  businessDate: string;
  notes: string | null;
}

export function InventoryClient() {
  const { lang } = useAdminLang();
  const [tab, setTab] = useState<"daily" | "ingredients">("daily");
  const [stockDate, setStockDate] = useState(getIstDateString());
  const [dailyItems, setDailyItems] = useState<DailyStockItem[]>([]);
  const [history, setHistory] = useState<
    {
      id: number;
      businessDate: string;
      productName: string;
      preparedQty: number;
      soldQty: number;
      reservedQty: number;
      wastedQty: number;
      availableQty: number;
      wastagePercent: number;
    }[]
  >([]);
  const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add ingredient state
  const [ingName, setIngName] = useState("");
  const [ingCat, setIngCat] = useState<ExpenseCategory>("rice");
  const [ingUnit, setIngUnit] = useState("kg");
  const [ingOpening, setIngOpening] = useState("0");
  const [ingLow, setIngLow] = useState("5");
  const [ingCost, setIngCost] = useState("0");
  const [ingExpiry, setIngExpiry] = useState("");

  // Quick stock movement modal state
  const [moveTarget, setMoveTarget] = useState<IngredientRow | null>(null);
  const [moveType, setMoveType] = useState<"purchase" | "used" | "wasted" | "adjustment">("purchase");
  const [moveQty, setMoveQty] = useState("");
  const [moveNotes, setMoveNotes] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, iRes] = await Promise.all([
        fetch(`/api/admin/inventory/daily-stock?date=${stockDate}`, { cache: "no-store" }),
        fetch("/api/admin/inventory/ingredients", { cache: "no-store" }),
      ]);
      const dJson = (await dRes.json()) as {
        items?: DailyStockItem[];
        history?: typeof history;
        error?: string;
      };
      const iJson = (await iRes.json()) as {
        ingredients?: IngredientRow[];
        movements?: MovementRow[];
        error?: string;
      };
      if (dRes.ok) {
        setDailyItems(dJson.items ?? []);
        setHistory(dJson.history ?? []);
      }
      if (iRes.ok) {
        setIngredients(iJson.ingredients ?? []);
        setMovements(iJson.movements ?? []);
      }
    } catch {
      setMsg({ type: "err", text: "Network error loading inventory." });
    } finally {
      setLoading(false);
    }
  }, [stockDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateDaily = async (
    productId: number,
    payload: { mode: "set" | "add_prepared" | "add_wasted"; preparedQty?: number; wastedQty?: number },
  ) => {
    setMsg(null);
    const res = await fetch("/api/admin/inventory/daily-stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessDate: stockDate, productId, ...payload }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Update failed" });
    } else {
      setMsg({ type: "ok", text: lang === "ml" ? "സ്റ്റോക്ക് പുതുക്കി!" : "Daily stock updated." });
      await loadAll();
    }
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/inventory/ingredients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ingName,
        category: ingCat,
        unit: ingUnit,
        openingStock: Number(ingOpening),
        lowStockThreshold: Number(ingLow),
        unitCost: Number(ingCost),
        expiryDate: ingExpiry || null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Failed to add ingredient" });
    } else {
      setMsg({ type: "ok", text: lang === "ml" ? "സാധനം ചേർത്തു!" : "Ingredient added." });
      setIngName("");
      setIngOpening("0");
      setIngCost("0");
      setIngExpiry("");
      await loadAll();
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    setMsg(null);
    const res = await fetch(`/api/admin/inventory/ingredients/${moveTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movementType: moveType,
        quantity: Number(moveQty),
        businessDate: getIstDateString(),
        notes: moveNotes || null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Stock movement failed" });
    } else {
      setMsg({ type: "ok", text: lang === "ml" ? "സ്റ്റോക്ക് മാറ്റി!" : "Stock updated." });
      setMoveTarget(null);
      setMoveQty("");
      setMoveNotes("");
      await loadAll();
    }
  };

  return (
    <div className={`space-y-6 ${lang === "ml" ? "font-ml" : ""}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            {t(lang, "inventoryEyebrow")}
          </p>
          <h1 className="font-serif text-3xl font-bold text-ivory">
            {t(lang, "inventoryTitle")}
          </h1>
          <p className="mt-1 text-xs text-muted">{t(lang, "inventorySubtitle")}</p>
        </div>
        <div className="flex gap-1 rounded-full border border-border-warm bg-espresso p-1">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
              tab === "daily" ? "bg-gold text-white" : "text-muted hover:text-ivory"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            {t(lang, "tabDailyStock")}
          </button>
          <button
            type="button"
            onClick={() => setTab("ingredients")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
              tab === "ingredients" ? "bg-gold text-white" : "text-muted hover:text-ivory"
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            {t(lang, "tabIngredients")} ({ingredients.length})
          </button>
        </div>
      </div>

      {msg ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            msg.type === "ok"
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-crimson/40 bg-[#fde8e6] text-crimson"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <span>{msg.text}</span>
        </div>
      ) : null}

      {tab === "daily" ? (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-muted">
              {t(lang, "date")} (IST):
              <input
                type="date"
                value={stockDate}
                onChange={(e) => setStockDate(e.target.value)}
                className="ml-2 rounded-xl border border-border-warm bg-espresso px-3 py-1.5 text-sm text-ivory"
              />
            </label>
          </div>

          {loading && !dailyItems.length ? (
            <p className="text-sm text-muted">{t(lang, "loading")}</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {dailyItems.map((item) => (
                <div key={item.productId} className="glass-card rounded-2xl p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-xl font-bold text-ivory">
                        {item.nameEn}
                      </h2>
                      {item.nameMl ? (
                        <p className="font-ml text-xs text-gold-soft">{item.nameMl}</p>
                      ) : null}
                    </div>
                    <span className="rounded-full bg-spice px-3 py-1 text-xs font-bold text-gold">
                      {formatINR(item.price)}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
                    <div className="rounded-xl bg-obsidian p-2.5">
                      <p className="text-[10px] text-muted">{t(lang, "preparedToday")}</p>
                      <p className="font-serif text-xl font-bold text-ivory">{item.preparedQty}</p>
                    </div>
                    <div className="rounded-xl bg-obsidian p-2.5">
                      <p className="text-[10px] text-muted">{t(lang, "soldQty")}</p>
                      <p className="font-serif text-xl font-bold text-gold">{item.soldQty}</p>
                    </div>
                    <div className="rounded-xl bg-obsidian p-2.5">
                      <p className="text-[10px] text-muted">{t(lang, "reservedQty")}</p>
                      <p className="font-serif text-xl font-bold text-saffron">{item.reservedQty}</p>
                    </div>
                    <div className="rounded-xl bg-obsidian p-2.5">
                      <p className="text-[10px] text-muted">{t(lang, "wastedQty")}</p>
                      <p className="font-serif text-xl font-bold text-crimson">{item.wastedQty}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-600/30 bg-emerald-50 p-2.5">
                      <p className="text-[10px] text-emerald-800">{t(lang, "availableQty")}</p>
                      <p className="font-serif text-xl font-bold text-emerald-800">{item.availableQty}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {[10, 25, 50, 100].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => updateDaily(item.productId, { mode: "add_prepared", preparedQty: n })}
                        className="gold-gradient rounded-full px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-110"
                      >
                        +{n} {t(lang, "preparedToday")}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => updateDaily(item.productId, { mode: "add_wasted", wastedQty: 1 })}
                      className="rounded-full border border-crimson/40 bg-[#fde8e6] px-3.5 py-1.5 text-xs font-bold text-crimson"
                    >
                      +1 {t(lang, "wastedQty")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="glass-card overflow-x-auto rounded-2xl">
            <div className="border-b border-border-warm px-5 py-3">
              <h3 className="font-serif text-lg font-bold text-ivory">
                {t(lang, "history7Days")}
              </h3>
            </div>
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">{t(lang, "date")}</th>
                  <th className="px-4 py-3">{t(lang, "productName")}</th>
                  <th className="px-4 py-3">{t(lang, "preparedToday")}</th>
                  <th className="px-4 py-3">{t(lang, "soldQty")}</th>
                  <th className="px-4 py-3">{t(lang, "wastedQty")}</th>
                  <th className="px-4 py-3">{t(lang, "availableQty")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/70">
                {!history.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted">
                      {t(lang, "noDataYet")}
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3 text-xs text-muted">{h.businessDate}</td>
                      <td className="px-4 py-3 font-medium text-ivory">{h.productName}</td>
                      <td className="px-4 py-3">{h.preparedQty}</td>
                      <td className="px-4 py-3 font-semibold text-gold">{h.soldQty}</td>
                      <td className="px-4 py-3 text-crimson">{h.wastedQty} ({h.wastagePercent}%)</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{h.availableQty}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleAddIngredient}
            className="glass-card grid gap-3 rounded-2xl border-gold/25 p-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-gold sm:col-span-2 lg:col-span-4">
              <Plus className="h-4 w-4" />
              {t(lang, "addIngredient")}
            </h2>
            <input
              required
              placeholder={`${t(lang, "ingredientName")} (EN / മലയാളം)`}
              value={ingName}
              onChange={(e) => setIngName(e.target.value)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory lg:col-span-2"
            />
            <select
              value={ingCat}
              onChange={(e) => setIngCat(e.target.value as ExpenseCategory)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {expenseCatLabel(lang, c)}
                </option>
              ))}
            </select>
            <select
              value={ingUnit}
              onChange={(e) => setIngUnit(e.target.value)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              {STOCK_UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            <label className="text-xs text-muted">
              {t(lang, "openingStock")}
              <input
                type="number"
                step="0.001"
                min="0"
                value={ingOpening}
                onChange={(e) => setIngOpening(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "lowStockAlert")}
              <input
                type="number"
                step="0.001"
                min="0"
                value={ingLow}
                onChange={(e) => setIngLow(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "unitCost")}
              <input
                type="number"
                step="0.01"
                min="0"
                value={ingCost}
                onChange={(e) => setIngCost(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <label className="text-xs text-muted">
              {t(lang, "expiryDate")} ({t(lang, "optional")})
              <input
                type="date"
                value={ingExpiry}
                onChange={(e) => setIngExpiry(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
              />
            </label>
            <button
              type="submit"
              className="gold-gradient rounded-full px-5 py-2.5 text-sm font-bold text-white sm:col-span-2 lg:col-span-4 lg:w-fit"
            >
              {t(lang, "addIngredient")}
            </button>
          </form>

          {/* Mobile Ingredients Card List */}
          <div className="space-y-3 md:hidden">
            {!ingredients.length ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
                {t(lang, "noDataYet")}
              </div>
            ) : (
              ingredients.map((ing) => (
                <article key={ing.id} className="glass-card space-y-2.5 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-ivory">{ing.name}</p>
                      <p className="text-xs text-muted">
                        {formatINR(ing.unitCost)}/{ing.unit}
                        {ing.expiryDate ? ` • Exp ${ing.expiryDate}` : ""}
                      </p>
                    </div>
                    <p className="font-serif text-xl font-bold text-gold">
                      {ing.currentStock} <span className="text-xs">{ing.unit}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ing.isLowStock ? (
                      <span className="rounded-full bg-[#fde8e6] px-2.5 py-0.5 text-[11px] font-bold text-crimson">
                        {t(lang, "lowStockBadge")}
                      </span>
                    ) : null}
                    {ing.isExpiringSoon ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0dd] px-2.5 py-0.5 text-[11px] font-bold text-saffron">
                        <Clock className="h-3 w-3" /> {t(lang, "expiringSoonBadge")}
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMoveTarget(ing);
                      setMoveType("purchase");
                      setMoveQty("");
                      setMoveNotes("");
                    }}
                    className="gold-gradient min-h-[42px] w-full rounded-full px-4 py-2 text-xs font-bold text-white"
                  >
                    {t(lang, "recordMovement")}
                  </button>
                </article>
              ))
            )}
          </div>

          <div className="glass-card hidden overflow-x-auto rounded-2xl md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">{t(lang, "ingredientName")}</th>
                  <th className="px-4 py-3">{t(lang, "currentStock")}</th>
                  <th className="px-4 py-3">{t(lang, "unitCost")}</th>
                  <th className="px-4 py-3">Today (+/−)</th>
                  <th className="px-4 py-3">{t(lang, "expiryDate")}</th>
                  <th className="px-4 py-3 text-right">{t(lang, "actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/70">
                {!ingredients.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted">
                      {t(lang, "noDataYet")}
                    </td>
                  </tr>
                ) : (
                  ingredients.map((ing) => (
                    <tr key={ing.id}>
                      <td className="px-4 py-3 font-semibold text-ivory">
                        {ing.name}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {ing.isLowStock ? (
                            <span className="rounded-full bg-[#fde8e6] px-2 py-0.5 text-[10px] font-bold text-crimson">
                              {t(lang, "lowStockBadge")}
                            </span>
                          ) : null}
                          {ing.isExpiringSoon ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0dd] px-2 py-0.5 text-[10px] font-bold text-saffron">
                              <Clock className="h-3 w-3" /> {t(lang, "expiringSoonBadge")}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold text-gold">
                        {ing.currentStock} {ing.unit}
                        <span className="block text-[11px] font-normal text-muted">
                          Limit: {ing.lowStockThreshold} {ing.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatINR(ing.unitCost)}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        +{ing.todayPurchased} / −{ing.todayUsed} / ✕{ing.todayWasted}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {ing.expiryDate || "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setMoveTarget(ing);
                            setMoveType("purchase");
                            setMoveQty("");
                            setMoveNotes("");
                          }}
                          className="rounded-full border border-gold/40 bg-obsidian px-3 py-1.5 text-xs font-bold text-gold hover:bg-surface-elevated"
                        >
                          {t(lang, "recordMovement")}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="glass-card overflow-x-auto rounded-2xl">
            <div className="border-b border-border-warm px-5 py-3">
              <h3 className="font-serif text-lg font-bold text-ivory">
                {t(lang, "recentMovements")}
              </h3>
            </div>
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-border-warm uppercase text-muted">
                <tr>
                  <th className="px-4 py-2.5">{t(lang, "date")}</th>
                  <th className="px-4 py-2.5">{t(lang, "ingredientName")}</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">{t(lang, "quantity")}</th>
                  <th className="px-4 py-2.5">{t(lang, "notes")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/60">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-muted">{m.businessDate}</td>
                    <td className="px-4 py-2.5 font-medium text-ivory">{m.ingredientName}</td>
                    <td className="px-4 py-2.5 uppercase text-gold">{m.movementType}</td>
                    <td className="px-4 py-2.5">{m.quantity} {m.unit}</td>
                    <td className="px-4 py-2.5 text-muted">{m.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {moveTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setMoveTarget(null)}
        >
          <form
            onSubmit={submitMovement}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md space-y-4 rounded-2xl p-6"
          >
            <h3 className="font-serif text-xl font-bold text-gold">
              {moveTarget.name} ({moveTarget.currentStock} {moveTarget.unit})
            </h3>
            <select
              value={moveType}
              onChange={(e) =>
                setMoveType(
                  e.target.value as "purchase" | "used" | "wasted" | "adjustment",
                )
              }
              className="w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              <option value="purchase">{t(lang, "movementPurchase")}</option>
              <option value="used">{t(lang, "movementUsed")}</option>
              <option value="wasted">{t(lang, "movementWasted")}</option>
              <option value="adjustment">{t(lang, "movementAdjust")}</option>
            </select>
            <input
              type="number"
              step="0.001"
              min="0"
              required
              placeholder={`${t(lang, "quantity")} (${moveTarget.unit})`}
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value)}
              className="w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
            <input
              placeholder={t(lang, "notes")}
              value={moveNotes}
              onChange={(e) => setMoveNotes(e.target.value)}
              className="w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="rounded-full border border-border-warm px-4 py-2 text-xs font-semibold text-muted"
              >
                {t(lang, "cancel")}
              </button>
              <button
                type="submit"
                className="gold-gradient rounded-full px-5 py-2 text-xs font-bold text-white"
              >
                {t(lang, "save")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
