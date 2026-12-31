"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  BadgeIndianRupee,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Ban,
} from "lucide-react";
import { ORDER_SOURCES, PAYMENT_METHODS, type OrderSource } from "@/db/schema";
import {
  FULFILLMENT_LABELS,
  paymentLabel,
  sourceLabel,
  t,
} from "@/lib/admin-i18n";
import { formatINR } from "@/lib/format";
import { getIstDateString, getIstTimeString, type DatePreset } from "@/lib/ist";
import { useAdminLang } from "./AdminLangProvider";

interface ProductOpt {
  id: number;
  nameEn: string;
  nameMl: string | null;
  price: number;
  isBiryaniItem: boolean;
}

interface SaleRow {
  id: number;
  businessDate: string;
  saleTime: string;
  productId: number | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalAmount: number;
  costEstimate: number | null;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  fulfillmentType: "pickup" | "delivery" | "dine_in";
  source: OrderSource;
  customerName: string | null;
  customerMobile: string | null;
  isVoided: boolean;
  notes: string | null;
}

interface SalesResponse {
  sales: SaleRow[];
  products: ProductOpt[];
  summary: {
    totalRevenue: number;
    totalDiscount: number;
    totalQuantity: number;
    biryanisSold: number;
    saleCount: number;
    averageSaleValue: number;
    highestSellingProduct: { name: string; qty: number; revenue: number } | null;
    mostProfitableProduct: { name: string; profit: number } | null;
    unsoldPortionsToday: number;
    byHour: { hour: string; revenue: number; qty: number }[];
  };
}

const makeKey = () =>
  `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function SalesClient() {
  const { lang } = useAdminLang();
  const [preset, setPreset] = useState<DatePreset>("today");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [includeVoided, setIncludeVoided] = useState(false);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Fast Direct Counter Entry state
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);
  const [selectedProduct, setSelectedProduct] = useState<string>("custom");
  const [productName, setProductName] = useState("Special Chicken Biriyani");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("120");
  const [discount, setDiscount] = useState("0");
  const [source, setSource] = useState<OrderSource>("walk_in");
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>("cash");
  const [fulfillmentType, setFulfillmentType] = useState<
    "pickup" | "delivery" | "dine_in"
  >("pickup");
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [notes, setNotes] = useState("");
  const [deductDailyStock, setDeductDailyStock] = useState(true);
  const [allowOverdraft, setAllowOverdraft] = useState(false);

  const liveTotal = Math.max(
    0,
    (Number(quantity) || 0) * (Number(unitPrice) || 0) - (Number(discount) || 0),
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        range: preset,
        includeVoided: includeVoided ? "1" : "0",
      });
      if (sourceFilter !== "all") qs.set("source", sourceFilter);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/admin/sales?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as SalesResponse & { error?: string };
      if (res.ok) {
        setData(json);
        if (selectedProduct === "custom" && json.products?.length && !productName) {
          const p = json.products[0];
          setSelectedProduct(String(p.id));
          setProductName(p.nameEn);
          setUnitPrice(String(p.price));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [preset, sourceFilter, includeVoided, search, selectedProduct, productName]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Select first DB product on initial load so stock auto-deduction works smoothly
  useEffect(() => {
    if (data?.products?.length && selectedProduct === "custom" && productName === "Special Chicken Biriyani") {
      const match = data.products.find((p) => p.nameEn === "Special Chicken Biriyani") ?? data.products[0];
      if (match) {
        setSelectedProduct(String(match.id));
        setProductName(match.nameEn);
        setUnitPrice(String(match.price));
      }
    }
  }, [data?.products, selectedProduct, productName]);

  const onPickProduct = (val: string) => {
    setSelectedProduct(val);
    if (val === "custom") {
      setProductName("");
      return;
    }
    const found = data?.products.find((p) => String(p.id) === val);
    if (found) {
      setProductName(found.nameEn);
      setUnitPrice(String(found.price));
    }
  };

  const submitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          businessDate: getIstDateString(),
          saleTime: getIstTimeString(),
          productId: selectedProduct !== "custom" ? Number(selectedProduct) : null,
          productName: productName.trim(),
          quantity: Number(quantity),
          unitPrice: Number(unitPrice),
          discount: Number(discount) || 0,
          paymentMethod,
          fulfillmentType,
          source,
          customerName: customerName.trim() || null,
          customerMobile: customerMobile.trim() || null,
          notes: notes.trim() || null,
          deductDailyStock,
          allowOverdraft,
        }),
      });
      const json = (await res.json()) as { error?: string; totalAmount?: number };
      if (!res.ok) {
        setMsg({ type: "err", text: json.error || "Could not record sale" });
        return;
      }
      setMsg({
        type: "ok",
        text: `${t(lang, "saleRecorded")} ${quantity} × ${productName} = ${formatINR(json.totalAmount ?? liveTotal)}`,
      });
      setIdempotencyKey(makeKey());
      setQuantity("1");
      setDiscount("0");
      setCustomerName("");
      setCustomerMobile("");
      setNotes("");
      await loadData();
    } catch {
      setMsg({ type: "err", text: "Network error while saving sale." });
    } finally {
      setSaving(false);
    }
  };

  const toggleVoid = async (row: SaleRow) => {
    setMsg(null);
    const res = await fetch(`/api/admin/sales/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVoided: !row.isVoided }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) setMsg({ type: "err", text: json.error || "Action failed" });
    else await loadData();
  };

  return (
    <div className={`space-y-6 ${lang === "ml" ? "font-ml" : ""}`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          {t(lang, "salesEyebrow")}
        </p>
        <h1 className="font-serif text-3xl font-bold text-ivory">
          {t(lang, "salesTitle")}
        </h1>
        <p className="mt-1 text-xs text-muted">{t(lang, "salesSubtitle")}</p>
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

      {/* Ultra-Fast Counter Direct Entry Card */}
      <form
        onSubmit={submitSale}
        className="glass-card space-y-4 rounded-2xl border-gold/30 bg-gradient-to-br from-[#fff5e6] via-espresso to-espresso p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-gold">
            <BadgeIndianRupee className="h-5 w-5" />
            {t(lang, "quickSaleTitle")}
          </h2>
          <span className="text-[11px] text-muted">{t(lang, "typeEnOrMl")}</span>
        </div>

        {/* Source Pills — default Direct Walk-in */}
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
            {t(lang, "orderSource")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ORDER_SOURCES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSource(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  source === s
                    ? "bg-gold text-white"
                    : "border border-border-warm bg-espresso text-ivory hover:border-gold/50"
                }`}
              >
                {sourceLabel(lang, s)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-muted">
            {t(lang, "selectDish")}
            <select
              value={selectedProduct}
              onChange={(e) => onPickProduct(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              {data?.products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {lang === "ml" && p.nameMl ? p.nameMl : p.nameEn} ({formatINR(p.price)})
                </option>
              ))}
              <option value="custom">{t(lang, "customItem")}</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-muted lg:col-span-2">
            {t(lang, "productName")}
            <input
              required
              placeholder={lang === "ml" ? "ഉദാ: സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി" : "Dish name (EN / മലയാളം)"}
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            {t(lang, "fulfillment")}
            <select
              value={fulfillmentType}
              onChange={(e) =>
                setFulfillmentType(e.target.value as "pickup" | "delivery" | "dine_in")
              }
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              {(["pickup", "delivery", "dine_in"] as const).map((f) => (
                <option key={f} value={f}>
                  {FULFILLMENT_LABELS[f][lang]}
                </option>
              ))}
            </select>
          </label>

          <div>
            <label className="text-xs font-semibold text-muted">
              {t(lang, "quantity")}
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm font-bold text-ivory"
              />
            </label>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 5, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuantity(String(n))}
                  className="min-h-[40px] rounded-xl border border-border-warm bg-espresso px-2 py-1 text-sm font-bold text-gold hover:border-gold sm:min-h-0 sm:rounded-md sm:py-0.5 sm:text-[11px]"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="text-xs font-semibold text-muted">
            {t(lang, "unitPrice")}
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            {t(lang, "discount")}
            <input
              type="number"
              step="0.01"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            {t(lang, "paymentMethod")}
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as (typeof PAYMENT_METHODS)[number])
              }
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {paymentLabel(lang, pm)}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-muted">
            {t(lang, "customerName")} ({t(lang, "optional")})
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            {t(lang, "customerMobile")} ({t(lang, "optional")})
            <input
              value={customerMobile}
              onChange={(e) => setCustomerMobile(e.target.value)}
              placeholder="98xxxxxxxx"
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
          <label className="text-xs font-semibold text-muted lg:col-span-2">
            {t(lang, "notes")} ({t(lang, "optional")})
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-warm pt-4">
          <div className="flex flex-wrap gap-4 text-xs text-ivory">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={deductDailyStock}
                onChange={(e) => setDeductDailyStock(e.target.checked)}
                className="accent-gold"
              />
              {t(lang, "deductStock")}
            </label>
            <label className="flex items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={allowOverdraft}
                onChange={(e) => setAllowOverdraft(e.target.checked)}
                className="accent-gold"
              />
              {t(lang, "allowOverdraft")}
            </label>
          </div>
          <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
            <div className="sm:text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted">Total</p>
              <p className="font-serif text-3xl font-bold text-gold">
                {formatINR(liveTotal)}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="gold-gradient min-h-[50px] flex-1 rounded-full px-7 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-50 sm:flex-none"
            >
              {saving ? t(lang, "saving") : t(lang, "recordSaleBtn")}
            </button>
          </div>
        </div>
      </form>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase text-muted">{t(lang, "totalRevenue")}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-gold">
            {formatINR(data?.summary.totalRevenue ?? 0)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase text-muted">{t(lang, "kpiBiryanisSold")}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-ivory">
            {data?.summary.biryanisSold ?? 0}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase text-muted">{t(lang, "avgSaleValue")}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-ivory">
            {formatINR(data?.summary.averageSaleValue ?? 0)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase text-muted">{t(lang, "unsoldToday")}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-700">
            {data?.summary.unsoldPortionsToday ?? 0}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase text-muted">{t(lang, "topProduct")}</p>
          <p className="mt-1 truncate font-serif text-lg font-bold text-gold">
            {data?.summary.highestSellingProduct?.name ?? "—"}
          </p>
        </div>
      </div>

      {/* Hourly Sales Chart */}
      <div className="glass-card rounded-2xl p-5">
        <h3 className="mb-3 font-serif text-lg font-bold text-ivory">
          {t(lang, "hourlySalesTitle")}
        </h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.summary.byHour ?? []}>
              <CartesianGrid stroke="#e9ded1" strokeDasharray="3 3" />
              <XAxis dataKey="hour" stroke="#75685e" fontSize={10} />
              <YAxis stroke="#75685e" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fffdf8",
                  border: "1px solid #e9ded1",
                  borderRadius: "10px",
                  color: "#2c221d",
                }}
                formatter={(val: number) => formatINR(val)}
              />
              <Bar dataKey="revenue" fill="#942821" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DatePreset)}
            className="rounded-full border border-border-warm bg-espresso px-3.5 py-1.5 text-xs font-semibold text-ivory"
          >
            <option value="today">{t(lang, "today")}</option>
            <option value="yesterday">{t(lang, "yesterday")}</option>
            <option value="this_week">{t(lang, "thisWeek")}</option>
            <option value="this_month">{t(lang, "thisMonth")}</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-full border border-border-warm bg-espresso px-3 py-1.5 text-xs text-ivory"
          >
            <option value="all">{t(lang, "all")}</option>
            {ORDER_SOURCES.map((s) => (
              <option key={s} value={s}>
                {sourceLabel(lang, s)}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={includeVoided}
              onChange={(e) => setIncludeVoided(e.target.checked)}
              className="accent-gold"
            />
            {t(lang, "includeVoided")}
          </label>
        </div>
        <input
          type="search"
          placeholder={t(lang, "search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-full border border-border-warm bg-espresso px-3.5 py-1.5 text-xs text-ivory"
        />
      </div>

      {/* Mobile Sales Card List */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
            {t(lang, "loading")}
          </div>
        ) : !data?.sales.length ? (
          <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
            {t(lang, "noDataYet")}
          </div>
        ) : (
          data.sales.map((s) => (
            <article
              key={s.id}
              className={`glass-card space-y-2 rounded-2xl p-4 ${s.isVoided ? "opacity-55 line-through" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold text-ivory">
                    {s.quantity} × {s.productName}
                  </p>
                  <p className="text-[11px] text-muted">
                    {s.businessDate} • {s.saleTime}
                  </p>
                </div>
                <p className="shrink-0 font-serif text-xl font-bold text-gold">
                  {formatINR(s.totalAmount)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-2 text-xs">
                <span className="text-muted">
                  {sourceLabel(lang, s.source)} • {paymentLabel(lang, s.paymentMethod)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleVoid(s)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-border-warm px-3 py-1 text-xs font-semibold text-muted"
                >
                  {s.isVoided ? (
                    <>
                      <RotateCcw className="h-3 w-3" /> {t(lang, "restoreSale")}
                    </>
                  ) : (
                    <>
                      <Ban className="h-3 w-3" /> {t(lang, "voidSale")}
                    </>
                  )}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Sales Table (Desktop) */}
      <div className="glass-card hidden overflow-x-auto rounded-2xl md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">{t(lang, "time")}</th>
              <th className="px-4 py-3">{t(lang, "productName")}</th>
              <th className="px-4 py-3">{t(lang, "quantity")}</th>
              <th className="px-4 py-3">{t(lang, "totalAmount")}</th>
              <th className="px-4 py-3">{t(lang, "orderSource")}</th>
              <th className="px-4 py-3">{t(lang, "paymentMethod")}</th>
              <th className="px-4 py-3 text-right">{t(lang, "actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-warm/70">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  {t(lang, "loading")}
                </td>
              </tr>
            ) : !data?.sales.length ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  {t(lang, "noDataYet")}
                </td>
              </tr>
            ) : (
              data.sales.map((s) => (
                <tr key={s.id} className={s.isVoided ? "opacity-55 line-through" : ""}>
                  <td className="px-4 py-3 text-xs text-muted">
                    {s.businessDate}
                    <br />
                    {s.saleTime}
                  </td>
                  <td className="px-4 py-3 font-medium text-ivory">
                    {s.productName}
                    {s.customerName ? (
                      <p className="text-[11px] text-muted">
                        {s.customerName} {s.customerMobile ? `• ${s.customerMobile}` : ""}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{s.quantity}</td>
                  <td className="px-4 py-3 font-bold text-gold">
                    {formatINR(s.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-xs">{sourceLabel(lang, s.source)}</td>
                  <td className="px-4 py-3 text-xs">{paymentLabel(lang, s.paymentMethod)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleVoid(s)}
                      className="inline-flex items-center gap-1 rounded-full border border-border-warm px-2.5 py-1 text-xs font-semibold text-muted hover:border-crimson hover:text-crimson"
                    >
                      {s.isVoided ? (
                        <>
                          <RotateCcw className="h-3 w-3" /> {t(lang, "restoreSale")}
                        </>
                      ) : (
                        <>
                          <Ban className="h-3 w-3" /> {t(lang, "voidSale")}
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
