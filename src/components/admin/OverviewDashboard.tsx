"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  IndianRupee,
  TrendingDown,
  TrendingUp,
  Flame,
  ClipboardList,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  AlertTriangle,
  Award,
  PackageCheck,
  RefreshCw,
  PlusCircle,
  ReceiptIndianRupee,
  Boxes,
} from "lucide-react";
import { t } from "@/lib/admin-i18n";
import { formatINR } from "@/lib/format";
import type { DatePreset } from "@/lib/ist";
import { useAdminLang } from "./AdminLangProvider";

interface OverviewResponse {
  range: { preset: DatePreset; from: string; to: string; label: string };
  todayIst: string;
  kpis: {
    totalSales: number;
    totalExpenses: number;
    estimatedProfit: number;
    profitBasis: "cogs_estimate" | "cashflow_estimate";
    biryanisSold: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    lowStockCount: number;
    bestSellingItem: { name: string; qty: number; revenue: number } | null;
    availableBiryaniQty: number;
    todayStock: { prepared: number; reserved: number; sold: number; wasted: number };
    unreadNotifications: number;
  };
  weeklySeries: { date: string; label: string; sales: number; expenses: number }[];
  monthlySeries: { date: string; label: string; sales: number; expenses: number }[];
}

export function OverviewDashboard({ deniedNotice }: { deniedNotice?: boolean }) {
  const { lang } = useAdminLang();
  const [preset, setPreset] = useState<DatePreset>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [chartView, setChartView] = useState<"weekly" | "monthly">("weekly");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const presets: { id: DatePreset; label: string }[] = [
    { id: "today", label: t(lang, "today") },
    { id: "yesterday", label: t(lang, "yesterday") },
    { id: "this_week", label: t(lang, "thisWeek") },
    { id: "this_month", label: t(lang, "thisMonth") },
    { id: "custom", label: t(lang, "custom") },
  ];

  const loadData = useCallback(async () => {
    if (preset === "custom" && (!customFrom || !customTo)) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ range: preset });
      if (preset === "custom") {
        qs.set("from", customFrom);
        qs.set("to", customTo);
      }
      const res = await fetch(`/api/admin/overview?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as OverviewResponse & {
        error?: string;
        hint?: string;
      };
      if (!res.ok) {
        setError(
          json.error
            ? `${json.error}${json.hint ? ` — ${json.hint}` : ""}`
            : "Failed to load overview",
        );
        return;
      }
      setData(json);
    } catch {
      setError("Network error while loading dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const series =
    chartView === "weekly" ? data?.weeklySeries ?? [] : data?.monthlySeries ?? [];
  const k = data?.kpis;

  const rangeLabel = (() => {
    if (lang !== "ml") return data?.range.label;
    switch (data?.range.preset) {
      case "today":
        return "ഇന്ന് (IST)";
      case "yesterday":
        return "ഇന്നലെ (IST)";
      case "this_week":
        return "ഈ ആഴ്ച (IST)";
      case "this_month":
        return "ഈ മാസം (IST)";
      default:
        return data?.range.label;
    }
  })();

  const heroCards = k
    ? [
        {
          href: "/admin/sales",
          label: t(lang, "kpiTotalSales"),
          value: formatINR(k.totalSales),
          sub: rangeLabel,
          icon: IndianRupee,
          cardClass:
            "bg-gradient-to-br from-[#8b221c] to-[#521210] border-[#741c17] text-white shadow-lg shadow-[#8b221c]/20",
          labelClass: "text-[#fde68a]",
          valueClass: "text-white",
          subClass: "text-white/85",
          iconWrapClass: "bg-white/15 text-[#fde68a]",
          badge: null as string | null,
          badgeClass: "",
        },
        {
          href: "/admin/expenses",
          label: t(lang, "kpiTotalExpenses"),
          value: formatINR(k.totalExpenses),
          sub: lang === "ml" ? "വാങ്ങിയതും ചെലവുകളും" : "Recorded purchases & ops",
          icon: TrendingDown,
          cardClass:
            "bg-gradient-to-br from-[#fff8ef] to-[#ffedd5] border-[#e8a35d]/55 shadow-md shadow-[#e68124]/10",
          labelClass: "text-[#9a3d0a]",
          valueClass: "text-[#5c2305]",
          subClass: "text-[#7c431f]",
          iconWrapClass: "bg-[#e68124]/20 text-[#9a3d0a]",
          badge: null as string | null,
          badgeClass: "",
        },
        {
          href: "/admin/profit-loss",
          label: t(lang, "kpiEstimatedProfit"),
          value: formatINR(k.estimatedProfit),
          sub:
            k.profitBasis === "cogs_estimate"
              ? lang === "ml"
                ? "റെസിപ്പി ചെലവ് അടിസ്ഥാനത്തിൽ"
                : "Based on recipe cost"
              : lang === "ml"
                ? "ഏകദേശം (വിൽപ്പന − ചെലവ്)"
                : "Estimated (Sales − Expenses)",
          icon: k.estimatedProfit >= 0 ? TrendingUp : TrendingDown,
          cardClass:
            k.estimatedProfit >= 0
              ? "bg-gradient-to-br from-[#f0fdf7] to-[#d6f7e7] border-emerald-500/40 shadow-md shadow-emerald-600/10"
              : "bg-gradient-to-br from-[#fef2f2] to-[#fddcdc] border-rose-400/55 shadow-md shadow-rose-600/15",
          labelClass: k.estimatedProfit >= 0 ? "text-emerald-900" : "text-rose-800",
          valueClass: k.estimatedProfit >= 0 ? "text-emerald-950" : "text-rose-900",
          subClass: k.estimatedProfit >= 0 ? "text-emerald-800/90" : "text-rose-800/80",
          iconWrapClass:
            k.estimatedProfit >= 0
              ? "bg-emerald-600/15 text-emerald-700"
              : "bg-rose-600/15 text-rose-700",
          badge:
            k.estimatedProfit >= 0
              ? lang === "ml"
                ? "ലാഭം"
                : "Profit"
              : lang === "ml"
                ? "നഷ്ടം"
                : "Loss",
          badgeClass:
            k.estimatedProfit >= 0
              ? "bg-emerald-700 text-white"
              : "bg-rose-700 text-white",
        },
        {
          href: "/admin/inventory",
          label: t(lang, "kpiBiryanisSold"),
          value: String(k.biryanisSold),
          sub: lang === "ml" ? "നേരിട്ടും ഓൺലൈനും" : "Online + offline portions",
          icon: Flame,
          cardClass:
            "bg-gradient-to-br from-[#fffdf2] to-[#fef2c7] border-[#e0b243]/55 shadow-md shadow-[#e0b243]/15",
          labelClass: "text-[#85470a]",
          valueClass: "text-[#4d2606]",
          subClass: "text-[#784b18]",
          iconWrapClass: "bg-[#f5c54e]/40 text-[#85470a]",
          badge: lang === "ml" ? "പ്ലേറ്റുകൾ" : "Plates",
          badgeClass: "bg-[#9a5508] text-white",
        },
      ]
    : [];

  const secondaryCards = k
    ? [
        {
          label: t(lang, "kpiTotalOrders"),
          value: String(k.totalOrders),
          sub: `${k.completedOrders} ${lang === "ml" ? "പൂർത്തിയായി" : "completed"}`,
          icon: ClipboardList,
          accent: "text-ivory",
        },
        {
          label: t(lang, "kpiPendingOrders"),
          value: String(k.pendingOrders),
          sub: lang === "ml" ? "നടക്കുന്നവ" : "Active queue",
          icon: Clock,
          accent: "text-gold",
        },
        {
          label: t(lang, "kpiCompletedOrders"),
          value: String(k.completedOrders),
          sub: lang === "ml" ? "നൽകിയവ" : "Delivered",
          icon: CheckCircle2,
          accent: "text-emerald-700",
        },
        {
          label: t(lang, "kpiCancelledOrders"),
          value: String(k.cancelledOrders),
          sub: lang === "ml" ? "റദ്ദാക്കിയവ" : "Restored to stock",
          icon: XCircle,
          accent: "text-crimson",
        },
        {
          label: t(lang, "kpiTotalCustomers"),
          value: String(k.totalCustomers),
          sub: lang === "ml" ? "ആകെ ലിസ്റ്റ്" : "All-time directory",
          icon: Users,
          accent: "text-ivory",
        },
        {
          label: t(lang, "kpiLowStock"),
          value: String(k.lowStockCount),
          sub: lang === "ml" ? "കുറഞ്ഞ സാധനങ്ങൾ" : "Ingredients below threshold",
          icon: AlertTriangle,
          accent: k.lowStockCount > 0 ? "text-saffron" : "text-emerald-700",
        },
        {
          label: t(lang, "kpiBestSeller"),
          value: k.bestSellingItem ? k.bestSellingItem.name : t(lang, "noDataYet"),
          sub: k.bestSellingItem
            ? `${k.bestSellingItem.qty} sold • ${formatINR(k.bestSellingItem.revenue)}`
            : lang === "ml"
              ? "വിൽപ്പന ചേർക്കുമ്പോൾ കാണാം"
              : "Record sales to see leader",
          icon: Award,
          accent: "text-gold",
        },
        {
          label: t(lang, "kpiAvailableBiryani"),
          value: String(k.availableBiryaniQty),
          sub: `Prep ${k.todayStock.prepared} • Res ${k.todayStock.reserved} • Sold ${k.todayStock.sold}`,
          icon: PackageCheck,
          accent: "text-emerald-700",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {deniedNotice ? (
        <div className="rounded-xl border border-saffron/40 bg-saffron/10 px-4 py-3 text-sm text-ivory">
          Your role does not have permission to access that section.
        </div>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p
            className={
              lang === "ml"
                ? "text-xs font-semibold text-[#8f241e]"
                : "text-xs font-semibold uppercase tracking-[0.2em] text-gold"
            }
          >
            {t(lang, "overviewEyebrow")}
          </p>
          <h1
            className={
              lang === "ml"
                ? "mt-1 text-2xl font-bold leading-snug text-[#1f1512] sm:text-[1.75rem]"
                : "font-serif text-3xl font-bold text-ivory"
            }
          >
            {t(lang, "overviewTitle")}
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-[#5c4b40]">
            {t(lang, "overviewSubtitle")}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="flex w-full max-w-full flex-nowrap items-center justify-between gap-0.5 overflow-x-auto whitespace-nowrap rounded-full border border-border-warm bg-espresso p-1 sm:w-auto sm:gap-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`flex-1 rounded-full px-2 py-1 text-center text-[11px] font-semibold transition sm:flex-none sm:px-3 sm:py-1.5 sm:text-xs ${
                  preset === p.id
                    ? "bg-gold text-white"
                    : "text-muted hover:text-ivory"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Prominent Manual-Entry-First Quick Action Bar */}
      <section className="glass-card rounded-2xl border-gold/25 bg-gradient-to-r from-[#fff0dd] via-espresso to-espresso p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div>
            <h2
              className={`text-base font-bold text-[#8f241e] sm:text-[1.05rem] ${
                lang === "ml" ? "" : "font-serif sm:text-lg"
              }`}
            >
              {t(lang, "quickEntryTitle")}
            </h2>
            <p className="hidden text-[12.5px] text-[#5c4b40] sm:block">
              {t(lang, "quickEntrySubtitle")}
            </p>
          </div>
          <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-2.5">
            <Link
              href="/admin/sales"
              className="gold-gradient inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-110 sm:min-h-0 sm:text-xs"
            >
              <PlusCircle className="h-4 w-4" />
              {t(lang, "quickAddSale")}
            </Link>
            <Link
              href="/admin/expenses"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-gold/35 bg-espresso px-4 py-2 text-sm font-bold text-gold transition hover:bg-surface-elevated sm:min-h-0 sm:text-xs"
            >
              <ReceiptIndianRupee className="h-4 w-4" />
              {t(lang, "quickAddExpense")}
            </Link>
            <Link
              href="/admin/inventory"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-border-warm bg-espresso px-4 py-2 text-sm font-bold text-ivory transition hover:border-gold/40 hover:text-gold sm:min-h-0 sm:text-xs"
            >
              <Boxes className="h-4 w-4" />
              {t(lang, "quickAddStock")}
            </Link>
          </div>
        </div>
      </section>

      {preset === "custom" ? (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border-warm bg-espresso p-4">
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
          <button
            type="button"
            onClick={loadData}
            className="gold-gradient rounded-full px-4 py-2 text-xs font-bold text-white"
          >
            {t(lang, "applyRange")}
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-crimson/40 bg-[#fde8e6] p-5 text-sm text-crimson">
          <p className="font-semibold">Unable to load dashboard data</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-border-warm bg-espresso/60 sm:h-28"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Highlighted Top 4 Primary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {heroCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.label}
                  href={card.href}
                  className={`group relative overflow-hidden rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:brightness-[1.02] sm:p-5 ${card.cardClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className={`text-[12.5px] font-semibold leading-snug sm:text-[13px] ${card.labelClass}`}>
                        {card.label}
                      </p>
                      {card.badge ? (
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${card.badgeClass}`}>
                          {card.badge}
                        </span>
                      ) : null}
                    </div>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-105 sm:h-10 sm:w-10 ${card.iconWrapClass}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <p className={`mt-3 truncate font-sans text-2xl font-bold tracking-tight tabular-nums sm:mt-4 sm:text-[2.1rem] ${card.valueClass}`}>
                    {card.value}
                  </p>
                  <p className={`mt-1.5 text-[11.5px] font-medium leading-snug sm:text-xs ${card.subClass}`}>
                    {card.sub}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Secondary Operational KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {secondaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="glass-card rounded-2xl p-3.5 transition hover:border-gold/30 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[12.5px] font-semibold leading-snug text-[#473830]">
                      {card.label}
                    </p>
                    <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
                  </div>
                  <p className="mt-2 font-sans text-lg font-bold leading-snug text-[#1f1512] tabular-nums sm:mt-3 sm:text-xl">
                    {card.value}
                  </p>
                  <p className="mt-1 text-[11.5px] leading-snug text-[#6a594e]">{card.sub}</p>
                </div>
              );
            })}
          </div>

          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-ivory">
                  {chartView === "weekly"
                    ? t(lang, "weeklyPerf")
                    : t(lang, "monthlyPerf")}
                </h2>
                <p className="text-xs text-muted">{t(lang, "perfSub")}</p>
              </div>
              <div className="flex gap-1 rounded-full border border-border-warm bg-obsidian p-1">
                <button
                  type="button"
                  onClick={() => setChartView("weekly")}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    chartView === "weekly"
                      ? "bg-gold text-white"
                      : "text-muted hover:text-ivory"
                  }`}
                >
                  {t(lang, "days7")}
                </button>
                <button
                  type="button"
                  onClick={() => setChartView("monthly")}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    chartView === "monthly"
                      ? "bg-gold text-white"
                      : "text-muted hover:text-ivory"
                  }`}
                >
                  {t(lang, "days30")}
                </button>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#942821" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#942821" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e68124" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#e68124" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#e9ded1" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#75685e" fontSize={11} />
                  <YAxis stroke="#75685e" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fffdf8",
                      border: "1px solid #e9ded1",
                      borderRadius: "12px",
                      color: "#2c221d",
                    }}
                    formatter={(val: number) => formatINR(val)}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    name={t(lang, "kpiTotalSales")}
                    stroke="#942821"
                    fillOpacity={1}
                    fill="url(#salesFill)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name={t(lang, "kpiTotalExpenses")}
                    stroke="#e68124"
                    fillOpacity={1}
                    fill="url(#expFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Daily Net Profit Bar Chart & Business Improvement Methods */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="glass-card rounded-2xl p-4 sm:p-6">
              <div className="mb-4">
                <h2 className="font-serif text-lg font-bold text-ivory">
                  {lang === "ml" ? "ദിവസേനയുള്ള ലാഭ-നഷ്ടം" : "Daily Net Profit / Loss"}
                </h2>
                <p className="text-xs text-muted">
                  {lang === "ml"
                    ? "ഓരോ ദിവസത്തെയും വിൽപ്പനയിൽ നിന്ന് ചെലവ് കുറച്ചുള്ള ലാഭം."
                    : "Sales minus expenses for each day (green = profit, red = loss)."}
                </p>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={series.map((d) => ({
                      ...d,
                      net: (d.sales || 0) - (d.expenses || 0),
                    }))}
                  >
                    <CartesianGrid stroke="#e9ded1" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="#75685e" fontSize={11} />
                    <YAxis stroke="#75685e" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fffdf8",
                        border: "1px solid #e9ded1",
                        borderRadius: "12px",
                        color: "#2c221d",
                      }}
                      formatter={(val: number) => formatINR(val)}
                    />
                    <Bar
                      dataKey="net"
                      name={lang === "ml" ? "ലാഭം / നഷ്ടം" : "Net Profit"}
                      radius={[6, 6, 0, 0]}
                    >
                      {series.map((d, idx) => {
                        const net = (d.sales || 0) - (d.expenses || 0);
                        return (
                          <Cell
                            key={`cell-${idx}`}
                            fill={net >= 0 ? "#15803d" : "#b91c1c"}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="glass-card flex flex-col justify-between rounded-2xl p-4 sm:p-6">
              <div>
                <h2 className="font-serif text-lg font-bold text-ivory">
                  {lang === "ml"
                    ? "ബിസിനസ് മെച്ചപ്പെടുത്താനുള്ള വഴികൾ"
                    : "Business Health & Improvement"}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {lang === "ml"
                    ? "നിലവിലെ കണക്കുകൾ അടിസ്ഥാനമാക്കിയുള്ള പ്രധാന വിവരങ്ങൾ."
                    : "Key ratios and action items based on your current numbers."}
                </p>

                {(() => {
                  const sales = data?.kpis.totalSales ?? 0;
                  const expenses = data?.kpis.totalExpenses ?? 0;
                  const totalOrders = data?.kpis.totalOrders ?? 0;
                  const profit = sales - expenses;
                  const expenseRatio =
                    sales > 0 ? Math.min(100, Math.round((expenses / sales) * 100)) : 0;
                  const profitMargin =
                    sales > 0 ? Math.round((profit / sales) * 100) : 0;
                  const avgOrder =
                    totalOrders > 0 ? Math.round(sales / totalOrders) : 0;

                  return (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-xl border border-border-warm bg-espresso p-3">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-muted">
                            {lang === "ml" ? "ചെലവ് / വരുമാന അനുപാതം" : "Expense-to-Sales Ratio"}
                          </span>
                          <span className="text-ivory">{expenseRatio}%</span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e9ded1]">
                          <div
                            className={`h-full rounded-full ${
                              expenseRatio > 70 ? "bg-crimson" : "bg-emerald-600"
                            }`}
                            style={{ width: `${expenseRatio}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted">
                          {sales === 0
                            ? lang === "ml"
                              ? "വിൽപ്പനയും ചെലവും ചേർക്കുമ്പോൾ ലാഭ ശതമാനം കാണാം."
                              : "Add sales and expenses to track your profit margin."
                            : expenseRatio > 70
                              ? lang === "ml"
                                ? `ചെലവ് ${expenseRatio}% ആണ് — വലിയ ചെലവുകൾ കുറയ്ക്കാൻ നോക്കുക.`
                                : `Expenses are ${expenseRatio}% of sales — review top cost items.`
                              : lang === "ml"
                                ? `മികച്ച ലാഭം (${profitMargin}% മാർജിൻ). ഇതേ നിലവാരം തുടരുക.`
                                : `Healthy ${profitMargin}% profit margin. Keep it up!`}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-border-warm bg-espresso p-3">
                          <p className="text-[11px] text-muted">
                            {lang === "ml" ? "ശരാശരി ഓർഡർ" : "Avg. Order Value"}
                          </p>
                          <p className="mt-1 font-sans text-lg font-bold tabular-nums text-ivory">
                            {formatINR(avgOrder)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border-warm bg-espresso p-3">
                          <p className="text-[11px] text-muted">
                            {lang === "ml" ? "കുറവുള്ള സ്റ്റോക്ക്" : "Low Stock Items"}
                          </p>
                          <p className="mt-1 font-sans text-lg font-bold tabular-nums text-ivory">
                            {data?.kpis.lowStockCount ?? 0}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-border-warm pt-3">
                <Link
                  href="/admin/profit-loss"
                  className="rounded-lg border border-border-warm bg-espresso px-3 py-1.5 text-xs font-semibold text-ivory transition hover:border-gold/40"
                >
                  {lang === "ml" ? "ലാഭ-നഷ്ട കണക്ക്" : "Profit & Loss"}
                </Link>
                <Link
                  href="/admin/analytics"
                  className="rounded-lg border border-border-warm bg-espresso px-3 py-1.5 text-xs font-semibold text-ivory transition hover:border-gold/40"
                >
                  {lang === "ml" ? "വിൽപ്പന വിശകലനം" : "Sales Analytics"}
                </Link>
                <Link
                  href="/admin/insights"
                  className="rounded-lg border border-border-warm bg-espresso px-3 py-1.5 text-xs font-semibold text-ivory transition hover:border-gold/40"
                >
                  {lang === "ml" ? "ബിസിനസ് നിർദ്ദേശങ്ങൾ" : "Business Insights"}
                </Link>
              </div>
            </section>
          </div>

          {/* Smart Weekly Prep Pattern & Profit Booster */}
          {(() => {
            const monthly = data?.monthlySeries ?? [];
            const dayNamesEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
            const dayNamesMl = ["ഞായർ", "തിങ്കൾ", "ചൊവ്വ", "ബുധൻ", "വ്യാഴം", "വെള്ളി", "ശനി"];
            const buckets = Array.from({ length: 7 }, () => ({ totalSales: 0, count: 0 }));
            for (const pt of monthly) {
              const dt = new Date(`${pt.date}T12:00:00+05:30`);
              const dow = Number.isNaN(dt.getTime()) ? 0 : dt.getDay();
              buckets[dow].totalSales += pt.sales || 0;
              buckets[dow].count += 1;
            }
            const avgPrice = 120;
            const todayDow = new Date().getDay();
            const order = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sun
            const weekdayStats = order.map((dow) => {
              const b = buckets[dow];
              const avgRev = b.count > 0 ? b.totalSales / b.count : 0;
              const avgPlates = Math.round(avgRev / avgPrice);
              const recommended = Math.max(10, Math.ceil(avgPlates * 1.1));
              return {
                dow,
                label: lang === "ml" ? dayNamesMl[dow] : dayNamesEn[dow],
                avgPlates,
                recommended,
                isToday: dow === todayDow,
              };
            });

            const sales = data?.kpis.totalSales ?? 0;
            const expenses = data?.kpis.totalExpenses ?? 0;
            const profit = data?.kpis.estimatedProfit ?? 0;
            const sold = data?.kpis.biryanisSold ?? 0;
            const avail = data?.kpis.availableBiryaniQty ?? 0;
            const profitPerPlate = sold > 0 ? Math.round(profit / sold) : 45;
            const extra5Profit = Math.max(20, profitPerPlate) * 5;

            return (
              <section className="glass-card rounded-2xl p-4 sm:p-6">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-serif text-lg font-bold text-ivory">
                      {lang === "ml"
                        ? "ആഴ്ചയിലെ ബിരിയാണി കണക്കും ലാഭം കൂട്ടാനുള്ള വഴികളും"
                        : "Smart Weekly Prep Pattern & Profit Booster"}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {lang === "ml"
                        ? "കഴിഞ്ഞ 30 ദിവസത്തെ വിൽപ്പന അടിസ്ഥാനമാക്കി ഓരോ ദിവസവും ഉണ്ടാക്കേണ്ട ഏകദേശ പ്ലേറ്റുകൾ."
                        : "Recommended daily plates to cook based on your last 30 days of sales."}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  {weekdayStats.map((d) => (
                    <div
                      key={d.dow}
                      className={`rounded-xl border p-3 text-center transition ${
                        d.isToday
                          ? "border-gold bg-gold/10"
                          : "border-border-warm bg-obsidian/50"
                      }`}
                    >
                      <p className="text-xs font-bold text-muted">
                        {d.label}
                        {d.isToday ? (lang === "ml" ? " (ഇന്ന്)" : " (Today)") : ""}
                      </p>
                      <p className="mt-1 font-sans text-xl font-bold tabular-nums text-ivory">
                        {d.recommended}
                      </p>
                      <p className="text-[11px] text-muted">
                        {lang === "ml"
                          ? `ശരാശരി: ${d.avgPlates}`
                          : `Avg: ${d.avgPlates} plates`}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-border-warm bg-obsidian/45 p-3">
                    <p className="text-xs font-bold text-gold">
                      {lang === "ml" ? "1. ചെലവ് നിയന്ത്രണം" : "1. Control Expense Ratio"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {sales > 0 && expenses > sales * 0.55
                        ? lang === "ml"
                          ? "ചെലവ് വിൽപ്പനയുടെ 55%-ൽ കൂടുതലാണ്. ചിക്കൻ/അരി ബൾക്കായി വാങ്ങി ചെലവ് കുറയ്ക്കാം."
                          : "Expenses exceed 55% of sales. Bulk-buying chicken & rice can boost margins immediately."
                        : lang === "ml"
                          ? "ചെലവ് നല്ല നിയന്ത്രണത്തിലാണ്. ഇതേ രീതി തുടരുക!"
                          : "Your expense ratio is healthy. Keep tracking daily purchases to protect margins."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-warm bg-obsidian/45 p-3">
                    <p className="text-xs font-bold text-emerald-400">
                      {lang === "ml" ? "2. ബാക്കി വരുന്നവ ഒഴിവാക്കുക" : "2. Reduce Leftover Plates"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {avail > 0
                        ? lang === "ml"
                          ? `ഇന്ന് ${avail} പ്ലേറ്റ് ബാക്കിയുണ്ട്. വൈകുന്നേരം 4 മണിക്ക് ശേഷം ഓഫർ നൽകി ഇവ വിറ്റാൽ നഷ്ടം ഒഴിവാക്കാം.`
                          : `${avail} plates remaining today. Offering a late-afternoon combo or WhatsApp broadcast converts leftovers into profit.`
                        : lang === "ml"
                          ? "സ്റ്റോക്ക് കൃത്യമായി വിറ്റുതീരുന്നുണ്ട്!"
                          : "Zero leftover waste — your daily batch sizing is well-balanced."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-warm bg-obsidian/45 p-3">
                    <p className="text-xs font-bold text-amber-300">
                      {lang === "ml" ? "3. ലാഭം കൂട്ടാൻ (+5 പ്ലേറ്റ്)" : "3. Grow Profit (+5 Plates/Day)"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {lang === "ml"
                        ? `ദിവസവും 5 പ്ലേറ്റ് അധികം വിറ്റാൽ ഏകദേശം ${formatINR(extra5Profit)}/ദിവസം അധിക ലാഭം നേടാം.`
                        : `Selling just 5 extra plates/day adds ~${formatINR(extra5Profit)}/day in profit. Promote Party Orders for 20+ plates!`}
                    </p>
                  </div>
                </div>
              </section>
            );
          })()}
        </>
      )}
    </div>
  );
}
