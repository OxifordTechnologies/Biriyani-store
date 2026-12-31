"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Boxes,
  ChefHat,
  ReceiptIndianRupee,
  BadgeIndianRupee,
  TrendingUp,
  BarChart3,
  Lightbulb,
  Users,
  Megaphone,
  PartyPopper,
  Bell,
  ShieldCheck,
  Settings,
  Menu,
  X,
  LogOut,
  ExternalLink,
  Languages,
  QrCode,
  Download,
  Copy,
  Check,
  MoreHorizontal,
  ArrowLeft,
} from "lucide-react";
import type { UserRole } from "@/db/schema";
import { t, type AdminI18nKey } from "@/lib/admin-i18n";
import {
  ADMIN_NAV_ITEMS,
  ROLE_LABELS,
  hasPermission,
  type AdminNavItem,
} from "@/lib/rbac";
import { AdminLangProvider, useAdminLang } from "./AdminLangProvider";
import { AdminInstallPrompt } from "./AdminInstallPrompt";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://chankilebiriyani.vercel.app";

const ICONS: Record<
  AdminNavItem["icon"],
  React.ComponentType<{ className?: string }>
> = {
  layout: LayoutDashboard,
  orders: ClipboardList,
  menu: UtensilsCrossed,
  inventory: Boxes,
  recipes: ChefHat,
  expenses: ReceiptIndianRupee,
  sales: BadgeIndianRupee,
  profit: TrendingUp,
  analytics: BarChart3,
  insights: Lightbulb,
  customers: Users,
  marketing: Megaphone,
  party: PartyPopper,
  notifications: Bell,
  users: ShieldCheck,
  settings: Settings,
};

const NAV_KEY_MAP: Record<string, AdminI18nKey> = {
  "/admin": "navOverview",
  "/admin/orders": "navOrders",
  "/admin/menu": "navMenu",
  "/admin/inventory": "navInventory",
  "/admin/recipes": "navRecipes",
  "/admin/expenses": "navExpenses",
  "/admin/daily-uploads": "navDailyUploads",
  "/admin/sales": "navSales",
  "/admin/profit-loss": "navProfitLoss",
  "/admin/analytics": "navAnalytics",
  "/admin/insights": "navInsights",
  "/admin/customers": "navCustomers",
  "/admin/marketing": "navMarketing",
  "/admin/party-orders": "navParty",
  "/admin/notifications": "navNotifications",
  "/admin/users": "navUsers",
  "/admin/settings": "navSettings",
};

const GROUP_KEY_MAP: Record<string, AdminI18nKey> = {
  Operations: "groupOperations",
  Finance: "groupFinance",
  Growth: "groupGrowth",
  System: "groupSystem",
};

interface AdminShellProps {
  user: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
  orderingPaused: boolean;
  children: React.ReactNode;
}

function AdminShellInner({ user, orderingPaused, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang } = useAdminLang();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const visibleItems = ADMIN_NAV_ITEMS.filter((item) =>
    hasPermission(user.role, item.permission),
  );
  const groups = ["Operations", "Finance", "Growth", "System"] as const;

  const copySiteUrl = async () => {
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  const mobileTabs = [
    {
      href: "/admin",
      label: lang === "ml" ? "ഹോം" : "Home",
      icon: LayoutDashboard,
      show: true,
    },
    {
      href: "/admin/sales",
      label: lang === "ml" ? "വിൽപ്പന" : "Sales",
      icon: BadgeIndianRupee,
      show: hasPermission(user.role, "sales:create"),
    },
    {
      href: "/admin/expenses",
      label: lang === "ml" ? "ചെലവ്" : "Expense",
      icon: ReceiptIndianRupee,
      show: hasPermission(user.role, "expenses:view"),
    },
    {
      href: "/admin/inventory",
      label: lang === "ml" ? "സ്റ്റോക്ക്" : "Stock",
      icon: Boxes,
      show: hasPermission(user.role, "inventory:manage"),
    },
  ].filter((tab) => tab.show);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-warm px-4 py-4">
        <Link href="/admin" className="flex items-center gap-2.5">
          <img
            src="/assets/images/logo.webp"
            alt="Chankile Biriyani"
            className="h-9 w-auto object-contain"
          />
          <div className="leading-tight">
            <p className="font-serif text-sm font-bold text-ivory">Chankile</p>
            <p
              className={`text-[10px] uppercase tracking-[0.14em] text-gold ${
                lang === "ml" ? "font-ml normal-case tracking-normal" : ""
              }`}
            >
              {t(lang, "adminSuite")}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-muted hover:text-ivory lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => {
          const items = visibleItems.filter((i) => i.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              <p
                className={`mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted/80 ${
                  lang === "ml"
                    ? "font-ml text-[11px] normal-case tracking-normal"
                    : ""
                }`}
              >
                {t(lang, GROUP_KEY_MAP[group])}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = ICONS[item.icon];
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);
                  const labelKey = NAV_KEY_MAP[item.href];
                  const label = labelKey ? t(lang, labelKey) : item.label;
                  const showFuturePhase = item.phase && item.phase >= 4;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-gold/10 text-gold ring-1 ring-gold/25"
                          : "text-muted hover:bg-surface-elevated hover:text-ivory"
                      } ${lang === "ml" ? "font-ml text-[13px]" : ""}`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {showFuturePhase ? (
                        <span className="rounded border border-border-warm bg-obsidian px-1.5 py-0.5 text-[9px] font-semibold uppercase text-muted">
                          P{item.phase}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Quick QR Code download action in sidebar drawer */}
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setQrOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-gold/30 bg-obsidian px-3 py-2.5 text-sm font-semibold text-gold transition hover:bg-surface-elevated"
        >
          <QrCode className="h-4 w-4 shrink-0" />
          <span>{lang === "ml" ? "QR കോഡ് ഡൗൺലോഡ്" : "QR Code Download"}</span>
        </button>
      </nav>

      <div className="border-t border-border-warm p-3">
        <div className="mb-2 rounded-xl bg-obsidian px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-ivory">{user.name}</p>
          <p className="truncate text-[11px] text-gold">
            {ROLE_LABELS[user.role]}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-warm px-3 py-2.5 text-xs font-semibold text-muted transition hover:border-crimson/50 hover:text-ivory disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? t(lang, "signingOut") : t(lang, "signOut")}
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-admin-lang={lang}
      lang={lang}
      className="flex min-h-dvh bg-obsidian text-ivory"
    >
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-border-warm bg-espresso lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw] border-r border-border-warm bg-espresso">
            {navContent}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border-warm bg-espresso/95 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
          <div className="flex items-center gap-2">
            <Link
              href="/admin"
              className="flex shrink-0 items-center gap-2 rounded-lg p-0.5 transition hover:opacity-85"
              aria-label="Chankile Biriyani Admin Home"
            >
              <img
                src="/assets/images/logo.webp"
                alt="Chankile Biriyani"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-border-warm p-2 text-muted hover:text-ivory lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            {pathname !== "/admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-warm bg-obsidian px-2.5 py-1.5 text-xs font-semibold text-ivory transition hover:border-gold/40"
                aria-label="Back to main page"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{lang === "ml" ? "തിരികെ" : "Back"}</span>
              </Link>
            )}
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold sm:px-2.5 ${
                  orderingPaused
                    ? "border border-crimson/40 bg-[#fde8e6] text-crimson"
                    : "border border-emerald-600/30 bg-emerald-50 text-emerald-800"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    orderingPaused ? "bg-crimson" : "bg-emerald-600"
                  }`}
                />
                <span className="hidden sm:inline">
                  {orderingPaused
                    ? t(lang, "orderingPaused")
                    : t(lang, "orderingLive")}
                </span>
                <span className="sm:hidden">
                  {orderingPaused ? "Off" : "Live"}
                </span>
              </span>
              <span className="hidden rounded-full border border-border-warm px-2.5 py-1 text-[11px] text-muted md:inline-block">
                IST • INR (₹)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* EN / മലയാളം Switcher */}
            <div
              className="inline-flex items-center gap-0.5 rounded-full border border-border-warm bg-obsidian p-0.5"
              role="group"
              aria-label="Admin language"
            >
              <Languages className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 text-muted sm:block" />
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-full px-2 py-1 text-[11px] font-bold transition sm:px-2.5 ${
                  lang === "en"
                    ? "bg-gold text-white"
                    : "text-muted hover:text-ivory"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("ml")}
                className={`font-ml rounded-full px-2 py-1 text-[11px] font-bold transition sm:px-2.5 ${
                  lang === "ml"
                    ? "bg-gold text-white"
                    : "text-muted hover:text-ivory"
                }`}
              >
                മലയാളം
              </button>
            </div>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="rounded-full border border-gold/30 bg-obsidian p-2 text-gold hover:bg-surface-elevated"
              aria-label="Website QR Code"
              title="QR Code"
            >
              <QrCode className="h-4 w-4" />
            </button>

            <Link
              href="/admin/notifications"
              className="hidden rounded-full border border-border-warm p-2 text-muted hover:border-gold/40 hover:text-gold sm:inline-flex"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-full border border-border-warm px-3 py-1.5 text-xs font-medium text-muted hover:border-gold/40 hover:text-gold sm:inline-flex"
            >
              {t(lang, "storefront")} <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border-warm bg-espresso/98 px-1 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(44,34,29,0.08)] backdrop-blur-md lg:hidden"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-bold transition ${
                active ? "bg-gold/10 text-gold" : "text-muted"
              } ${lang === "ml" ? "font-ml" : ""}`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-bold text-muted ${
            lang === "ml" ? "font-ml" : ""
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>{lang === "ml" ? "കൂടുതൽ" : "More"}</span>
        </button>
      </nav>

      {/* Admin-only QR Code Modal */}
      {qrOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
        >
          <div
            className={`glass-card relative w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl ${
              lang === "ml" ? "font-ml" : ""
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrOpen(false)}
              className="absolute right-4 top-4 rounded-full border border-border-warm p-1.5 text-muted hover:text-ivory"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">
              {lang === "ml" ? "അഡ്മിൻ മാത്രം" : "Admin Only"}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-ivory">
              {lang === "ml" ? "ഓർഡറിംഗ് QR കോഡ്" : "Ordering QR Code"}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {lang === "ml"
                ? "കസ്റ്റമേഴ്സിന് സ്കാൻ ചെയ്ത് ഓർഡർ ചെയ്യാം."
                : "Share or print this QR for customers to order."}
            </p>

            <img
              src="/assets/images/website-qr.png"
              alt="Chankile Biriyani QR code"
              className="mx-auto mt-5 h-52 w-52 rounded-2xl border border-border-warm bg-white p-3"
            />
            <p className="mt-3 truncate text-xs font-semibold text-gold">
              {SITE_URL.replace(/^https?:\/\//, "")}
            </p>

            <div className="mt-5 grid gap-2.5">
              <a
                href="/assets/images/website-qr.png"
                download="chankile-biriyani-qr.png"
                className="gold-gradient inline-flex h-12 items-center justify-center gap-2 rounded-full text-sm font-bold text-white"
              >
                <Download className="h-4 w-4" />
                {lang === "ml" ? "QR കോഡ് ഡൗൺലോഡ് ചെയ്യുക" : "Download QR Code"}
              </a>
              <button
                type="button"
                onClick={copySiteUrl}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border-warm bg-obsidian text-xs font-bold text-ivory hover:border-gold/40"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-700" />
                    {lang === "ml" ? "ലിങ്ക് കോപ്പി ചെയ്തു" : "Link Copied!"}
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-gold" />
                    {lang === "ml" ? "ലിങ്ക് കോപ്പി ചെയ്യുക" : "Copy Website Link"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <AdminInstallPrompt />
    </div>
  );
}

export function AdminShell(props: AdminShellProps) {
  return (
    <AdminLangProvider>
      <AdminShellInner {...props} />
    </AdminLangProvider>
  );
}
