"use client";

import { useEffect, useState } from "react";
import { Save, Power, CheckCircle2, AlertTriangle, Download, QrCode, Copy, Check } from "lucide-react";

interface SettingsData {
  businessName: string;
  businessNameMl: string;
  phone: string;
  whatsappNumber: string;
  address: string | null;
  openingTime: string;
  closingTime: string;
  deliveryAvailable: boolean;
  deliveryFee: number | null;
  freeDeliveryMinAmount: number | null;
  extraCharge: number;
  minOrderAmount: number;
  orderingPaused: boolean;
  pauseReason: string | null;
  maintenanceMode: boolean;
  heroHeading: string;
  heroSubheading: string;
  announcementText: string;
  socialLinks: Record<string, string> | null;
}

export function SettingsClient() {
  const [form, setForm] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedQr, setCopiedQr] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://chankilebiriyani.vercel.app";

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.settings) setForm(d.settings);
        else setStatus({ type: "err", msg: d.error || "Failed to load settings" });
      })
      .catch(() => setStatus({ type: "err", msg: "Network error" }))
      .finally(() => setLoading(false));
  }, []);

  const saveSettings = async (patch: Partial<SettingsData>) => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { settings?: SettingsData; error?: string };
      if (!res.ok) {
        setStatus({ type: "err", msg: json.error || "Failed to save settings" });
      } else if (json.settings) {
        setForm(json.settings);
        setStatus({ type: "ok", msg: "Settings saved and audited." });
      }
    } catch {
      setStatus({ type: "err", msg: "Network error" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-sm text-muted">Loading settings...</div>;
  if (!form) {
    return (
      <div className="rounded-2xl border border-crimson/40 bg-crimson/10 p-5 text-sm text-ivory">
        {status?.msg || "Settings unavailable."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            Super Admin
          </p>
          <h1 className="font-serif text-3xl font-bold text-ivory">Website Settings</h1>
          <p className="mt-1 text-xs text-muted">
            Control live ordering availability, hours, delivery charges, and branding.
          </p>
        </div>
      </div>

      {status ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            status.type === "ok"
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-crimson/40 bg-[#fde8e6] text-crimson"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
          )}
          <span>{status.msg}</span>
        </div>
      ) : null}

      {/* Instant Sold Out / Ordering Kill Switch */}
      <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border-gold/30 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div
            className={`rounded-xl p-2.5 ${
              form.orderingPaused ? "bg-[#fde8e6] text-crimson" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <Power className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-bold text-ivory">
              {form.orderingPaused
                ? "Ordering is currently PAUSED (Sold Out)"
                : "Ordering is LIVE for customers"}
            </h2>
            <p className="text-xs text-muted">
              Instantly pause ordering on the public website when daily biriyani is sold out.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => saveSettings({ orderingPaused: !form.orderingPaused })}
          className={`rounded-full px-5 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
            form.orderingPaused
              ? "bg-emerald-700 text-white hover:bg-emerald-600"
              : "bg-crimson text-white hover:brightness-110"
          }`}
        >
          {form.orderingPaused ? "Resume Ordering" : "Pause Ordering Now"}
        </button>
      </section>

      {/* Admin-only Website Ordering QR Code */}
      <section className="glass-card flex flex-col items-center gap-5 rounded-2xl border-gold/25 p-5 sm:flex-row sm:p-6">
        <img
          src="/assets/images/website-qr.png"
          alt="Chankile Biriyani website QR code"
          className="h-36 w-36 shrink-0 rounded-2xl border border-border-warm bg-white p-2"
        />
        <div className="space-y-2 text-center sm:text-left">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
            <QrCode className="h-3.5 w-3.5" /> Admin Only
          </p>
          <h2 className="font-serif text-xl font-bold text-ivory">
            Website Ordering QR Code
          </h2>
          <p className="text-xs text-muted">
            Hidden from the public site. Download or share this QR code directly from the admin panel.
          </p>
          <p className="text-xs font-semibold text-gold">{siteUrl}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
            <a
              href="/assets/images/website-qr.png"
              download="chankile-biriyani-qr.png"
              className="gold-gradient inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Download QR Code
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(siteUrl);
                  setCopiedQr(true);
                  setTimeout(() => setCopiedQr(false), 2000);
                } catch {}
              }}
              className="inline-flex items-center gap-2 rounded-full border border-border-warm bg-obsidian px-4 py-2.5 text-xs font-bold text-ivory"
            >
              {copiedQr ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 text-gold" />}
              {copiedQr ? "Copied!" : "Copy Link"}
            </button>
          </div>
        </div>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSettings({
            businessName: form.businessName,
            businessNameMl: form.businessNameMl,
            phone: form.phone,
            whatsappNumber: form.whatsappNumber,
            address: form.address,
            openingTime: form.openingTime,
            closingTime: form.closingTime,
            deliveryAvailable: form.deliveryAvailable,
            deliveryFee: form.deliveryFee,
            freeDeliveryMinAmount: form.freeDeliveryMinAmount,
            extraCharge: Number(form.extraCharge),
            minOrderAmount: Number(form.minOrderAmount),
            pauseReason: form.pauseReason,
            maintenanceMode: form.maintenanceMode,
            heroHeading: form.heroHeading,
            heroSubheading: form.heroSubheading,
            announcementText: form.announcementText,
            socialLinks: form.socialLinks ?? {},
          });
        }}
        className="glass-card grid gap-5 rounded-2xl p-6 md:grid-cols-2"
      >
        <label className="text-xs font-semibold text-muted">
          Business Name (English)
          <input
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Business Name (Malayalam)
          <input
            value={form.businessNameMl}
            onChange={(e) => setForm({ ...form, businessNameMl: e.target.value })}
            className="font-ml mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Phone Number
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          WhatsApp Number (digits with country code)
          <input
            value={form.whatsappNumber}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Opening Time (IST)
          <input
            type="time"
            value={form.openingTime}
            onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Closing Time (IST)
          <input
            type="time"
            value={form.closingTime}
            onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Delivery Fee (₹ — leave blank for &quot;To be confirmed&quot;)
          <input
            type="number"
            min="0"
            value={form.deliveryFee ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                deliveryFee: e.target.value === "" ? null : Number(e.target.value),
              })
            }
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Packing / Extra Charge per Order (₹)
          <input
            type="number"
            min="0"
            value={form.extraCharge}
            onChange={(e) => setForm({ ...form, extraCharge: Number(e.target.value) })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Minimum Order Amount (₹)
          <input
            type="number"
            min="0"
            value={form.minOrderAmount}
            onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Pause / Sold-out Message
          <input
            value={form.pauseReason ?? ""}
            onChange={(e) =>
              setForm({ ...form, pauseReason: e.target.value || null })
            }
            placeholder="e.g. Sold out for today — see you tomorrow!"
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted md:col-span-2">
          Hero Heading
          <input
            value={form.heroHeading}
            onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted md:col-span-2">
          Announcement Banner Text
          <input
            value={form.announcementText}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
            className="font-ml mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>
        <label className="text-xs font-semibold text-muted md:col-span-2">
          Address
          <textarea
            rows={2}
            value={form.address ?? ""}
            onChange={(e) => setForm({ ...form, address: e.target.value || null })}
            className="mt-1.5 w-full rounded-xl border border-border-warm bg-obsidian px-3.5 py-2.5 text-sm text-ivory"
          />
        </label>

        <div className="flex flex-wrap gap-6 md:col-span-2">
          <label className="flex items-center gap-2 text-sm text-ivory">
            <input
              type="checkbox"
              checked={form.deliveryAvailable}
              onChange={(e) => setForm({ ...form, deliveryAvailable: e.target.checked })}
              className="accent-gold"
            />
            Home delivery enabled
          </label>
          <label className="flex items-center gap-2 text-sm text-ivory">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="accent-gold"
            />
            Maintenance mode
          </label>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="gold-gradient inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save website settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
