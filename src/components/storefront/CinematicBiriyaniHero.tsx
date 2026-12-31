"use client";

import { useEffect, useState } from "react";
import { Minus, Plus, RotateCcw, Sparkles } from "lucide-react";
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

const RICE_GRAINS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: 14 + ((i * 37) % 72),
  delay: (i % 8) * 55,
  duration: 420 + (i % 5) * 65,
  rotate: -35 + ((i * 19) % 70),
  tint: i % 4 === 0 ? "#f4c44e" : i % 3 === 0 ? "#ffe39a" : "#fff7e2",
}));

const GARNISH_DROPS = [
  {
    id: "mint-1",
    src: "/assets/images/hero-piece-mint.png",
    cls: "g-mint-1",
    delay: 0,
  },
  {
    id: "cashew-1",
    src: "/assets/images/hero-piece-cashew.png",
    cls: "g-cashew-1",
    delay: 110,
  },
  {
    id: "anise-1",
    src: "/assets/images/hero-piece-anise.png",
    cls: "g-anise-1",
    delay: 200,
  },
  {
    id: "mint-2",
    src: "/assets/images/hero-piece-mint.png",
    cls: "g-mint-2",
    delay: 290,
  },
  {
    id: "cashew-2",
    src: "/assets/images/hero-piece-cashew.png",
    cls: "g-cashew-2",
    delay: 370,
  },
];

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
  // 0 = SSR base (copy & final photo visible immediately), 1..5 = 5-stage assembly
  const [stage, setStage] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [playKey, setPlayKey] = useState(0);

  const unitPrice = primaryDish
    ? (primaryDish.offerPrice ?? primaryDish.price)
    : startingPrice;
  const hasDiscount = Boolean(
    primaryDish &&
      primaryDish.offerPrice !== null &&
      primaryDish.offerPrice < primaryDish.price,
  );
  const disabled =
    !orderingOpen || (primaryDish ? !primaryDish.isAvailable : false);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setStage(5);
      return;
    }

    setStage(0);
    const timers = [
      setTimeout(() => setStage(1), 60),
      setTimeout(() => setStage(2), 540),
      setTimeout(() => setStage(3), 1180),
      setTimeout(() => setStage(4), 1820),
      setTimeout(() => setStage(5), 2400),
    ];
    return () => timers.forEach(clearTimeout);
  }, [playKey]);

  const scrollToMenu = () => {
    document.querySelector("#menu")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className={`cine-hero stage-${stage}${stage >= 5 ? " is-shown" : ""}`}
      aria-label={`${settings.businessName} featured dish`}
    >
      {/* Multi-stage pixel-locked dish assembly layers */}
      <div className="cine-media" key={playKey}>
        <img
          className={`cine-frame frame-bowl${stage >= 1 ? " active" : ""}`}
          src="/assets/images/hero-seq-1-bowl.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
        />
        <img
          className={`cine-frame frame-rice${stage >= 2 ? " active" : ""}`}
          src="/assets/images/hero-seq-2-rice.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
        />
        <img
          className={`cine-frame frame-chicken${stage >= 3 ? " active" : ""}`}
          src="/assets/images/hero-seq-3-chicken.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
        />
        <img
          className={`cine-frame frame-final${stage === 0 || stage >= 4 ? " active" : ""}`}
          src="/assets/images/hero-biriyani-dark.jpg"
          alt="Chankile Biriyani — steaming Special Kerala Chicken Biriyani served with onion raita and curry"
          fetchPriority="high"
        />

        {/* Animated falling ingredients overlay */}
        <div className="cine-fx-stage" aria-hidden="true">
          {stage === 2 ? (
            <div className="cine-rice-shower">
              {RICE_GRAINS.map((g) => (
                <span
                  key={g.id}
                  style={{
                    left: `${g.left}%`,
                    backgroundColor: g.tint,
                    animationDelay: `${g.delay}ms`,
                    animationDuration: `${g.duration}ms`,
                    transform: `rotate(${g.rotate}deg)`,
                  }}
                />
              ))}
            </div>
          ) : null}

          {stage === 3 ? (
            <>
              <img
                className="cine-drop-chicken"
                src="/assets/images/hero-piece-chicken.png"
                alt=""
              />
              <span className="cine-impact-glow" />
            </>
          ) : null}

          {stage >= 4 && stage <= 5 ? (
            <div className={`cine-garnish-rain${stage >= 5 ? " settled" : ""}`}>
              {GARNISH_DROPS.map((item) => (
                <img
                  key={item.id}
                  src={item.src}
                  alt=""
                  className={`cine-drop-garnish ${item.cls}`}
                  style={{ animationDelay: `${item.delay}ms` }}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="cine-spotlight" aria-hidden="true" />
        <div className="cine-steam" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>

      {/* Left editorial copy column (reveals cleanly after assembly completes) */}
      <div className="cine-copy">
        <p className="cine-eyebrow">
          <Sparkles size={13} aria-hidden="true" />
          <span>Chankile Biriyani · Kerala’s One-Dish Kitchen</span>
        </p>
        <h1 className="cine-title">
          One dish. Pure <em>Kerala</em> Chicken Biriyani.
        </h1>
        <p className="cine-desc">
          We make just one thing — authentic Kerala-style Special Chicken
          Biriyani — cooked fresh every day with fragrant rice, slow-cooked
          spiced chicken, onion raita &amp; curry.
        </p>
        <p className="cine-ml" lang="ml">
          {primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} · Fresh daily till{" "}
          {closingFormatted}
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
          <div className="cine-step" aria-label="Select plate quantity">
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

        <button
          type="button"
          className="cine-replay"
          onClick={() => setPlayKey((k) => k + 1)}
          aria-label="Replay dish animation"
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Replay animation</span>
        </button>
      </div>

      <button
        type="button"
        className="cine-chev"
        aria-label="Scroll to order section"
        onClick={scrollToMenu}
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
