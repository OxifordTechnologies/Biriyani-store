"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildWhatsAppUrl,
  formatINR,
  formatTime12h,
  generateOrderCode,
  validIndianPhone,
} from "@/lib/format";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";
import "@/styles/classic-storefront.css";

const LEGACY_CART_KEY = "ksb-cart";

interface ClassicStorefrontProps {
  settings: PublicSiteSettings;
  menu: PublicMenuItem[];
  orderingOpen: boolean;
}

const GALLERY_PHOTOS = [
  {
    src: "/assets/images/biriyani.jpg",
    alt: "Chankile Biriyani — chicken biriyani served with raita and curry",
    aria: "View a serving of chicken biriyani",
  },
  {
    src: "/assets/images/closeup.jpg",
    alt: "Chankile Biriyani — close-up of spiced chicken and fragrant biriyani rice",
    aria: "View chicken biriyani close-up",
  },
  {
    src: "/assets/images/plate.webp",
    alt: "Chankile Biriyani — plate of Kerala-style chicken biriyani",
    aria: "View a plate of chicken biriyani",
  },
  {
    src: "/assets/images/serving.jpg",
    alt: "Chankile Biriyani — freshly served chicken biriyani",
    aria: "View freshly served biriyani",
  },
];

const todayYmd = () => new Date().toLocaleDateString("en-CA");

function renderHeroHeading(heading: string) {
  const normalized = heading.trim();
  if (normalized === "A little more joy in every bite.") {
    return (
      <>
        A little more <em>joy</em> in every bite.
      </>
    );
  }
  return normalized;
}

export function ClassicStorefront({
  settings,
  menu,
  orderingOpen,
}: ClassicStorefrontProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cartDialogRef = useRef<HTMLDialogElement>(null);
  const checkoutDialogRef = useRef<HTMLDialogElement>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [cardQty, setCardQty] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [navOpen, setNavOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastOpen, setToastOpen] = useState(false);
  const [toastInDialog, setToastInDialog] = useState<
    "body" | "cart" | "checkout"
  >("body");

  const [lightboxImg, setLightboxImg] = useState<{ src: string; alt: string }>({
    src: "",
    alt: "",
  });

  // Checkout state
  const [orderType, setOrderType] = useState<"Home Delivery" | "Pickup">(
    "Home Delivery",
  );
  const [reviewStep, setReviewStep] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewWaUrl, setReviewWaUrl] = useState("");
  const [minDate, setMinDate] = useState("");

  const showToast = (msg: string, target: "body" | "cart" | "checkout" = "body") => {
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

  // Scroll progress bar & back-to-top button (matches original app.js)
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? (window.scrollY / max) * 100 : 0);
      setShowTop(window.scrollY >= 600);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll reveal (matches original effects.js)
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
    const chosenType =
      d.type === "Pickup" ? "Pickup" : "Home Delivery";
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
        (i) => `${i.nameEn}: ${i.qty} × ${formatINR(i.unitPrice)} = ${formatINR(i.line)}`,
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

  const toastElement = (
    <div id="toast" role="status" aria-live="polite" className={toastOpen ? "show" : ""}>
      {toastMsg}
    </div>
  );

  return (
    <div className="classic-storefront" ref={rootRef}>
      <div className="bg" aria-hidden="true" />
      <div id="progress" style={{ width: `${progress}%` }} aria-hidden="true" />

      <header className="site-header">
        <a className="logo" href="#home" aria-label="Chankile Biriyani home">
          <img src={settings.logoUrl || "/assets/images/logo.webp"} alt="" />
          <span>
            <b>Chankile</b>
            <small>Kerala biriyani</small>
          </span>
        </a>
        <nav
          id="links"
          className={navOpen ? "open" : undefined}
          aria-label="Main navigation"
          onClick={() => setNavOpen(false)}
        >
          <a href="#menu">Our menu</a>
          <a href="#about">Our story</a>
          <a href="#gallery">Gallery</a>
          <a href="#party">Celebrations</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="cart-button"
            onClick={() => cartDialogRef.current?.showModal()}
            aria-label="Open shopping cart"
          >
            <span aria-hidden="true">Bag</span>
            <b id="count">{cartCount}</b>
            <span className="sr"> items in cart</span>
          </button>
          <a className="btn btn-primary header-order" href="#menu">
            Order now <span aria-hidden="true">↗</span>
          </a>
        </div>
        <button
          type="button"
          id="burger"
          aria-label={navOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((o) => !o)}
        >
          ☰
        </button>
      </header>

      <main>
        <section id="home" className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> Chankile Biriyani · Made with heart in Kerala
            </p>
            <h1>{renderHeroHeading(settings.heroHeading)}</h1>
            <p className="hero-intro">{settings.heroSubheading}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#menu">
                Explore our menu <span aria-hidden="true">→</span>
              </a>
              <a className="text-link" href="#about">
                Get to know us <span aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="hours-note">
              Please note: We close at {closingFormatted}, so place your order
              before then.
            </p>
            {!orderingOpen ? (
              <p className="pause-banner" role="alert">
                {settings.maintenanceMode
                  ? "We are briefly updating the site. Please call or WhatsApp us to order."
                  : settings.pauseReason ||
                    "Ordering is temporarily paused — sold out for today."}
              </p>
            ) : null}
            <div className="hero-note">
              <span className="note-icon" aria-hidden="true">
                ✦
              </span>
              <p>
                <b>Special chicken biriyani</b>
                <br />
                Freshly prepared, from ₹120
              </p>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-photo">
              <img
                src="/assets/images/closeup.jpg"
                alt="Chankile Biriyani — generous serving of authentic Kerala-style chicken biriyani"
                fetchPriority="high"
              />
              <div className="photo-caption">
                <span>Our signature plate</span>
                <b>Full of flavour. Made to share.</b>
              </div>
            </div>
            <div className="founder-card">
              <img
                src="/assets/images/owner-cutout.png"
                alt="Illustrated portrait of the Chankile Biriyani founder"
                fetchPriority="low"
              />
              <p>
                <span>Meet the founder</span>
                <b>Made with heart</b>
              </p>
            </div>
            <div className="price-stamp">
              <small>Starting at</small>
              <b>₹120</b>
              <span>per plate</span>
            </div>
            <div className="hero-leaf leaf-one" aria-hidden="true">
              ✳
            </div>
            <div className="hero-leaf leaf-two" aria-hidden="true">
              ✦
            </div>
          </div>
        </section>

        <div className="promise-bar" lang="ml">
          <span>പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ്</span>
          <i aria-hidden="true">✳</i>
          <span>Home delivery available</span>
          <i aria-hidden="true">✳</i>
          <span>Special chicken biriyani ₹120</span>
        </div>

        <section id="menu" className="content-section menu-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Good food, no fuss</p>
              <h2>A menu worth gathering for.</h2>
            </div>
            <p>Find your favourite, then let us bring the flavour to you.</p>
          </div>
          <div className="menu-tools">
            <label className="search-wrap">
              <span aria-hidden="true">⌕</span>
              <input
                id="search"
                type="search"
                placeholder="Find a dish"
                aria-label="Search dishes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="select-wrap">
              <span className="sr">Filter by category</span>
              <select
                id="category"
                aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div id="menuList" className="grid menu-grid">
            {filteredMenu.length ? (
              filteredMenu.map((p) => {
                const q = cardQty[p.slug] ?? 1;
                const unitPrice = p.offerPrice ?? p.price;
                const disabled = !orderingOpen || !p.isAvailable;
                const step = (n: number) =>
                  setCardQty((prev) => ({
                    ...prev,
                    [p.slug]: Math.max(1, Math.min(99, (prev[p.slug] ?? 1) + n)),
                  }));

                return (
                  <article key={p.slug} className="card">
                    <div className="photo">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.nameEn}
                          loading="lazy"
                        />
                      ) : null}
                    </div>
                    {p.badge ? <strong className="badge">{p.badge}</strong> : null}
                    <h3>{p.nameEn}</h3>
                    {p.nameMl ? <p className="name-ml">{p.nameMl}</p> : null}
                    <p className="desc">{p.description}</p>
                    <p className="price">{formatINR(unitPrice)} per plate</p>
                    <div className="row">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => step(-1)}
                      >
                        −
                      </button>
                      <output>{q}</output>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => step(1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="gold"
                        disabled={disabled}
                        onClick={() => {
                          setQty(p.slug, (cart[p.slug] || 0) + q);
                          showToast(`Added ${q} × ${p.nameEn}`);
                        }}
                      >
                        {!p.isAvailable
                          ? "Sold out"
                          : !orderingOpen
                            ? "Paused"
                            : "Add to cart"}
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <p>No dishes match. Clear the search to see the menu.</p>
            )}
          </div>
          <p className="menu-footnote">
            Have a question or need a larger order?{" "}
            <a href="#contact">Talk to us</a>.
          </p>
        </section>

        <section className="quality-strip" aria-label="Our promises">
          <div>
            <span className="quality-icon" aria-hidden="true">
              ⌂
            </span>
            <p>
              <b>Kerala at heart</b>
              <small>Familiar, soulful flavours</small>
            </p>
          </div>
          <div>
            <span className="quality-icon" aria-hidden="true">
              ✳
            </span>
            <p>
              <b>Freshly prepared</b>
              <small>Made with care for every order</small>
            </p>
          </div>
          <div>
            <span className="quality-icon" aria-hidden="true">
              ♡
            </span>
            <p>
              <b>Made for sharing</b>
              <small>Bring a little joy to the table</small>
            </p>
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
              <b>With a whole lot of heart.</b>
            </div>
          </div>
          <div className="story-copy">
            <p className="eyebrow">A taste that feels like home</p>
            <h2>Good biriyani is always better together.</h2>
            <p>
              At Chankile Biriyani, we believe the best meals are the ones shared.
              We bring together fragrant rice, warming spices and the flavours we
              grew up loving to make every plate feel special.
            </p>
            <p>
              Whether it is a quiet meal at home or a table full of family, there is
              always room for one more.
            </p>
            <a className="text-link" href="#party">
              Make it a celebration <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>

        <section id="gallery" className="content-section gallery-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A feast for the eyes</p>
              <h2>From our kitchen to your table.</h2>
            </div>
            <p>Good food deserves a closer look. Tap a photo to take a peek.</p>
          </div>
          <div className="gallery">
            {GALLERY_PHOTOS.map((photo) => (
              <button
                key={photo.src}
                type="button"
                className="photo"
                aria-label={photo.aria}
                onClick={() => {
                  setLightboxImg({ src: photo.src, alt: photo.alt });
                  lightboxRef.current?.showModal();
                }}
              >
                <img src={photo.src} alt={photo.alt} loading="lazy" />
              </button>
            ))}
          </div>
        </section>

        <section className="content-section order-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Easy as one, two, three</p>
              <h2>Your next favourite meal is close.</h2>
            </div>
          </div>
          <ol className="steps-grid">
            <li>
              <span>01</span>
              <div>
                <h3>Choose your favourites</h3>
                <p>Browse the menu and add a plate (or a few) to your bag.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Share your details</h3>
                <p>Tell us where and when you would like your order.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Confirm on WhatsApp</h3>
                <p>We will confirm availability and the final amount with you.</p>
              </div>
            </li>
          </ol>
        </section>

        <section id="party" className="party-section">
          <div className="party-intro">
            <p className="eyebrow">The more, the merrier</p>
            <h2>Make room for one more at the table.</h2>
            <p>
              Birthdays, family get-togethers or just because. Tell us a little
              about your occasion and we will help you plan the food.
            </p>
            <div className="party-aside">
              <span aria-hidden="true">✦</span>
              <p>
                <b>Planning for a crowd?</b>
                <br />
                Share your guest count and we will take it from there.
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
              Enquire about a party order <span aria-hidden="true">→</span>
            </button>
            <small>We will confirm availability and pricing with you directly.</small>
          </form>
        </section>

        <section className="reviews-section">
          <p className="eyebrow">Kind words</p>
          <h2>Good food makes good memories.</h2>
          <p>
            We are always happy to hear from you. Enjoyed your meal?{" "}
            <a
              href={`https://wa.me/${settings.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Send us a note on WhatsApp
            </a>
            .
          </p>
        </section>

        <section id="contact" className="content-section contact-section">
          <div className="contact-copy">
            <p className="eyebrow">We are just a message away</p>
            <h2>Let’s get something delicious started.</h2>
            <p>
              Questions about the menu, delivery or a gathering? Get in touch and
              we will be glad to help.
            </p>
            <div className="contact-links">
              <a href={`tel:${phoneDigits}`}>
                <span aria-hidden="true">↗</span>
                <small>Call us</small>
                <b>{settings.phone}</b>
              </a>
              <a
                href={`https://wa.me/${settings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span aria-hidden="true">↗</span>
                <small>WhatsApp</small>
                <b>+{settings.whatsappNumber.replace(/^91/, "91 ")}</b>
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
                Send on WhatsApp <span aria-hidden="true">→</span>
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
        <p>Kerala flavours. Made to be shared.</p>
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
          <a href="#home">Back to top ↑</a>
        </div>
      </footer>

      <div className={`float${cartCount > 0 ? " float-lifted" : ""}`}>
        <button
          type="button"
          id="top"
          hidden={!showTop}
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          ↑
        </button>
        <a
          className="call"
          href={`tel:${phoneDigits}`}
          aria-label={`Call ${settings.phone}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M5.2 3.8h3.1l1.4 4.1-1.9 1.4a15.4 15.4 0 0 0 6.9 6.9l1.4-1.9 4.1 1.4v3.1c0 1.1-.9 2-2 2A15.2 15.2 0 0 1 3.2 5.8c0-1.1.9-2 2-2z" />
          </svg>
        </a>
        <a
          className="whatsapp"
          href={`https://wa.me/${settings.whatsappNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp +${settings.whatsappNumber}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M20.2 11.6a8.1 8.1 0 0 1-11.9 7.1L4 20l1.3-4.1a8.1 8.1 0 1 1 14.9-4.3z" />
            <path d="M8.2 8.3c.2-.4.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.3.1.5-.1.7l-.5.6c-.2.2-.2.4-.1.6.5 1 1.3 1.7 2.3 2.2.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.6c0 .3-.2.6-.5.7-.7.3-1.5.3-2.3.1-1.2-.3-2.5-1.1-3.6-2.1-1.1-1.1-1.8-2.3-2.1-3.5-.2-.7-.2-1.3.1-1.8z" />
          </svg>
        </a>
      </div>

      {cartCount > 0 ? (
        <div className="mobile-bag-bar" role="region" aria-label="Shopping bag summary">
          <div>
            <b>
              {cartCount} {cartCount === 1 ? "item" : "items"}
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
                  <b>{i.nameEn}</b>
                  <p>
                    {formatINR(i.unitPrice)} × {i.qty} = {formatINR(i.line)}
                  </p>
                  <div className="row">
                    <button
                      type="button"
                      onClick={() => setQty(i.slug, i.qty - 1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => setQty(i.slug, i.qty + 1)}
                    >
                      +
                    </button>
                    <button type="button" onClick={() => setQty(i.slug, 0)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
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
              <p className="row between">
                <span>Total</span>
                <b>{totalLabel(cartTotals)}</b>
              </p>
            </>
          ) : (
            <p>Your cart is empty. Add a plate of biriyani to get started.</p>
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
          Continue to checkout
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
        <form
          id="orderForm"
          noValidate
          hidden={reviewStep}
          onSubmit={handleOrderSubmit}
        >
          <label>
            Full name
            <input name="name" type="text" autoComplete="name" required />
          </label>
          <label>
            Mobile number
            <input name="mobile" type="tel" autoComplete="tel" required />
          </label>
          <label>
            WhatsApp number
            <input name="wa" type="tel" required />
          </label>
          <label>
            Email (optional)
            <input name="email" type="email" autoComplete="email" />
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
              <input name="street" type="text" required />
            </label>
            <label>
              Town
              <input name="town" type="text" required />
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
            Review order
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
              onClick={() =>
                showToast(
                  "Press Send in WhatsApp. The order is confirmed only when we reply.",
                  "checkout",
                )
              }
            >
              Confirm order on WhatsApp
            </a>
          </div>
        </div>
        {toastInDialog === "checkout" ? toastElement : null}
      </dialog>

      <dialog id="lightbox" className="lightbox" ref={lightboxRef}>
        <button
          type="button"
          className="dialog-close"
          onClick={() => lightboxRef.current?.close()}
        >
          Close
        </button>
        {lightboxImg.src ? (
          <img id="big" src={lightboxImg.src} alt={lightboxImg.alt} />
        ) : null}
      </dialog>
    </div>
  );
}
