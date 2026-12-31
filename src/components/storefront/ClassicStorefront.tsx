"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Menu,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { CustomerProfile } from "@/lib/customer-auth";
import {
  buildWhatsAppUrl,
  formatINR,
  formatTime12h,
  generateOrderCode,
  validIndianPhone,
} from "@/lib/format";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";
import { BiriyaniChankBot } from "./BiriyaniChankBot";
import { CinematicBiriyaniHero } from "./CinematicBiriyaniHero";
import { CustomerAccountModal } from "./CustomerAccountModal";
import { ReviewsSection } from "./ReviewsSection";
import "@/styles/classic-storefront.css";

const LEGACY_CART_KEY = "ksb-cart";
const PLATE_PRESETS = [1, 2, 4, 10] as const;

interface ClassicStorefrontProps {
  settings: PublicSiteSettings;
  menu: PublicMenuItem[];
  orderingOpen: boolean;
}

const CRAFT_ITEMS = [
  {
    icon: Sparkles,
    title: "Fragrant Rice",
    desc: "Light, aromatic grains layered with care so every spoonful stays fluffy and rich.",
  },
  {
    icon: Flame,
    title: "Tender Spiced Chicken",
    desc: "Marinated in freshly ground Kerala spices and slow-cooked until juicy and tender.",
  },
  {
    icon: ChefHat,
    title: "In-House Roasted Masala",
    desc: "Whole spices roasted and ground fresh in our kitchen — warm, balanced, never heavy.",
  },
  {
    icon: UtensilsCrossed,
    title: "Packed Hot & Complete",
    desc: "Every plate arrives steaming hot with cooling onion raita and tangy side curry.",
  },
];

const todayYmd = () => new Date().toLocaleDateString("en-CA");

export function ClassicStorefront({
  settings,
  menu,
  orderingOpen,
}: ClassicStorefrontProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cartDialogRef = useRef<HTMLDialogElement>(null);
  const checkoutDialogRef = useRef<HTMLDialogElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [cardQty, setCardQty] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [navOpen, setNavOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pastHero, setPastHero] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastOpen, setToastOpen] = useState(false);
  const [toastInDialog, setToastInDialog] = useState<
    "body" | "cart" | "checkout"
  >("body");

  // Checkout state
  const [orderType, setOrderType] = useState<"Home Delivery" | "Pickup">(
    "Home Delivery",
  );
  const [reviewStep, setReviewStep] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewWaUrl, setReviewWaUrl] = useState("");
  const [minDate, setMinDate] = useState("");

  // Customer account state (optional login)
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [ordersRefreshKey, setOrdersRefreshKey] = useState(0);
  const [pendingOrderPayload, setPendingOrderPayload] = useState<{
    orderCode: string;
    name: string;
    mobile: string;
    whatsapp?: string;
    email?: string;
    orderType: "Home Delivery" | "Pickup";
    deliveryAddress?: string;
    landmark?: string;
    scheduledDate?: string;
    scheduledTime?: string;
    spicePreference?: string;
    notes?: string;
    items: { slug: string; quantity: number }[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/customer/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && "customer" in data) {
          setCustomer(data.customer ?? null);
        }
      })
      .catch(() => {
        // Guest mode fallback
      });
  }, []);

  const showToast = (
    msg: string,
    target: "body" | "cart" | "checkout" = "body",
  ) => {
    setToastMsg(msg);
    setToastInDialog(target);
    setToastOpen(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastOpen(false), 2500);
  };

  // Load preserved `ksb-cart` from localStorage
  useEffect(() => {
    setMinDate(todayYmd());
    try {
      const saved = JSON.parse(
        localStorage.getItem(LEGACY_CART_KEY) || "{}",
      ) as Record<string, number>;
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

  // Scroll progress bar, sticky header state & back-to-top button
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? (window.scrollY / max) * 100 : 0);
      setPastHero(window.scrollY > Math.max(window.innerHeight * 0.72, 420));
      setShowTop(window.scrollY >= 600);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll reveal
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    });
    root.querySelectorAll("main > section:not(.hero)").forEach((section) => {
      section.classList.add("reveal");
      observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  // Lightweight 60fps 3D tilt + cursor spotlight on interactive cards
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const handleMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest(
        ".craft-card, .review-card, .contact-card",
      ) as HTMLElement | null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = ((y / rect.height) - 0.5) * -8;
      const ry = ((x / rect.width) - 0.5) * 8;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    };

    const handleLeave = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest(
        ".craft-card, .review-card, .contact-card",
      ) as HTMLElement | null;
      if (!card) return;
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    };

    root.addEventListener("pointermove", handleMove, { passive: true });
    root.addEventListener("pointerout", handleLeave, { passive: true });
    return () => {
      root.removeEventListener("pointermove", handleMove);
      root.removeEventListener("pointerout", handleLeave);
    };
  }, []);

  const setQty = (slug: string, q: number) => {
    setCart((prev) => {
      const next = { ...prev };
      if (q > 0) next[slug] = Math.min(q, 99);
      else delete next[slug];
      try {
        localStorage.setItem(LEGACY_CART_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(menu.map((p) => p.category)))],
    [menu],
  );

  const filteredMenu = useMemo(() => {
    const term = search.toLowerCase().trim();
    return menu.filter(
      (p) =>
        (p.nameEn.toLowerCase().includes(term) ||
          (p.nameMl && p.nameMl.toLowerCase().includes(term))) &&
        (category === "All" || p.category === category),
    );
  }, [menu, search, category]);

  const computeTotals = (type: "Home Delivery" | "Pickup") => {
    const items = menu
      .filter((p) => (cart[p.slug] ?? 0) > 0)
      .map((p) => {
        const price = p.offerPrice ?? p.price;
        const qty = cart[p.slug];
        return { ...p, unitPrice: price, qty, line: price * qty };
      });
    const subtotal = items.reduce((s, i) => s + i.line, 0);
    const delivery = type === "Pickup" ? 0 : settings.deliveryFee;
    const extra = items.length ? settings.extraCharge : 0;
    return {
      items,
      subtotal,
      delivery,
      extra,
      total: subtotal + extra + (delivery ?? 0),
    };
  };

  const cartTotals = computeTotals("Home Delivery");
  const checkoutTotals = computeTotals(orderType);
  const cartCount = cartTotals.items.reduce((s, i) => s + i.qty, 0);

  const deliveryLabel = (d: number | null) =>
    d === null ? "To be confirmed" : formatINR(d);
  const totalLabel = (t: ReturnType<typeof computeTotals>) =>
    formatINR(t.total) +
    (t.delivery === null ? " + delivery (to be confirmed)" : "");

  const validateForm = (form: HTMLFormElement): boolean => {
    form.querySelectorAll("input,textarea").forEach((node) => {
      const i = node as HTMLInputElement | HTMLTextAreaElement;
      if (i.disabled) {
        i.setCustomValidity("");
        return;
      }
      let error = "";
      if (i.required && !i.value.trim()) error = "Please fill in this field.";
      else if (i.type === "tel" && i.value && !validIndianPhone(i.value)) {
        error = "Enter a 10-digit Indian mobile number.";
      }
      i.setCustomValidity(error);
    });
    return form.reportValidity();
  };

  const handleOrderSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const d = Object.fromEntries(
      [...new FormData(form)].map(([k, v]) => [k, String(v).trim()]),
    );
    if (d.date && d.time && new Date(`${d.date}T${d.time}`) < new Date()) {
      showToast("Choose a date and time in the future.", "checkout");
      return;
    }
    const chosenType = d.type === "Pickup" ? "Pickup" : "Home Delivery";
    const t = computeTotals(chosenType);
    if (!t.items.length) {
      showToast("Your cart is empty.", "checkout");
      return;
    }
    const id = generateOrderCode();
    const lines = [
      "*New order request*",
      `Order ID: ${id}`,
      `Name: ${d.name}`,
      `Mobile: ${d.mobile}`,
      `WhatsApp: ${d.wa}`,
      d.email ? `Email: ${d.email}` : "",
      "",
      ...t.items.map(
        (i) =>
          `${i.nameEn}: ${i.qty} × ${formatINR(i.unitPrice)} = ${formatINR(i.line)}`,
      ),
      "",
      `Subtotal: ${formatINR(t.subtotal)}`,
      `Delivery: ${deliveryLabel(t.delivery)}`,
      t.extra ? `Additional charges: ${formatINR(t.extra)}` : "",
      `Total: ${totalLabel(t)}`,
      "Payment: Cash on Delivery",
      "",
      `Order type: ${chosenType}`,
      chosenType === "Home Delivery"
        ? `Address: ${d.house}, ${d.street}, ${d.town} - ${d.pin}`
        : "",
      chosenType === "Home Delivery" && d.directions
        ? `Delivery instructions: ${d.directions}`
        : "",
      `Preferred: ${d.date} at ${d.time}`,
      `Spice: ${d.spice}`,
      d.notes ? `Special instructions: ${d.notes}` : "",
      d.extraReq ? `Additional requirements: ${d.extraReq}` : "",
      "",
      "Please confirm availability and final amount.",
    ];
    const message = lines
      .filter((l) => l !== "")
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");

    const deliveryAddress =
      chosenType === "Home Delivery"
        ? [d.house, d.street, d.town].filter(Boolean).join(", ") +
          (d.pin ? ` - ${d.pin}` : "")
        : undefined;

    setPendingOrderPayload({
      orderCode: id,
      name: d.name,
      mobile: d.mobile,
      whatsapp: d.wa || undefined,
      email: d.email || undefined,
      orderType: chosenType,
      deliveryAddress,
      landmark: d.directions || undefined,
      scheduledDate: d.date || undefined,
      scheduledTime: d.time || undefined,
      spicePreference: d.spice || "Normal",
      notes: [d.notes, d.extraReq].filter(Boolean).join(" | ") || undefined,
      items: t.items.map((i) => ({ slug: i.slug, quantity: i.qty })),
    });

    setReviewMessage(message);
    setReviewWaUrl(buildWhatsAppUrl(settings.whatsappNumber, message));
    setReviewStep(true);
  };

  const handleEnquiry = (
    e: React.FormEvent<HTMLFormElement>,
    title: string,
  ) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const text = [
      `*${title}*`,
      ...[...new FormData(form)]
        .filter(([, v]) => String(v).trim())
        .map(([k, v]) => `${k}: ${String(v).trim()}`),
    ].join("\n");
    window.open(
      buildWhatsAppUrl(settings.whatsappNumber, text),
      "_blank",
      "noopener",
    );
    showToast("Press Send in WhatsApp to reach us.");
  };

  const phoneDigits = settings.phone.replace(/\s+/g, "");
  const socialEntries = Object.entries(settings.socialLinks ?? {}).filter(
    ([, url]) => Boolean(url && url.trim()),
  );
  const closingFormatted = formatTime12h(settings.closingTime);

  const startingPrice = useMemo(() => {
    const prices = menu.map((p) => p.offerPrice ?? p.price);
    return prices.length ? Math.min(...prices) : 120;
  }, [menu]);

  const isSingleDish = menu.length === 1;
  const primaryDish = menu[0];

  const handleDirectCheckout = (p: PublicMenuItem) => {
    const q = cardQty[p.slug] ?? 1;
    setQty(p.slug, q);
    setReviewStep(false);
    checkoutDialogRef.current?.showModal();
  };

  const toastElement = (
    <div
      id="toast"
      role="status"
      aria-live="polite"
      className={toastOpen ? "show" : ""}
    >
      {toastMsg}
    </div>
  );

  const renderCardOrderControls = (p: PublicMenuItem) => {
    const q = cardQty[p.slug] ?? 1;
    const disabled = !orderingOpen || !p.isAvailable;
    const step = (n: number) =>
      setCardQty((prev) => ({
        ...prev,
        [p.slug]: Math.max(1, Math.min(99, (prev[p.slug] ?? 1) + n)),
      }));

    return (
      <div className="row order-row">
        <div className="qty-stepper" aria-label={`Quantity for ${p.nameEn}`}>
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => step(-1)}
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <output>{q}</output>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => step(1)}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          className="gold"
          disabled={disabled}
          onClick={() => {
            setQty(p.slug, (cart[p.slug] || 0) + q);
            showToast(`Added ${q} × ${p.nameEn}`);
          }}
        >
          <ShoppingBag size={15} aria-hidden="true" />
          <span>
            {!p.isAvailable
              ? "Sold out"
              : !orderingOpen
                ? "Paused"
                : "Add to bag"}
          </span>
        </button>
      </div>
    );
  };

  return (
    <div className="classic-storefront" ref={rootRef}>
      <div className="bg" aria-hidden="true" />
      <div id="progress" style={{ width: `${progress}%` }} aria-hidden="true" />

      <header className={`site-header${pastHero ? " scrolled" : " over-dark"}`}>
        <a className="logo" href="#home" aria-label="Chankile Biriyani home">
          <img src={settings.logoUrl || "/assets/images/logo.webp"} alt="" />
          <span>
            <b>{settings.businessName}</b>
            <small lang="ml">{settings.businessNameMl}</small>
          </span>
        </a>
        <nav
          id="links"
          className={navOpen ? "open" : undefined}
          aria-label="Main navigation"
          onClick={() => setNavOpen(false)}
        >
          <a href="#menu">Order</a>
          <a href="#craft">What’s Inside</a>
          <a href="#about">Our Story</a>
          <a href="#party">Party Orders</a>
          <a href="#contact">Contact</a>
          <button
            type="button"
            className="nav-account-btn"
            onClick={() => {
              setNavOpen(false);
              setAccountOpen(true);
            }}
          >
            {customer ? "My Orders & Account" : "Login / Create Account"}
          </button>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className={`account-button${customer ? " is-logged-in" : ""}`}
            onClick={() => setAccountOpen(true)}
            aria-label={customer ? "Open your account and orders" : "Customer login"}
          >
            {customer ? (
              <>
                <span className="account-avatar" aria-hidden="true">
                  {customer.name.trim().charAt(0).toUpperCase() || "C"}
                </span>
                <span>{customer.name.trim().split(/\s+/)[0]}</span>
              </>
            ) : (
              <>
                <User size={15} aria-hidden="true" />
                <span>Login</span>
              </>
            )}
          </button>
          <button
            type="button"
            className={`cart-button${cartCount > 0 ? " has-items" : ""}`}
            onClick={() => cartDialogRef.current?.showModal()}
            aria-label="Open shopping cart"
          >
            <ShoppingBag size={16} aria-hidden="true" />
            <span>Bag</span>
            <b id="count">{cartCount}</b>
            <span className="sr"> items in cart</span>
          </button>
        </div>
        <button
          type="button"
          id="burger"
          aria-label={navOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((o) => !o)}
        >
          {navOpen ? (
            <X size={18} aria-hidden="true" />
          ) : (
            <Menu size={18} aria-hidden="true" />
          )}
        </button>
      </header>

      <main>
        <CinematicBiriyaniHero
          settings={settings}
          primaryDish={primaryDish}
          startingPrice={startingPrice}
          orderingOpen={orderingOpen}
          closingFormatted={closingFormatted}
          qty={primaryDish ? (cardQty[primaryDish.slug] ?? 1) : 1}
          onChangeQty={(next) => {
            if (!primaryDish) return;
            setCardQty((prev) => ({
              ...prev,
              [primaryDish.slug]: Math.max(1, Math.min(99, next)),
            }));
          }}
          onAddToOrder={(plates) => {
            if (!primaryDish) return;
            setQty(primaryDish.slug, (cart[primaryDish.slug] || 0) + plates);
            showToast(`Added ${plates} × ${primaryDish.nameEn}`);
          }}
        />

        <div className="promise-bar" lang="ml">
          <span>പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ്</span>
          <Sparkles size={13} aria-hidden="true" />
          <span>Only Chicken Biriyani — Perfected Daily</span>
          <Sparkles size={13} aria-hidden="true" />
          <span>Home Delivery &amp; Pickup</span>
          <Sparkles size={13} aria-hidden="true" />
          <span>{formatINR(startingPrice)} per plate</span>
        </div>

        <section id="menu" className="content-section menu-section">
          {isSingleDish && primaryDish ? (
            <>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    <span /> The only dish we make
                  </p>
                  <h2>Special Chicken Biriyani.</h2>
                </div>
                <p>
                  Cooked fresh in small batches every day. Served hot with onion
                  raita &amp; side curry.
                </p>
              </div>

              {(() => {
                const p = primaryDish;
                const q = cardQty[p.slug] ?? 1;
                const unitPrice = p.offerPrice ?? p.price;
                const hasDiscount =
                  p.offerPrice !== null && p.offerPrice < p.price;
                const disabled = !orderingOpen || !p.isAvailable;
                const step = (n: number) =>
                  setCardQty((prev) => ({
                    ...prev,
                    [p.slug]: Math.max(1, Math.min(99, (prev[p.slug] ?? 1) + n)),
                  }));

                return (
                  <div id="menuList" className="menu-single-wrap">
                    <article className="biriyani-order-card">
                      <div className="order-visual">
                        <img
                          src="/assets/images/biriyani.jpg"
                          alt="Chankile Biriyani — steaming Kerala chicken biriyani served with onion raita and curry"
                          loading="lazy"
                        />
                        <strong className="badge floating-badge">
                          {p.isAvailable ? "Fresh Batch Today" : "Sold Out"}
                        </strong>
                        <div className="order-visual-caption">
                          <span>Complete Meal</span>
                          <b>Served hot with Raita &amp; Curry</b>
                        </div>
                      </div>

                      <div className="order-panel">
                        <p className="spotlight-eyebrow">
                          Kerala Dum Style · Single-Dish Signature
                        </p>
                        <h3>{p.nameEn}</h3>
                        {p.nameMl ? <p className="name-ml">{p.nameMl}</p> : null}
                        {p.description ? (
                          <p className="desc">{p.description}</p>
                        ) : null}

                        <div className="price-block">
                          <span className="price-main">
                            {formatINR(unitPrice)}
                          </span>
                          {hasDiscount ? (
                            <s className="price-strike">{formatINR(p.price)}</s>
                          ) : null}
                          <small>per plate</small>
                        </div>

                        <div className="preset-group">
                          <span className="preset-label">Quick select plates</span>
                          <div
                            className="plate-presets"
                            role="group"
                            aria-label="Quick select plate count"
                          >
                            {PLATE_PRESETS.map((count) => (
                              <button
                                key={count}
                                type="button"
                                className={`preset-btn${q === count ? " active" : ""}`}
                                onClick={() =>
                                  setCardQty((prev) => ({
                                    ...prev,
                                    [p.slug]: count,
                                  }))
                                }
                              >
                                {count} {count === 1 ? "Plate" : "Plates"}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="order-actions-stack">
                          <div className="row order-row">
                            <div
                              className="qty-stepper"
                              aria-label={`Quantity for ${p.nameEn}`}
                            >
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => step(-1)}
                              >
                                <Minus size={14} aria-hidden="true" />
                              </button>
                              <output>{q}</output>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => step(1)}
                              >
                                <Plus size={14} aria-hidden="true" />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="gold"
                              disabled={disabled}
                              onClick={() => {
                                setQty(p.slug, (cart[p.slug] || 0) + q);
                                showToast(`Added ${q} × ${p.nameEn}`);
                              }}
                            >
                              <ShoppingBag size={15} aria-hidden="true" />
                              <span>
                                {!p.isAvailable
                                  ? "Sold out today"
                                  : !orderingOpen
                                    ? "Ordering paused"
                                    : `Add ${q} ${q === 1 ? "Plate" : "Plates"} — ${formatINR(unitPrice * q)}`}
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            className="btn order-now-btn"
                            disabled={disabled}
                            onClick={() => handleDirectCheckout(p)}
                          >
                            <span>Order Now</span>
                            <ArrowRight size={15} aria-hidden="true" />
                          </button>
                        </div>

                        <ul className="order-trust-row" aria-label="Order details">
                          <li>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Cash on Delivery</span>
                          </li>
                          <li>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Delivery or Pickup</span>
                          </li>
                          <li>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>WhatsApp Confirmation</span>
                          </li>
                        </ul>
                      </div>
                    </article>
                  </div>
                );
              })()}
            </>
          ) : (
            <>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    <span /> Good food, no fuss
                  </p>
                  <h2>Our Biriyani Menu.</h2>
                </div>
                <p>Choose your plates and confirm easily on WhatsApp.</p>
              </div>

              <div className="menu-tools">
                <label className="search-wrap">
                  <Search size={16} aria-hidden="true" />
                  <input
                    id="search"
                    type="search"
                    placeholder="Find a dish"
                    aria-label="Search dishes"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                {categories.length > 2 ? (
                  <div
                    className="category-pills"
                    role="tablist"
                    aria-label="Filter by category"
                  >
                    {categories.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="tab"
                        aria-selected={category === c}
                        className={`cat-pill${category === c ? " active" : ""}`}
                        onClick={() => setCategory(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div id="menuList" className="grid menu-grid">
                {filteredMenu.length > 0 ? (
                  filteredMenu.map((p) => {
                    const unitPrice = p.offerPrice ?? p.price;
                    const hasDiscount =
                      p.offerPrice !== null && p.offerPrice < p.price;
                    return (
                      <article key={p.slug} className="card">
                        <div className="photo">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.nameEn} loading="lazy" />
                          ) : null}
                          {p.badge ? (
                            <strong className="badge floating-badge">
                              {p.badge}
                            </strong>
                          ) : null}
                        </div>
                        <div className="card-body">
                          <h3>{p.nameEn}</h3>
                          {p.nameMl ? <p className="name-ml">{p.nameMl}</p> : null}
                          <p className="desc">{p.description}</p>
                          <div className="card-price-row">
                            <span className="price">{formatINR(unitPrice)}</span>
                            {hasDiscount ? (
                              <s className="price-strike">{formatINR(p.price)}</s>
                            ) : null}
                            <small>per plate</small>
                          </div>
                          {renderCardOrderControls(p)}
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="empty-menu">
                    No dishes match. Clear the search to see the menu.
                  </p>
                )}
              </div>
            </>
          )}
          <p className="menu-footnote">
            Need 20+ plates for a celebration?{" "}
            <a href="#party">Book a party order</a>.
          </p>
        </section>

        <section id="craft" className="craft-section">
          <div className="craft-inner">
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  <span /> Why just one dish?
                </p>
                <h2>When you make only one biriyani, every detail matters.</h2>
              </div>
              <p>
                No bloated 50-item menu. Every ounce of care goes into one
                unforgettable plate.
              </p>
            </div>

            <div className="craft-grid">
              {CRAFT_ITEMS.map(({ icon: Icon, title, desc }) => (
                <article key={title} className="craft-card">
                  <span className="craft-icon" aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>

            <ol className="steps-strip" aria-label="How to order">
              <li>
                <span>01</span>
                <div>
                  <h3>Pick your plates</h3>
                  <p>Choose 1 plate for yourself or 10+ for the whole family.</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <h3>Share address or pickup time</h3>
                  <p>Tell us where and when you’d like it steaming hot.</p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <h3>Confirm on WhatsApp</h3>
                  <p>Quick reply with availability and final total. Pay on delivery.</p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section id="about" className="content-section story-section">
          <div className="story-image">
            <img
              src="/assets/images/owner-cutout.png"
              alt="Illustrated portrait of the Chankile Biriyani founder"
              loading="lazy"
            />
            <div className="story-image-label">
              <span>From our kitchen</span>
              <b>Made with heart.</b>
            </div>
          </div>
          <div className="story-copy">
            <p className="eyebrow">
              <span /> Our story
            </p>
            <h2>One kitchen. One recipe. Made like home.</h2>
            <p>
              Instead of chasing a long menu, we chose to dedicate our entire
              kitchen to one dish we truly love — authentic Kerala Chicken
              Biriyani.
            </p>
            <p>
              Every morning starts fresh with fragrant rice, whole spices
              roasted in-house, and slow-cooked chicken prepared the way our
              families grew up eating it. Whether it is lunch for one or a
              celebration for a hundred, there is always room for one more
              plate.
            </p>
            <a className="text-link" href="#party">
              Plan a celebration order{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </section>

        <ReviewsSection
          defaultName={customer?.name || ""}
          defaultPlace={customer?.place || ""}
          onReviewAdded={(msg) => showToast(msg)}
        />

        <section id="party" className="party-section">
          <div className="party-intro">
            <p className="eyebrow">
              <span /> Party &amp; bulk biriyani orders
            </p>
            <h2>Ordering for a crowd?</h2>
            <p>
              Birthdays, weddings, office lunches, or family get-togethers — we
              prepare fresh bulk Chicken Biriyani from 20 to 500+ plates.
            </p>
            <ul className="party-chips" aria-label="Party order highlights">
              <li>20 to 500+ Plates</li>
              <li>Custom Spice Level</li>
              <li>On-Time Delivery</li>
            </ul>
            <div className="party-aside">
              <span aria-hidden="true">
                <Sparkles size={16} />
              </span>
              <p>
                <b>Need a quote for your event?</b>
                <br />
                Share your date and estimated plates — we will confirm pricing
                directly on WhatsApp.
              </p>
            </div>
          </div>
          <form
            id="partyForm"
            className="form-card"
            noValidate
            onSubmit={(e) => handleEnquiry(e, "Party order enquiry")}
          >
            <h3>Tell us about your event</h3>
            <div className="form-grid">
              <label>
                Customer name
                <input name="Name" type="text" autoComplete="name" required />
              </label>
              <label>
                Phone number
                <input name="Phone" type="tel" autoComplete="tel" required />
              </label>
              <label>
                Event type
                <select name="Event">
                  <option>Birthday</option>
                  <option>Wedding</option>
                  <option>Family Function</option>
                  <option>Corporate</option>
                  <option>Other</option>
                </select>
              </label>
              <label>
                Event date
                <input name="date" type="date" min={minDate} required />
              </label>
              <label>
                Number of guests
                <input name="Guests" type="number" min="1" required />
              </label>
              <label>
                Estimated plates
                <input name="Plates" type="number" min="1" required />
              </label>
              <label className="full-field">
                Delivery location
                <input
                  name="Location"
                  type="text"
                  autoComplete="street-address"
                  required
                />
              </label>
              <label className="full-field">
                Anything else we should know?
                <textarea name="Requirements" rows={3} />
              </label>
            </div>
            <button className="btn btn-primary" type="submit">
              <span>Enquire about a party order</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <small>
              We will confirm availability and pricing with you directly.
            </small>
          </form>
        </section>

        <section id="contact" className="content-section contact-section">
          <div className="contact-copy">
            <p className="eyebrow">
              <span /> We are just a message away
            </p>
            <h2>Questions about delivery or today’s batch?</h2>
            <p>
              Call us or drop a message on WhatsApp for quick help with your
              order, delivery area, or bulk bookings.
            </p>
            <div className="contact-links">
              <a className="contact-pill" href={`tel:${phoneDigits}`}>
                <span className="contact-pill-icon" aria-hidden="true">
                  <Phone size={18} />
                </span>
                <div>
                  <small>Call us</small>
                  <b>{settings.phone}</b>
                </div>
                <ArrowUpRight
                  size={16}
                  className="contact-pill-arrow"
                  aria-hidden="true"
                />
              </a>
              <a
                className="contact-pill whatsapp-pill"
                href={`https://wa.me/${settings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="contact-pill-icon" aria-hidden="true">
                  <MessageCircle size={18} />
                </span>
                <div>
                  <small>WhatsApp</small>
                  <b>+{settings.whatsappNumber.replace(/^91/, "91 ")}</b>
                </div>
                <ArrowUpRight
                  size={16}
                  className="contact-pill-arrow"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>
          <div className="contact-card">
            <h3>Drop us a message</h3>
            <form
              id="contactForm"
              noValidate
              onSubmit={(e) => handleEnquiry(e, "Website enquiry")}
            >
              <label>
                Your name
                <input name="Name" type="text" autoComplete="name" required />
              </label>
              <label>
                Phone number
                <input name="Phone" type="tel" autoComplete="tel" required />
              </label>
              <label>
                Your message
                <textarea name="Message" rows={4} required />
              </label>
              <button className="btn btn-primary" type="submit">
                <span>Send on WhatsApp</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
            <div id="map" className="map-panel">
              {settings.mapEmbedUrl ? (
                <iframe
                  src={settings.mapEmbedUrl}
                  title="Our location"
                  loading="lazy"
                />
              ) : (
                "We look forward to welcoming your order."
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="footer-brand" href="#home">
          <img src={settings.logoUrl || "/assets/images/logo.webp"} alt="" />
          <span>
            <b>{settings.businessName}</b>
            <small lang="ml">{settings.businessNameMl}</small>
          </span>
        </a>
        <p>One dish. Pure Kerala flavour.</p>
        <p id="social" className="social-links">
          {socialEntries.map(([name, url]) => (
            <a key={name} href={url} target="_blank" rel="noopener noreferrer">
              {name}
            </a>
          ))}
        </p>
        <div className="footer-bottom">
          <span>
            © <span id="year">{new Date().getFullYear()}</span>{" "}
            {settings.businessName}
          </span>
          <a
            href="https://www.oxifordtechnologies.in/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#f5c54e", fontWeight: 600 }}
          >
            Developed by Oxiford Technologies
          </a>
          <a href="#home">
            Back to top <ArrowUp size={13} aria-hidden="true" />
          </a>
        </div>
      </footer>

      <BiriyaniChankBot
        settings={settings}
        menu={menu}
        orderingOpen={orderingOpen}
        cartCount={cartCount}
        showTop={showTop}
        onScrollTop={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onAddToCart={(slug, qty) => {
          const item = menu.find((m) => m.slug === slug);
          setQty(slug, (cart[slug] || 0) + qty);
          showToast(`Added ${qty} × ${item?.nameEn ?? "Chicken Biriyani"}`);
        }}
      />

      {cartCount > 0 ? (
        <div
          className="mobile-bag-bar"
          role="region"
          aria-label="Shopping bag summary"
        >
          <div>
            <b>
              {cartCount} {cartCount === 1 ? "plate" : "plates"}
            </b>
            <span>{formatINR(cartTotals.subtotal)}</span>
          </div>
          <button
            type="button"
            onClick={() => cartDialogRef.current?.showModal()}
          >
            View bag →
          </button>
        </div>
      ) : null}

      {toastInDialog === "body" ? toastElement : null}

      <dialog id="cart" className="drawer" ref={cartDialogRef}>
        <button
          type="button"
          className="dialog-close"
          onClick={() => cartDialogRef.current?.close()}
        >
          Continue shopping
        </button>
        <h2>Your bag</h2>
        <div id="cartBody">
          {cartTotals.items.length ? (
            <>
              {cartTotals.items.map((i) => (
                <div key={i.slug} className="item">
                  {i.imageUrl ? (
                    <img
                      className="item-thumb"
                      src={i.imageUrl}
                      alt={i.nameEn}
                    />
                  ) : null}
                  <div className="item-info">
                    <b>{i.nameEn}</b>
                    <p>
                      {formatINR(i.unitPrice)} × {i.qty} = {formatINR(i.line)}
                    </p>
                    <div className="row">
                      <button
                        type="button"
                        aria-label={`Decrease ${i.nameEn} quantity`}
                        onClick={() => setQty(i.slug, i.qty - 1)}
                      >
                        <Minus size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Increase ${i.nameEn} quantity`}
                        onClick={() => setQty(i.slug, i.qty + 1)}
                      >
                        <Plus size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="item-remove"
                        onClick={() => setQty(i.slug, 0)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <div className="cart-summary">
                <p className="row between">
                  <span>Subtotal</span>
                  <b>{formatINR(cartTotals.subtotal)}</b>
                </p>
                <p className="row between">
                  <span>Delivery</span>
                  <b>{deliveryLabel(cartTotals.delivery)}</b>
                </p>
                {cartTotals.extra > 0 ? (
                  <p className="row between">
                    <span>Additional charges</span>
                    <b>{formatINR(cartTotals.extra)}</b>
                  </p>
                ) : null}
                <p className="row between cart-total">
                  <span>Total</span>
                  <b>{totalLabel(cartTotals)}</b>
                </p>
              </div>
            </>
          ) : (
            <p className="cart-empty">
              Your bag is empty. Add a plate of Special Chicken Biriyani to get
              started.
            </p>
          )}
        </div>
        <button
          type="button"
          id="checkoutBtn"
          className="btn btn-primary"
          hidden={!cartTotals.items.length}
          disabled={!orderingOpen}
          onClick={() => {
            cartDialogRef.current?.close();
            setReviewStep(false);
            checkoutDialogRef.current?.showModal();
          }}
        >
          <span>Continue to checkout</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        {toastInDialog === "cart" ? toastElement : null}
      </dialog>

      <dialog id="checkout" className="checkout-dialog" ref={checkoutDialogRef}>
        <button
          type="button"
          className="dialog-close"
          onClick={() => checkoutDialogRef.current?.close()}
        >
          Close
        </button>
        <h2>Almost there</h2>
        {!reviewStep && checkoutTotals.items.length > 0 ? (
          <div className="checkout-summary-bar">
            <span>
              {checkoutTotals.items.reduce((s, i) => s + i.qty, 0)}{" "}
              {checkoutTotals.items.reduce((s, i) => s + i.qty, 0) === 1
                ? "plate"
                : "plates"}{" "}
              · {checkoutTotals.items.map((i) => i.nameEn).join(", ")}
            </span>
            <b>{formatINR(checkoutTotals.subtotal)}</b>
          </div>
        ) : null}
        <form
          key={customer?.id ?? "guest"}
          id="orderForm"
          noValidate
          hidden={reviewStep}
          onSubmit={handleOrderSubmit}
        >
          <label>
            Full name
            <input
              name="name"
              type="text"
              autoComplete="name"
              defaultValue={customer?.name ?? ""}
              required
            />
          </label>
          <label>
            Mobile number
            <input
              name="mobile"
              type="tel"
              autoComplete="tel"
              defaultValue={customer?.mobile ?? ""}
              required
            />
          </label>
          <label>
            WhatsApp number
            <input
              name="wa"
              type="tel"
              defaultValue={customer?.whatsapp ?? customer?.mobile ?? ""}
              required
            />
          </label>
          <label>
            Email (optional)
            <input
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={customer?.email ?? ""}
            />
          </label>
          <label>
            Order type
            <select
              name="type"
              value={orderType}
              onChange={(e) =>
                setOrderType(
                  e.target.value === "Pickup" ? "Pickup" : "Home Delivery",
                )
              }
            >
              <option value="Home Delivery">Home Delivery</option>
              <option value="Pickup">Pickup</option>
            </select>
          </label>
          <label>
            Preferred date
            <input name="date" type="date" min={minDate} required />
          </label>
          <label>
            Preferred time
            <input name="time" type="time" required />
          </label>
          <fieldset
            id="address"
            hidden={orderType !== "Home Delivery"}
            disabled={orderType !== "Home Delivery"}
          >
            <label>
              House name / number
              <input name="house" type="text" required />
            </label>
            <label>
              Street / location
              <input
                name="street"
                type="text"
                defaultValue={customer?.addresses?.[0] ?? customer?.place ?? ""}
                required
              />
            </label>
            <label>
              Town
              <input
                name="town"
                type="text"
                defaultValue={customer?.place ?? ""}
                required
              />
            </label>
            <label>
              PIN code
              <input
                name="pin"
                type="text"
                inputMode="numeric"
                pattern="[1-9][0-9]{5}"
                title="6-digit PIN code"
                required
              />
            </label>
            <label>
              Delivery instructions
              <textarea name="directions" />
            </label>
          </fieldset>
          <label>
            Spice preference
            <select name="spice">
              <option>Normal</option>
              <option>Spicy</option>
              <option>Extra Spicy</option>
            </select>
          </label>
          <label>
            Special instructions
            <textarea name="notes" />
          </label>
          <label>
            Additional requirements
            <textarea name="extraReq" />
          </label>
          <button className="btn btn-primary" type="submit">
            <span>Review order</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>

        <div id="review" hidden={!reviewStep}>
          <pre id="preview">{reviewMessage}</pre>
          <p>
            Your order is not confirmed or paid until we receive and verify it.
            Payment: Cash on Delivery.
          </p>
          <div className="review-actions">
            <button
              type="button"
              id="back"
              className="btn"
              onClick={() => setReviewStep(false)}
            >
              Edit details
            </button>
            <a
              id="send"
              className="btn btn-primary"
              href={reviewWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (pendingOrderPayload) {
                  fetch("/api/orders", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(pendingOrderPayload),
                    keepalive: true,
                  })
                    .then(() => setOrdersRefreshKey((k) => k + 1))
                    .catch(() => {
                      // WhatsApp order still proceeds even if DB save fails
                    });
                }
                showToast(
                  "Order saved! Press Send in WhatsApp to confirm.",
                  "checkout",
                );
              }}
            >
              Confirm order on WhatsApp
            </a>
          </div>
        </div>
        {toastInDialog === "checkout" ? toastElement : null}
      </dialog>

      <CustomerAccountModal
        open={accountOpen}
        customer={customer}
        refreshKey={ordersRefreshKey}
        onClose={() => setAccountOpen(false)}
        onAuthChange={(next) => {
          setCustomer(next);
          if (next) setOrdersRefreshKey((k) => k + 1);
        }}
        onReorder={(items) => {
          items.forEach((item) => {
            setQty(item.slug, (cart[item.slug] || 0) + item.quantity);
          });
          showToast("Added previous order to your bag!");
          cartDialogRef.current?.showModal();
        }}
        onGoToMenu={() => {
          document.querySelector("#menu")?.scrollIntoView({ behavior: "smooth" });
        }}
      />
    </div>
  );
}
