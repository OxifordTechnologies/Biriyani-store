"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Download,
  Printer,
  FileSpreadsheet,
  Upload,
  TrendingUp,
  Store,
  ReceiptIndianRupee,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  ChevronDown,
  ChevronUp,
  Scale,
  StickyNote,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type ExpenseCategory,
} from "@/db/schema";
import {
  STOCK_UNIT_OPTIONS,
  expenseCatLabel,
  paymentLabel,
  t,
} from "@/lib/admin-i18n";
import { buildUtf8Csv } from "@/lib/costing";
import {
  EXPENSE_CATALOG,
  findGroupForCategory,
} from "@/lib/expense-catalog";
import { formatINR } from "@/lib/format";
import { getIstDateString, getIstTimeString, type DatePreset } from "@/lib/ist";
import { useAdminLang } from "./AdminLangProvider";

const CUSTOM_SUBITEMS_KEY = "chankile-custom-subitems";

interface CustomSubItem {
  id: string;
  groupId: string;
  label: string;
  category: ExpenseCategory;
  defaultUnit: string;
}

interface ExpenseRow {
  id: number;
  businessDate: string;
  expenseTime: string;
  itemName: string;
  category: ExpenseCategory;
  supplierName: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  receiptUrl: string | null;
  notes: string | null;
}

interface ExpensesResponse {
  expenses: ExpenseRow[];
  summary: {
    totalAmount: number;
    count: number;
    averageAmount: number;
    byCategory: { category: ExpenseCategory; total: number; count: number }[];
  };
  suppliers: {
    supplierName: string;
    totalSpent: number;
    entryCount: number;
    lastPurchaseDate: string;
  }[];
  priceTrends: {
    itemName: string;
    unit: string;
    category: ExpenseCategory;
    latestDate: string;
    latestPrice: number;
    previousAvgPrice: number;
    minPrice: number;
    maxPrice: number;
    delta: number;
    percentChange: number;
    observations: number;
    isRising: boolean;
  }[];
  ingredients: { id: number; name: string; unit: string; unitCost: number }[];
}

export function ExpensesClient({ canManage }: { canManage: boolean }) {
  const { lang } = useAdminLang();
  const [preset, setPreset] = useState<DatePreset>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"entries" | "suppliers" | "trends">("entries");

  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Custom sub-items saved locally per browser so users can extend any category easily
  const [customItems, setCustomItems] = useState<CustomSubItem[]>([]);
  const [addingSubItem, setAddingSubItem] = useState(false);
  const [newSubItemLabel, setNewSubItemLabel] = useState("");

  // Simple-first entry state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [businessDate, setBusinessDate] = useState(getIstDateString());
  const [expenseTime, setExpenseTime] = useState(getIstTimeString());
  const [selectedGroupId, setSelectedGroupId] = useState<string>("chicken");
  const [category, setCategory] = useState<ExpenseCategory>("chicken");
  const [itemName, setItemName] = useState("Broiler Chicken");
  const [directAmount, setDirectAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>("cash");

  // Optional Drawer 1: Weight / Qty × Rate calculator (collapsed by default)
  const [useQtyMode, setUseQtyMode] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("kg");
  const [unitPrice, setUnitPrice] = useState("");
  const [ingredientId, setIngredientId] = useState("");
  const [addToInventory, setAddToInventory] = useState(true);

  // Optional Drawer 2: Shop / Supplier, Note & Bill Photo (collapsed by default)
  const [showExtras, setShowExtras] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(CUSTOM_SUBITEMS_KEY) || "[]",
      ) as CustomSubItem[];
      if (Array.isArray(saved)) setCustomItems(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Update default selected item name when user first switches language
  const selectedGroup = useMemo(
    () =>
      EXPENSE_CATALOG.find((g) => g.id === selectedGroupId) ??
      EXPENSE_CATALOG[0],
    [selectedGroupId],
  );

  const groupSubItems = useMemo(() => {
    const builtIn = selectedGroup.items.map((item) => ({
      id: item.id,
      label: lang === "ml" ? item.labelMl : item.labelEn,
      category: item.category,
      defaultUnit: item.defaultUnit,
      isCustom: false,
    }));
    const custom = customItems
      .filter((c) => c.groupId === selectedGroup.id)
      .map((c) => ({
        id: c.id,
        label: c.label,
        category: c.category,
        defaultUnit: c.defaultUnit,
        isCustom: true,
      }));
    return [...builtIn, ...custom];
  }, [selectedGroup, lang, customItems]);

  const computedTotal = useQtyMode
    ? Math.round((Number(quantity) || 0) * (Number(unitPrice) || 0) * 100) / 100
    : Math.round((Number(directAmount) || 0) * 100) / 100;

  const loadData = useCallback(async () => {
    if (preset === "custom" && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range: preset });
      if (preset === "custom") {
        qs.set("from", customFrom);
        qs.set("to", customTo);
      }
      if (filterCategory !== "all") qs.set("category", filterCategory);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/admin/expenses?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ExpensesResponse & { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Failed to load expenses",
        });
        return;
      }
      setData(json);
    } catch {
      setFeedback({ type: "err", text: "Network error loading expenses." });
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo, filterCategory, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pickGroup = (groupId: string) => {
    const group = EXPENSE_CATALOG.find((g) => g.id === groupId);
    if (!group) return;
    setSelectedGroupId(group.id);
    setAddingSubItem(false);
    const first = group.items[0];
    if (first) {
      setCategory(first.category);
      setItemName(lang === "ml" ? first.labelMl : first.labelEn);
      setUnit(first.defaultUnit);
    } else {
      setCategory(group.defaultCategory);
      setItemName(lang === "ml" ? group.labelMl : group.labelEn);
    }
  };

  const handleSaveCustomSubItem = () => {
    const trimmed = newSubItemLabel.trim();
    if (!trimmed) return;
    const item: CustomSubItem = {
      id: `custom-${Date.now().toString(36)}`,
      groupId: selectedGroup.id,
      label: trimmed,
      category: selectedGroup.defaultCategory,
      defaultUnit: selectedGroup.items[0]?.defaultUnit ?? "kg",
    };
    const next = [...customItems, item];
    setCustomItems(next);
    try {
      localStorage.setItem(CUSTOM_SUBITEMS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    setItemName(trimmed);
    setCategory(item.category);
    setUnit(item.defaultUnit);
    setNewSubItemLabel("");
    setAddingSubItem(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setBusinessDate(getIstDateString());
    setExpenseTime(getIstTimeString());
    setDirectAmount("");
    setQuantity("1");
    setUnitPrice("");
    setUseQtyMode(false);
    setShowExtras(false);
    setSupplierName("");
    setPaymentMethod("cash");
    setReceiptUrl(null);
    setIngredientId("");
    setNotes("");
    setAddingSubItem(false);
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setFeedback({ type: "err", text: json.error || "Upload failed" });
        return;
      }
      setReceiptUrl(json.url);
    } catch {
      setFeedback({ type: "err", text: "Upload failed." });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = itemName.trim() || (lang === "ml" ? selectedGroup.labelMl : selectedGroup.labelEn);
    if (computedTotal <= 0) {
      setFeedback({
        type: "err",
        text:
          lang === "ml"
            ? "ദയവായി എത്ര രൂപയായി എന്ന് നൽകുക."
            : "Please enter the amount spent (₹).",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = useQtyMode
        ? {
            businessDate,
            expenseTime,
            itemName: finalName,
            category,
            quantity: Number(quantity) || 1,
            unit,
            unitPrice: Number(unitPrice) || 0,
            totalAmount: computedTotal,
            supplierName: supplierName.trim() || null,
            paymentMethod,
            receiptUrl,
            ingredientId: ingredientId ? Number(ingredientId) : null,
            addToInventory: Boolean(ingredientId && addToInventory),
            notes: notes.trim() || null,
          }
        : {
            businessDate,
            expenseTime,
            itemName: finalName,
            category,
            quantity: 1,
            unit: "bill",
            unitPrice: computedTotal,
            totalAmount: computedTotal,
            supplierName: supplierName.trim() || null,
            paymentMethod,
            receiptUrl,
            ingredientId: null,
            addToInventory: false,
            notes: notes.trim() || null,
          };

      const res = await fetch(
        editingId ? `/api/admin/expenses/${editingId}` : "/api/admin/expenses",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Could not save expense",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: editingId
          ? t(lang, "expenseUpdated")
          : lang === "ml"
            ? `${finalName} — ${formatINR(computedTotal)} സേവ് ചെയ്തു!`
            : `Saved: ${finalName} — ${formatINR(computedTotal)}`,
      });
      resetForm();
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Network error while saving expense." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        lang === "ml"
          ? "ഈ ചെലവ് നീക്കം ചെയ്യണോ?"
          : "Delete this expense entry?",
      )
    )
      return;
    setFeedback(null);
    const res = await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setFeedback({ type: "ok", text: t(lang, "expenseDeleted") });
      await loadData();
    } else {
      const j = (await res.json()) as { error?: string };
      setFeedback({ type: "err", text: j.error || "Delete failed" });
    }
  };

  const startEdit = (row: ExpenseRow) => {
    const group = findGroupForCategory(row.category);
    setEditingId(row.id);
    setBusinessDate(row.businessDate);
    setExpenseTime(row.expenseTime);
    setSelectedGroupId(group.id);
    setCategory(row.category);
    setItemName(row.itemName);
    setPaymentMethod(row.paymentMethod);

    if (row.unit.toLowerCase() === "bill") {
      setUseQtyMode(false);
      setDirectAmount(String(row.totalAmount));
      setQuantity("1");
      setUnitPrice("");
    } else {
      setUseQtyMode(true);
      setQuantity(String(row.quantity));
      setUnit(row.unit);
      setUnitPrice(String(row.unitPrice));
      setDirectAmount("");
    }

    const hasOptional = Boolean(row.supplierName || row.notes || row.receiptUrl);
    setShowExtras(hasOptional);
    setSupplierName(row.supplierName ?? "");
    setReceiptUrl(row.receiptUrl);
    setNotes(row.notes ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exportCsv = () => {
    if (!data?.expenses.length) return;
    const headers = [
      "Date",
      "Time",
      "Item Name",
      "Category",
      "Qty / Mode",
      "Unit Price (INR)",
      "Total (INR)",
      "Supplier",
      "Payment",
      "Notes",
    ];
    const rows = data.expenses.map((r) => [
      r.businessDate,
      r.expenseTime,
      r.itemName,
      expenseCatLabel(lang, r.category),
      r.unit === "bill" ? "Direct amount" : `${r.quantity} ${r.unit}`,
      r.unit === "bill" ? "" : r.unitPrice,
      r.totalAmount,
      r.supplierName ?? "",
      paymentLabel(lang, r.paymentMethod),
      r.notes ?? "",
    ]);
    const csv = buildUtf8Csv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `chankile-expenses-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const exportExcel = () => {
    if (!data?.expenses.length) return;
    const sheetData = data.expenses.map((r) => ({
      Date: r.businessDate,
      Time: r.expenseTime,
      Item: r.itemName,
      Category: expenseCatLabel(lang, r.category),
      "Qty / Mode":
        r.unit === "bill" ? "Direct amount" : `${r.quantity} ${r.unit}`,
      "Unit Price (₹)": r.unit === "bill" ? "" : r.unitPrice,
      "Total (₹)": r.totalAmount,
      Supplier: r.supplierName ?? "",
      Payment: paymentLabel(lang, r.paymentMethod),
      Notes: r.notes ?? "",
    }));
    const ws = XLSX.utils.json_to_sheet(sheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses");
    XLSX.writeFile(wb, `chankile-expenses-${preset}.xlsx`);
  };

  const risingCount = data?.priceTrends.filter((p) => p.isRising).length ?? 0;

  return (
    <div className={`space-y-6 ${lang === "ml" ? "font-ml" : ""}`}>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            {t(lang, "expensesEyebrow")}
          </p>
          <h1 className="font-serif text-3xl font-bold text-ivory">
            {t(lang, "expensesTitle")}
          </h1>
          <p className="mt-1 text-xs text-muted">
            {lang === "ml"
              ? "സാധനം തിരഞ്ഞെടുക്കുക → എത്ര രൂപയായി എന്ന് അടിക്കുക → സേവ് ചെയ്യുക."
              : "Pick item → Enter ₹ amount → Save. Weight & details are optional."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportExcel}
            disabled={!data?.expenses.length}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-espresso px-3.5 py-2 text-xs font-semibold text-ivory hover:border-gold/40 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            {t(lang, "exportExcel")}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data?.expenses.length}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-espresso px-3.5 py-2 text-xs font-semibold text-ivory hover:border-gold/40 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-gold" />
            {t(lang, "exportCsv")}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-espresso px-3.5 py-2 text-xs font-semibold text-ivory hover:border-gold/40"
          >
            <Printer className="h-3.5 w-3.5 text-saffron" />
            {t(lang, "exportPdf")}
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium print:hidden ${
            feedback.type === "ok"
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-crimson/40 bg-[#fde8e6] text-crimson"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* SUPER-SIMPLE 3-STEP EXPENSE ENTRY */}
      {canManage ? (
        <form
          onSubmit={handleSubmit}
          className="glass-card space-y-5 rounded-3xl border-gold/25 p-5 sm:p-6 print:hidden"
        >
          {/* Top Bar: Title + Date/Time */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-warm pb-4">
            <div className="flex items-center gap-2">
              <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-gold sm:text-2xl">
                <Plus className="h-5 w-5" />
                {editingId ? t(lang, "editExpense") : t(lang, "addExpense")}
              </h2>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="ml-2 rounded-full border border-border-warm px-3 py-1 text-xs font-semibold text-muted hover:text-ivory"
                >
                  {t(lang, "cancel")}
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                required
                aria-label={t(lang, "date")}
                value={businessDate}
                onChange={(e) => setBusinessDate(e.target.value)}
                className="rounded-xl border border-border-warm bg-obsidian px-3 py-1.5 text-xs font-semibold text-ivory sm:text-sm"
              />
              <input
                type="time"
                required
                aria-label={t(lang, "time")}
                value={expenseTime}
                onChange={(e) => setExpenseTime(e.target.value)}
                className="rounded-xl border border-border-warm bg-obsidian px-3 py-1.5 text-xs font-semibold text-ivory sm:text-sm"
              />
            </div>
          </div>

          {/* Step 1: Pick Main Category */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              {lang === "ml"
                ? "1. ഏത് വിഭാഗമാണ്?"
                : "1. Choose Category"}
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
              {EXPENSE_CATALOG.map((group) => {
                const active = selectedGroup.id === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => pickGroup(group.id)}
                    className={`inline-flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2 text-center text-[11px] font-semibold leading-tight transition sm:min-h-0 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2.5 sm:text-sm ${
                      active
                        ? "bg-gold text-white shadow-sm ring-2 ring-gold/30"
                        : "border border-border-warm bg-obsidian text-ivory hover:border-gold/50 hover:bg-surface-elevated"
                    }`}
                  >
                    <span className="text-base sm:text-sm" aria-hidden="true">{group.emoji}</span>
                    <span className="line-clamp-1">{lang === "ml" ? group.labelMl : group.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pick Sub-item (or add your own custom sub-item) */}
          <div className="space-y-2 rounded-2xl border border-border-warm bg-obsidian/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                {lang === "ml"
                  ? `2. ${selectedGroup.labelMl} — ഏത് സാധനമാണ്?`
                  : `2. ${selectedGroup.labelEn} — Pick Item`}
              </p>
              <span className="text-[11px] text-muted">
                {lang === "ml"
                  ? "ഇല്ലാത്ത സാധനം + പുതിയത് ചേർക്കാം"
                  : "Missing one? Tap + New item"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {groupSubItems.map((sub) => {
                const isSelected =
                  itemName.trim().toLowerCase() === sub.label.toLowerCase();
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setItemName(sub.label);
                      setCategory(sub.category);
                      setUnit(sub.defaultUnit);
                    }}
                    className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                      isSelected
                        ? "border-2 border-gold bg-surface-elevated text-gold"
                        : "border border-border-warm bg-espresso text-ivory hover:border-gold/40"
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}

              {!addingSubItem ? (
                <button
                  type="button"
                  onClick={() => setAddingSubItem(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-gold/50 bg-transparent px-3.5 py-2 text-sm font-semibold text-gold hover:bg-surface-elevated"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {lang === "ml" ? "പുതിയത് ചേർക്കുക" : "New item"}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    type="text"
                    placeholder={
                      lang === "ml"
                        ? "സാധനത്തിന്റെ പേര്..."
                        : "Type item (EN / മലയാളം)..."
                    }
                    value={newSubItemLabel}
                    onChange={(e) => setNewSubItemLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveCustomSubItem();
                      }
                    }}
                    className="rounded-full border border-gold bg-espresso px-3.5 py-1.5 text-sm text-ivory focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCustomSubItem}
                    className="rounded-full bg-gold px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    {lang === "ml" ? "ചേർക്കുക" : "Add"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingSubItem(false);
                      setNewSubItemLabel("");
                    }}
                    className="rounded-full border border-border-warm px-3 py-1.5 text-xs text-muted"
                  >
                    {t(lang, "cancel")}
                  </button>
                </div>
              )}
            </div>

            {/* Editable Selected Item Label (subtle, optional tweak) */}
            <input
              type="text"
              aria-label={t(lang, "itemName")}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                lang === "ml"
                  ? "തിരഞ്ഞെടുത്ത സാധനം (മാറ്റണമെങ്കിൽ ടൈപ്പ് ചെയ്യാം)"
                  : "Selected item (or type custom name)"
              }
              className="mt-2 w-full rounded-xl border border-border-warm bg-espresso px-3.5 py-2 text-sm text-ivory"
            />
          </div>

          {/* Step 3: Enter Amount (₹) + Payment + Save */}
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_auto] lg:items-end">
            {!useQtyMode ? (
              <div>
                <label
                  htmlFor="simple-amount"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted"
                >
                  {lang === "ml"
                    ? "3. എത്ര രൂപയായി? (₹)"
                    : "3. Total Amount Spent (₹)"}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-serif text-2xl font-bold text-gold">
                    ₹
                  </span>
                  <input
                    id="simple-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    required
                    placeholder="0"
                    value={directAmount}
                    onChange={(e) => setDirectAmount(e.target.value)}
                    className="w-full rounded-2xl border-2 border-gold/40 bg-obsidian py-3.5 pl-11 pr-4 font-serif text-3xl font-bold text-ivory placeholder:text-muted/40 focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-gold/30 bg-[#fff5e6] p-4 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
                    <Scale className="h-3.5 w-3.5" />
                    {lang === "ml"
                      ? "3. അളവും നിരക്കും (kg × വില = ആകെ തുക)"
                      : "3. Weight / Qty × Rate = Auto Total"}
                  </p>
                  <span className="font-serif text-2xl font-bold text-gold">
                    {formatINR(computedTotal)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-muted">
                    {lang === "ml" ? "എത്ര എടുത്തു?" : "How much?"}
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      inputMode="decimal"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border-warm bg-espresso px-3 py-2.5 text-base font-bold text-ivory"
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted">
                    {lang === "ml" ? "യൂണിറ്റ്" : "Unit"}
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border-warm bg-espresso px-3 py-2.5 text-base text-ivory"
                    >
                      {STOCK_UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-muted">
                    {lang === "ml"
                      ? `1 ${unit}-ന് എത്ര ₹?`
                      : `Rate per ${unit} (₹)`}
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      required
                      placeholder="0"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border-warm bg-espresso px-3 py-2.5 text-base font-bold text-ivory"
                    />
                  </label>
                </div>

                {!editingId && data?.ingredients.length ? (
                  <div className="flex flex-wrap items-center gap-3 border-t border-gold/20 pt-2.5">
                    <select
                      value={ingredientId}
                      onChange={(e) => setIngredientId(e.target.value)}
                      className="rounded-lg border border-border-warm bg-espresso px-3 py-1.5 text-xs text-ivory"
                    >
                      <option value="">{t(lang, "selectIngredient")}</option>
                      {data.ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} ({ing.unit})
                        </option>
                      ))}
                    </select>
                    {ingredientId ? (
                      <label className="flex items-center gap-2 text-xs text-ivory">
                        <input
                          type="checkbox"
                          checked={addToInventory}
                          onChange={(e) => setAddToInventory(e.target.checked)}
                          className="accent-gold"
                        />
                        {t(lang, "alsoAddInventory")}
                      </label>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            {/* Payment pills */}
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                {t(lang, "paymentMethod")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      paymentMethod === pm
                        ? "bg-gold text-white"
                        : "border border-border-warm bg-obsidian text-ivory hover:border-gold/50"
                    }`}
                  >
                    {paymentLabel(lang, pm)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="gold-gradient h-14 rounded-full px-8 text-base font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              {saving
                ? t(lang, "saving")
                : editingId
                  ? t(lang, "save")
                  : lang === "ml"
                    ? "ചെലവ് സേവ് ചെയ്യുക"
                    : "Save Expense"}
            </button>
          </div>

          {/* Optional Toggle Buttons */}
          <div className="flex flex-wrap gap-2.5 border-t border-border-warm pt-4">
            <button
              type="button"
              onClick={() => {
                setUseQtyMode((prev) => {
                  const next = !prev;
                  if (next && !unitPrice && directAmount) {
                    setQuantity("1");
                    setUnitPrice(directAmount);
                  }
                  if (!next && computedTotal > 0) {
                    setDirectAmount(String(computedTotal));
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                useQtyMode
                  ? "border-gold bg-surface-elevated text-gold"
                  : "border-border-warm bg-obsidian text-muted hover:border-gold/40 hover:text-ivory"
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {useQtyMode
                ? lang === "ml"
                  ? "നേരിട്ട് തുക അടിക്കാം (Hide kg)"
                  : "Back to simple ₹ amount"
                : lang === "ml"
                  ? "+ അളവും നിരക്കും ചേർക്കാം (kg × വില)"
                  : "+ Add kg / Qty & Rate (Optional)"}
            </button>

            <button
              type="button"
              onClick={() => setShowExtras((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                showExtras
                  ? "border-gold bg-surface-elevated text-gold"
                  : "border-border-warm bg-obsidian text-muted hover:border-gold/40 hover:text-ivory"
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" />
              {lang === "ml"
                ? "കടയുടെ പേര്, കുറിപ്പ്, ബിൽ ഫോട്ടോ"
                : "Shop / Supplier, Note & Bill Photo"}
              {showExtras ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Optional Drawer 2: Shop / Supplier, Notes & Receipt */}
          {showExtras ? (
            <div className="grid gap-3 rounded-2xl border border-border-warm bg-obsidian/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-muted">
                {t(lang, "supplierName")} ({t(lang, "optional")})
                <input
                  list="supplier-list"
                  placeholder={
                    lang === "ml" ? "കട / സപ്ലയർ പേര്" : "Shop / Supplier name"
                  }
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-warm bg-espresso px-3 py-2 text-sm text-ivory"
                />
                <datalist id="supplier-list">
                  {data?.suppliers.map((s) => (
                    <option key={s.supplierName} value={s.supplierName} />
                  ))}
                </datalist>
              </label>

              <label className="text-xs font-semibold text-muted">
                {t(lang, "notes")} ({t(lang, "optional")})
                <input
                  placeholder={
                    lang === "ml" ? "കൂടുതൽ വിവരം..." : "Any extra note..."
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-warm bg-espresso px-3 py-2 text-sm text-ivory"
                />
              </label>

              <div className="flex flex-col justify-end gap-1.5">
                <span className="text-xs font-semibold text-muted">
                  {t(lang, "receiptImage")} ({t(lang, "optional")})
                </span>
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-espresso px-3.5 py-2 text-xs font-semibold text-ivory hover:border-gold/40">
                    <Upload className="h-3.5 w-3.5 text-gold" />
                    {uploading ? t(lang, "loading") : t(lang, "uploadReceipt")}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUpload(f);
                      }}
                    />
                  </label>
                  {receiptUrl ? (
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(receiptUrl)}
                      className="text-xs font-semibold text-emerald-700 underline"
                    >
                      View ✓
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </form>
      ) : null}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="glass-card col-span-2 rounded-2xl p-4 sm:col-span-1 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            {t(lang, "kpiTotalExpenses")}
          </p>
          <p className="mt-1.5 font-serif text-3xl font-bold text-gold sm:mt-2">
            {formatINR(data?.summary.totalAmount ?? 0)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            {t(lang, "entriesCount")}
          </p>
          <p className="mt-1.5 font-serif text-2xl font-bold text-ivory sm:mt-2 sm:text-3xl">
            {data?.summary.count ?? 0}
          </p>
          <p className="text-[11px] text-muted">
            {t(lang, "avgPurchase")}: {formatINR(data?.summary.averageAmount ?? 0)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            {t(lang, "risingPriceAlert")}
          </p>
          <p className="mt-1.5 font-serif text-2xl font-bold text-saffron sm:mt-2 sm:text-3xl">
            {risingCount}
          </p>
          <p className="text-[11px] text-muted">
            {lang === "ml" ? "കിലോ/യൂണിറ്റ് നിരക്ക്" : "Weight/unit (60d)"}
          </p>
        </div>
      </div>

      {/* Filters & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex gap-1 rounded-full border border-border-warm bg-espresso p-1">
          <button
            type="button"
            onClick={() => setTab("entries")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              tab === "entries"
                ? "bg-gold text-white"
                : "text-muted hover:text-ivory"
            }`}
          >
            <ReceiptIndianRupee className="h-3.5 w-3.5" />
            {t(lang, "tabEntries")}
          </button>
          <button
            type="button"
            onClick={() => setTab("suppliers")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              tab === "suppliers"
                ? "bg-gold text-white"
                : "text-muted hover:text-ivory"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            {t(lang, "tabSuppliers")}
          </button>
          <button
            type="button"
            onClick={() => setTab("trends")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              tab === "trends"
                ? "bg-gold text-white"
                : "text-muted hover:text-ivory"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            {t(lang, "tabPriceTrends")} ({risingCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder={t(lang, "search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-full border border-border-warm bg-espresso px-3.5 py-1.5 text-xs text-ivory"
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-full border border-border-warm bg-espresso px-3 py-1.5 text-xs text-ivory"
          >
            <option value="all">{t(lang, "all")}</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {expenseCatLabel(lang, c)}
              </option>
            ))}
          </select>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DatePreset)}
            className="rounded-full border border-border-warm bg-espresso px-3 py-1.5 text-xs font-semibold text-ivory"
          >
            <option value="today">{t(lang, "today")}</option>
            <option value="yesterday">{t(lang, "yesterday")}</option>
            <option value="this_week">{t(lang, "thisWeek")}</option>
            <option value="this_month">{t(lang, "thisMonth")}</option>
            <option value="custom">{t(lang, "custom")}</option>
          </select>
        </div>
      </div>

      {preset === "custom" ? (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border-warm bg-espresso p-4 print:hidden">
          <label className="text-xs text-muted">
            {t(lang, "fromIst")}
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="mt-1 block rounded-lg border border-border-warm bg-obsidian px-3 py-1.5 text-sm text-ivory"
            />
          </label>
          <label className="text-xs text-muted">
            {t(lang, "toIst")}
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="mt-1 block rounded-lg border border-border-warm bg-obsidian px-3 py-1.5 text-sm text-ivory"
            />
          </label>
        </div>
      ) : null}

      {/* Tab Content */}
      {tab === "entries" ? (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden print:hidden">
            {loading ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
                {t(lang, "loading")}
              </div>
            ) : !data?.expenses.length ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
                {t(lang, "noDataYet")}
              </div>
            ) : (
              data.expenses.map((r) => (
                <article key={r.id} className="glass-card space-y-2.5 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-ivory">{r.itemName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-spice px-2 py-0.5 text-[11px] font-medium text-ivory">
                          {expenseCatLabel(lang, r.category)}
                        </span>
                        <span className="text-[11px] text-muted">
                          {r.businessDate} • {r.expenseTime}
                        </span>
                      </div>
                    </div>
                    <p className="shrink-0 font-serif text-xl font-bold text-gold">
                      {formatINR(r.totalAmount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span>
                      {r.unit === "bill"
                        ? lang === "ml"
                          ? "ആകെ തുക"
                          : "Direct amount"
                        : `${r.quantity} ${r.unit} × ${formatINR(r.unitPrice)}`}
                    </span>
                    <span>• {paymentLabel(lang, r.paymentMethod)}</span>
                    {r.supplierName ? <span>• {r.supplierName}</span> : null}
                  </div>
                  {r.notes ? <p className="text-xs text-muted">{r.notes}</p> : null}

                  <div className="flex items-center justify-between border-t border-border-warm pt-2.5">
                    <div>
                      {r.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(r.receiptUrl)}
                          className="text-xs font-semibold text-gold underline"
                        >
                          View receipt
                        </button>
                      ) : null}
                    </div>
                    {canManage ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border-warm px-3 py-1 text-xs font-semibold text-ivory"
                        >
                          <Pencil className="h-3.5 w-3.5" /> {t(lang, "edit")}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-crimson/30 bg-[#fde8e6] px-3 py-1 text-xs font-semibold text-crimson"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> {t(lang, "delete")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <div className="glass-card hidden overflow-x-auto rounded-2xl md:block print:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">{t(lang, "date")}</th>
                <th className="px-4 py-3">{t(lang, "itemName")}</th>
                <th className="px-4 py-3">{t(lang, "category")}</th>
                <th className="px-4 py-3">{lang === "ml" ? "അളവ്" : "Details"}</th>
                <th className="px-4 py-3">{t(lang, "totalAmount")}</th>
                <th className="px-4 py-3">{t(lang, "supplierName")}</th>
                <th className="px-4 py-3">{t(lang, "paymentMethod")}</th>
                <th className="px-4 py-3 text-right print:hidden">
                  {t(lang, "actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/70">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted">
                    {t(lang, "loading")}
                  </td>
                </tr>
              ) : !data?.expenses.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted">
                    {t(lang, "noDataYet")}
                  </td>
                </tr>
              ) : (
                data.expenses.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-xs text-muted">
                      {r.businessDate}
                      <br />
                      {r.expenseTime}
                    </td>
                    <td className="px-4 py-3 font-medium text-ivory">
                      {r.itemName}
                      {r.notes ? (
                        <p className="text-[11px] text-muted">{r.notes}</p>
                      ) : null}
                      {r.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(r.receiptUrl)}
                          className="text-[11px] font-semibold text-gold underline print:hidden"
                        >
                          View receipt
                        </button>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-spice px-2.5 py-1 text-xs font-medium text-ivory">
                        {expenseCatLabel(lang, r.category)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {r.unit === "bill" ? (
                        <span className="text-muted">
                          {lang === "ml" ? "ആകെ തുക" : "Direct amount"}
                        </span>
                      ) : (
                        <>
                          {r.quantity} {r.unit}
                          <br />× {formatINR(r.unitPrice)}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-gold">
                      {formatINR(r.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {r.supplierName || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-ivory">
                      {paymentLabel(lang, r.paymentMethod)}
                    </td>
                    <td className="px-4 py-3 text-right print:hidden">
                      {canManage ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(r)}
                            aria-label="Edit"
                            className="rounded-lg border border-border-warm p-1.5 text-muted hover:border-gold hover:text-gold"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            aria-label="Delete"
                            className="rounded-lg border border-border-warm p-1.5 text-muted hover:border-crimson hover:text-crimson"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </>
      ) : tab === "suppliers" ? (
        <div className="glass-card overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">{t(lang, "supplierName")}</th>
                <th className="px-4 py-3">{t(lang, "entriesCount")}</th>
                <th className="px-4 py-3">{t(lang, "totalAmount")}</th>
                <th className="px-4 py-3">Last Purchase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/70">
              {!data?.suppliers.length ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted">
                    {t(lang, "noDataYet")}
                  </td>
                </tr>
              ) : (
                data.suppliers.map((s) => (
                  <tr key={s.supplierName}>
                    <td className="px-4 py-3 font-semibold text-ivory">
                      {s.supplierName}
                    </td>
                    <td className="px-4 py-3 text-muted">{s.entryCount}</td>
                    <td className="px-4 py-3 font-bold text-gold">
                      {formatINR(s.totalSpent)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {s.lastPurchaseDate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="glass-card overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">{t(lang, "itemName")}</th>
                <th className="px-4 py-3">Previous Avg</th>
                <th className="px-4 py-3">Latest Price</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/70">
              {!data?.priceTrends.length ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">
                    {t(lang, "noDataYet")}
                  </td>
                </tr>
              ) : (
                data.priceTrends.map((p) => (
                  <tr key={`${p.itemName}-${p.unit}`}>
                    <td className="px-4 py-3 font-semibold text-ivory">
                      {p.itemName}
                      <span className="ml-1.5 text-xs text-muted">/{p.unit}</span>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatINR(p.previousAvgPrice)}
                    </td>
                    <td className="px-4 py-3 font-bold text-ivory">
                      {formatINR(p.latestPrice)}
                      <span className="block text-[11px] font-normal text-muted">
                        {p.latestDate}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          p.isRising
                            ? "bg-[#fde8e6] text-crimson"
                            : p.percentChange < -2
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-spice text-muted"
                        }`}
                      >
                        {p.percentChange > 0 ? "+" : ""}
                        {p.percentChange}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatINR(p.minPrice)} – {formatINR(p.maxPrice)} (
                      {p.observations}x)
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {previewUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div
            className="relative max-w-2xl rounded-2xl bg-espresso p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute right-3 top-3 rounded-full bg-obsidian p-1.5 text-ivory"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewUrl}
              alt="Receipt"
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
