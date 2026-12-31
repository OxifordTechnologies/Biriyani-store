"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";

interface CinematicBiriyaniHeroProps {
  settings: PublicSiteSettings;
  primaryDish: PublicMenuItem | undefined;
  startingPrice: number;
  orderingOpen: boolean;
  closingFormatted: string;
  qty: number;
  onChangeQty: (next: number) => void;
  onAddToOrder: (plates: number) => void;
}

const TAB_LABELS = ["CHICKEN BIRIYANI", "FAMILY PACK", "PARTY ORDERS"] as const;
const SPICE_OPTIONS = ["Normal", "Spicy", "Extra Spicy"] as const;

export function CinematicBiriyaniHero({
  settings,
  primaryDish,
  startingPrice,
  orderingOpen,
  closingFormatted,
  qty,
  onChangeQty,
  onAddToOrder,
}: CinematicBiriyaniHeroProps) {
  const [activeTab, setActiveTab] = useState<0 | 1 | 2>(0);
  const [partySpice, setPartySpice] =
    useState<(typeof SPICE_OPTIONS)[number]>("Normal");
  const [mediaReady, setMediaReady] = useState(false);
  const [copyShown, setCopyShown] = useState(false);
  const [lineStyle, setLineStyle] = useState({ width: 0, left: 0 });

  const tabsRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const unitPrice = primaryDish
    ? (primaryDish.offerPrice ?? primaryDish.price)
    : startingPrice;
  const hasDiscount = Boolean(
    primaryDish &&
      primaryDish.offerPrice !== null &&
      primaryDish.offerPrice < primaryDish.price,
  );
  const disabled = !orderingOpen || (primaryDish ? !primaryDish.isAvailable : false);

  // Slide burnished-gold underline under the active tab
  useEffect(() => {
    const placeLine = () => {
      const btn = tabBtnRefs.current[activeTab];
      const container = tabsRef.current;
      if (!btn || !container) return;
      const r = btn.getBoundingClientRect();
      const p = container.getBoundingClientRect();
      setLineStyle({ width: r.width, left: r.left - p.left });
    };
    placeLine();
    window.addEventListener("resize", placeLine);
    if (document.fonts?.ready) {
      document.fonts.ready.then(placeLine).catch(() => {});
    }
    return () => window.removeEventListener("resize", placeLine);
  }, [activeTab]);

  // Failsafe so the hero always reveals even if onLoad fires before hydration
  useEffect(() => {
    const t = setTimeout(() => setMediaReady(true), 250);
    return () => clearTimeout(t);
  }, []);

  // Staggered editorial copy reveal after dramatic plate arrival
  useEffect(() => {
    if (!mediaReady) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setCopyShown(true);
      return;
    }
    const t = setTimeout(() => setCopyShown(true), 520);
    return () => clearTimeout(t);
  }, [mediaReady]);

  const scrollToSection = (selector: string) => {
    document.querySelector(selector)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className={`cine-hero${mediaReady ? " is-built" : ""}${copyShown ? " is-shown" : ""}`}
      aria-label={`${settings.businessName} featured dish`}
    >
      <div className="cine-media">
        <img
          className={`cine-photo tab-${activeTab}`}
          src="/assets/images/hero-biriyani-dark.jpg"
          alt="Chankile Biriyani — steaming Special Kerala Chicken Biriyani served with onion raita and curry"
          fetchPriority="high"
          onLoad={() => setMediaReady(true)}
        />
        <div className="cine-spotlight" aria-hidden="true" />
        <div className="cine-steam" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div
        className="cine-tabs"
        ref={tabsRef}
        role="tablist"
        aria-label="Featured options"
      >
        {TAB_LABELS.map((label, idx) => (
          <div className="cine-tab-item" key={label}>
            {idx > 0 ? <i aria-hidden="true" /> : null}
            <button
              ref={(el) => {
                tabBtnRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === idx}
              className={activeTab === idx ? "on" : undefined}
              onClick={() => setActiveTab(idx as 0 | 1 | 2)}
            >
              {label}
            </button>
          </div>
        ))}
        <span
          className="cine-tabs-line"
          style={{
            width: `${lineStyle.width}px`,
            transform: `translateX(${lineStyle.left}px)`,
          }}
          aria-hidden="true"
        />
      </div>

      <div className="cine-copy" key={activeTab}>
        {activeTab === 0 ? (
          <>
            <h1 className="cine-title">
              Special
              <br />
              Chicken Biriyani
            </h1>
            <p className="cine-desc">
              Fragrant Kerala rice. Slow-cooked spiced chicken. Onion raita &amp;
              curry.
            </p>
            <p className="cine-ml" lang="ml">
              {primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} · Fresh daily
              till {closingFormatted}
            </p>
            <p className="cine-price">
              {formatINR(unitPrice)}
              {hasDiscount && primaryDish ? (
                <s className="cine-strike">{formatINR(primaryDish.price)}</s>
              ) : null}
            </p>
            {!orderingOpen ? (
              <p className="cine-pause" role="alert">
                {settings.maintenanceMode
                  ? "Briefly updating — please call or WhatsApp to order."
                  : settings.pauseReason ||
                    "Ordering is temporarily paused — sold out for today."}
              </p>
            ) : null}
            <div className="cine-row">
              <div
                className="cine-step"
                aria-label="Select plate quantity"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => onChangeQty(Math.max(1, qty - 1))}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <output className="cine-qty">{qty}</output>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => onChangeQty(Math.min(99, qty + 1))}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                className="cine-add"
                disabled={disabled}
                onClick={() => onAddToOrder(qty)}
              >
                {primaryDish && !primaryDish.isAvailable
                  ? "Sold out"
                  : !orderingOpen
                    ? "Paused"
                    : "Add to order"}
              </button>
            </div>
          </>
        ) : activeTab === 1 ? (
          <>
            <h1 className="cine-title">
              The Family
              <br />
              Feast
            </h1>
            <p className="cine-desc">
              Four steaming plates. Cooling onion raita &amp; tangy Malabar
              curry.
            </p>
            <p className="cine-size">4 plates · Serves 4</p>
            <p className="cine-price">{formatINR(unitPrice * 4)}</p>
            <div className="cine-row solo">
              <button
                type="button"
                className="cine-add"
                disabled={disabled}
                onClick={() => onAddToOrder(4)}
              >
                {primaryDish && !primaryDish.isAvailable
                  ? "Sold out"
                  : !orderingOpen
                    ? "Paused"
                    : "Add 4 plates"}
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 className="cine-title">
              Celebration
              <br />
              Bulk Orders
            </h1>
            <p className="cine-desc">
              Weddings, birthdays &amp; office lunches. Freshly cooked on time.
            </p>
            <p className="cine-size">20 to 500+ plates · Custom spice</p>
            <div className="cine-opts" role="group" aria-label="Spice level">
              {SPICE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={partySpice === opt ? "on" : undefined}
                  onClick={() => setPartySpice(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <a
              href="#party"
              className="cine-add cine-add-link"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("#party");
              }}
            >
              Book party order
            </a>
          </>
        )}
      </div>

      <button
        type="button"
        className="cine-chev"
        aria-label="Scroll to order section"
        onClick={() => scrollToSection("#menu")}
      >
        <svg
          viewBox="0 0 34 20"
          fill="none"
          stroke="#efe3cf"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M2 2l15 15L32 2" />
        </svg>
      </button>
    </section>
  );
}
