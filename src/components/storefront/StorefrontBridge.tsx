"use client";

import { useEffect, useState } from "react";
import { ShoppingBag, Plus, Minus, Trash2, X, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl, formatINR, generateOrderCode } from "@/lib/format";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";

const LEGACY_CART_KEY = "ksb-cart";

interface Props {
  settings: PublicSiteSettings;
  menu: PublicMenuItem[];
  orderingOpen: boolean;
}

export function StorefrontBridge({ settings, menu, orderingOpen }: Props) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Preserve legacy localStorage key `ksb-cart` so returning QR customers keep their cart
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LEGACY_CART_KEY) || "{}") as Record<
        string,
        number
      >;
      const valid: Record<string, number> = {};
      menu.forEach((p) => {
        const q = saved[p.slug];
        if (Number.isInteger(q) && q > 0) valid[p.slug] = Math.min(q, 99);
      });
      setCart(valid);
    } catch {
      // Ignore storage errors
    }
  }, [menu]);

  const updateQty = (slug: string, qty: number) => {
    setCart((prev) => {
      const next = { ...prev };
      if (qty > 0) next[slug] = Math.min(qty, 99);
      else delete next[slug];
      try {
        localStorage.setItem(LEGACY_CART_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const items = menu
    .filter((p) => (cart[p.slug] ?? 0) > 0)
    .map((p) => {
      const unitPrice = p.offerPrice ?? p.price;
      const qty = cart[p.slug];
      return { ...p, unitPrice, qty, line: unitPrice * qty };
    });

  const itemCount = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.line, 0);
  const deliveryFee = settings.deliveryFee;
  const total = subtotal + settings.extraCharge + (deliveryFee ?? 0);

  const whatsappCheckout = () => {
    const id = generateOrderCode();
    const lines = [
      "*New order request (Chankile Biriyani)*",
      `Order ID: ${id}`,
      "",
      ...items.map((i) => `${i.nameEn}: ${i.qty} × ${formatINR(i.unitPrice)} = ${formatINR(i.line)}`),
      "",
      `Subtotal: ${formatINR(subtotal)}`,
      `Delivery: ${deliveryFee === null ? "To be confirmed" : formatINR(deliveryFee)}`,
      settings.extraCharge ? `Additional charges: ${formatINR(settings.extraCharge)}` : "",
      `Total: ${formatINR(total)}${deliveryFee === null ? " + delivery (TBC)" : ""}`,
      "Payment: Cash on Delivery",
      "",
      "Please share delivery address & confirm availability.",
    ].filter(Boolean);
    window.open(buildWhatsAppUrl(settings.whatsappNumber, lines.join("\n")), "_blank", "noopener");
  };

  return (
    <>
      <section id="menu" className="mx-auto max-w-6xl px-5 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
              Freshly Prepared
            </p>
            <h2 className="font-serif text-3xl font-bold text-ivory sm:text-4xl">
              Our Signature Menu
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="glass-card inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-ivory transition hover:border-gold/50"
          >
            <ShoppingBag className="h-4 w-4 text-gold" />
            <span>Bag</span>
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-bold text-obsidian">
              {itemCount}
            </span>
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {menu.map((item) => {
            const qty = cart[item.slug] ?? 0;
            const unitPrice = item.offerPrice ?? item.price;
            const disabled = !orderingOpen || !item.isAvailable;
            return (
              <article
                key={item.slug}
                className="glass-card overflow-hidden rounded-2xl transition hover:border-gold/40"
              >
                <div className="relative aspect-[16/10] bg-espresso">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.nameEn}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : null}
                  {item.badge ? (
                    <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-obsidian">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <div className="p-5">
                  <h3 className="font-serif text-xl font-bold text-ivory">
                    {item.nameEn}
                  </h3>
                  {item.nameMl ? (
                    <p className="font-ml text-xs text-gold-soft">{item.nameMl}</p>
                  ) : null}
                  {item.description ? (
                    <p className="mt-2 line-clamp-2 text-sm text-muted">
                      {item.description}
                    </p>
                  ) : null}
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold text-gold">
                        {formatINR(unitPrice)}
                      </span>
                      {item.offerPrice !== null && item.offerPrice < item.price ? (
                        <span className="text-xs text-muted line-through">
                          {formatINR(item.price)}
                        </span>
                      ) : null}
                    </div>
                    {qty > 0 ? (
                      <div className="flex items-center gap-2 rounded-full border border-gold/30 bg-espresso px-2 py-1">
                        <button
                          type="button"
                          onClick={() => updateQty(item.slug, qty - 1)}
                          aria-label="Decrease quantity"
                          className="rounded-full p-1 text-gold hover:bg-surface"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-5 text-center text-sm font-bold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => updateQty(item.slug, qty + 1)}
                          aria-label="Increase quantity"
                          className="rounded-full p-1 text-gold hover:bg-surface disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => updateQty(item.slug, 1)}
                        className="gold-gradient rounded-full px-4 py-2 text-xs font-bold text-obsidian transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {!item.isAvailable
                          ? "Sold out"
                          : !orderingOpen
                            ? "Paused"
                            : "Add to cart"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping bag"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-gold/20 bg-espresso p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-ivory">Your Bag</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-border-warm p-2 text-muted hover:text-ivory"
                aria-label="Close bag"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-muted">
                <ShoppingBag className="mb-3 h-10 w-10 text-gold/50" />
                <p className="text-sm">Your bag is empty. Add a plate of biriyani to get started.</p>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {items.map((i) => (
                    <div
                      key={i.slug}
                      className="rounded-xl border border-border-warm bg-surface p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ivory">{i.nameEn}</p>
                          <p className="text-xs text-muted">
                            {formatINR(i.unitPrice)} × {i.qty} ={" "}
                            <span className="text-gold">{formatINR(i.line)}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateQty(i.slug, 0)}
                          aria-label={`Remove ${i.nameEn}`}
                          className="text-muted hover:text-crimson"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(i.slug, i.qty - 1)}
                          className="rounded-full border border-border-warm px-2.5 py-1 text-xs hover:border-gold/50"
                        >
                          −
                        </button>
                        <span className="min-w-6 text-center text-sm font-semibold">
                          {i.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(i.slug, i.qty + 1)}
                          className="rounded-full border border-border-warm px-2.5 py-1 text-xs hover:border-gold/50"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 space-y-2 border-t border-border-warm pt-4 text-sm">
                  <div className="flex justify-between text-muted">
                    <span>Subtotal</span>
                    <span>{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Delivery</span>
                    <span>
                      {deliveryFee === null ? "To be confirmed" : formatINR(deliveryFee)}
                    </span>
                  </div>
                  {settings.extraCharge > 0 ? (
                    <div className="flex justify-between text-muted">
                      <span>Additional charges</span>
                      <span>{formatINR(settings.extraCharge)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between pt-2 text-base font-bold text-gold">
                    <span>Total (COD)</span>
                    <span>
                      {formatINR(total)}
                      {deliveryFee === null ? " + TBC" : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!orderingOpen}
                    onClick={whatsappCheckout}
                    className="gold-gradient mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-obsidian transition hover:brightness-110 disabled:opacity-40"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Confirm order on WhatsApp (COD)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
