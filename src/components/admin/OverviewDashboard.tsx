"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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

  const heroCards = k
    ? [
        {
          href: "/admin/sales",
          label: t(lang, "kpiTotalSales"),
          value: formatINR(k.totalSales),
          sub: data?.range.label,
          icon: IndianRupee,
          cardClass:
            "bg-gradient-to-br from-[#942821] to-[#5e1714] border-[#7a1e1a] text-white shadow-lg shadow-[#942821]/25",
          labelClass: "text-[#fbd97b]",
          valueClass: "text-white",
          subClass: "text-white/80",
          iconWrapClass: "bg-white/15 text-[#fbd97b]",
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
            "bg-gradient-to-br from-[#fff5e6] to-[#ffe4bf] border-[#e68124]/50 shadow-md shadow-[#e68124]/15",
          labelClass: "text-[#9a4308]",
          valueClass: "text-[#6b2a04]",
          subClass: "text-[#8c4f24]",
          iconWrapClass: "bg-[#e68124]/20 text-[#b55110]",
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
              ? "bg-gradient-to-br from-[#ecfdf5] to-[#ccf5e1] border-emerald-500/45 shadow-md shadow-emerald-600/15"
              : "bg-gradient-to-br from-[#fef2f2] to-[#fddcdc] border-rose-400/55 shadow-md shadow-rose-600/15",
          labelClass: k.estimatedProfit >= 0 ? "text-emerald-800" : "text-rose-800",
          valueClass: k.estimatedProfit >= 0 ? "text-emerald-950" : "text-rose-900",
          subClass: k.estimatedProfit >= 0 ? "text-emerald-800/80" : "text-rose-800/80",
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
            "bg-gradient-to-br from-[#fffbeb] to-[#fcedc1] border-[#e6b647]/65 shadow-md shadow-[#e6b647]/20",
          labelClass: "text-[#8a4d09]",
          valueClass: "text-[#5c2a07]",
          subClass: "text-[#85541a]",
          iconWrapClass: "bg-[#f5c54e]/40 text-[#8a4d09]",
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
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            {t(lang, "overviewEyebrow")}
          </p>
          <h1 className="font-serif text-3xl font-bold text-ivory">
            {t(lang, "overviewTitle")}
          </h1>
          <p className="mt-1 text-xs text-muted">{t(lang, "overviewSubtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-full border border-border-warm bg-espresso p-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  preset === p.id
                    ? "bg-gold text-white"
                    : "text-muted hover:text-ivory"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadData}
            className="rounded-full border border-border-warm bg-espresso p-2 text-muted hover:border-gold/40 hover:text-gold"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Prominent Manual-Entry-First Quick Action Bar */}
      <section className="glass-card rounded-2xl border-gold/25 bg-gradient-to-r from-[#fff0dd] via-espresso to-espresso p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg font-bold text-gold">
              {t(lang, "quickEntryTitle")}
            </h2>
            <p className="text-xs text-muted">{t(lang, "quickEntrySubtitle")}</p>
          </div>
          <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-2.5">
            <Link
              href="/admin/sales"
              className="gold-gradient inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 sm:min-h-0 sm:text-xs"
            >
              <PlusCircle className="h-4 w-4" />
              {t(lang, "quickAddSale")}
            </Link>
            <Link
              href="/admin/expenses"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-gold/35 bg-espresso px-4 py-2.5 text-sm font-bold text-gold transition hover:bg-surface-elevated sm:min-h-0 sm:text-xs"
            >
              <ReceiptIndianRupee className="h-4 w-4" />
              {t(lang, "quickAddExpense")}
            </Link>
            <Link
              href="/admin/inventory"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-border-warm bg-espresso px-4 py-2.5 text-sm font-bold text-ivory transition hover:border-gold/40 hover:text-gold sm:min-h-0 sm:text-xs"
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
                      <p className={`truncate text-[10px] font-extrabold uppercase tracking-[0.12em] sm:text-xs ${card.labelClass}`}>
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
                  <p className={`mt-3 truncate font-serif text-2xl font-extrabold tracking-tight sm:mt-4 sm:text-4xl ${card.valueClass}`}>
                    {card.value}
                  </p>
                  <p className={`mt-1 truncate text-[10px] font-medium sm:text-xs ${card.subClass}`}>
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
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
                      {card.label}
                    </p>
                    <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
                  </div>
                  <p className="mt-2 truncate font-serif text-xl font-bold text-ivory sm:mt-3 sm:text-2xl">
                    {card.value}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-muted sm:mt-1 sm:text-[11px]">{card.sub}</p>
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
        </>
      )}
    </div>
  );
}
