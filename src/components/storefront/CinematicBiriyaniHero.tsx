"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";
import { RicePourCanvas } from "./RicePourCanvas";

interface CinematicBiriyaniHeroProps {
  settings: PublicSiteSettings;
  primaryDish: PublicMenuItem | undefined;
  closingFormatted: string;
}

const STEAM_BOX = {
  left: "51.5%",
  top: "4%",
  width: "30%",
  height: "46%",
};

const RICE_BOX = {
  left: "45.461%",
  top: "34.524%",
  width: "45.387%",
  height: "44.312%",
};

const CHICKEN_BOX = {
  left: "53.051%",
  top: "35.317%",
  width: "31.548%",
  height: "38.757%",
};

const GARNISH_DROPS = [
  {
    id: "g1",
    src: "/assets/images/hero-dark-drop-garnish-1.png",
    left: "48.363%",
    top: "40.344%",
    width: "13.914%",
    height: "25.529%",
    delay: "1860ms",
    tilt: "-14deg",
  },
  {
    id: "g2",
    src: "/assets/images/hero-dark-drop-garnish-2.png",
    left: "64.286%",
    top: "58.995%",
    width: "17.039%",
    height: "18.386%",
    delay: "1960ms",
    tilt: "12deg",
  },
  {
    id: "g3",
    src: "/assets/images/hero-dark-drop-garnish-3.png",
    left: "60.863%",
    top: "35.847%",
    width: "10.565%",
    height: "10.45%",
    delay: "2060ms",
    tilt: "-10deg",
  },
  {
    id: "g4",
    src: "/assets/images/hero-dark-drop-garnish-4.png",
    left: "77.53%",
    top: "39.286%",
    width: "8.482%",
    height: "10.979%",
    delay: "2160ms",
    tilt: "13deg",
  },
  {
    id: "g5",
    src: "/assets/images/hero-dark-drop-garnish-5.png",
    left: "81.399%",
    top: "60.053%",
    width: "4.985%",
    height: "7.804%",
    delay: "2260ms",
    tilt: "-15deg",
  },
  {
    id: "g6",
    src: "/assets/images/hero-dark-drop-garnish-6.png",
    left: "84.524%",
    top: "51.323%",
    width: "5.729%",
    height: "9.524%",
    delay: "2360ms",
    tilt: "11deg",
  },
] as const;

// 6 tall layered organic curling steam wisps running continuously full-time
const STEAM_WISPS = [
  { id: 1, left: "8%", width: "36%", delay: "-0.6s", duration: "4.2s" },
  { id: 2, left: "24%", width: "42%", delay: "-1.9s", duration: "5.1s" },
  { id: 3, left: "40%", width: "46%", delay: "-3.1s", duration: "4.7s" },
  { id: 4, left: "56%", width: "38%", delay: "-4.2s", duration: "5.5s" },
  { id: 5, left: "18%", width: "40%", delay: "-2.7s", duration: "6.0s" },
  { id: 6, left: "48%", width: "34%", delay: "-4.8s", duration: "4.9s" },
] as const;

const CORE_PRELOAD_SRCS = [
  "/assets/images/hero-seq-1-bowl.jpg",
  "/assets/images/hero-dark-drop-rice.png",
  "/assets/images/hero-dark-drop-chicken-drum.png",
  "/assets/images/hero-dark-drop-chicken-side.png",
  "/assets/images/hero-biriyani-dark.jpg",
] as const;

export function CinematicBiriyaniHero({
  settings,
  primaryDish,
  closingFormatted,
}: CinematicBiriyaniHeroProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let cancelled = false;
    const start = () => {
      if (!cancelled) setReady(true);
    };

    const safetyTimer = setTimeout(start, 350);

    const decodeAll = CORE_PRELOAD_SRCS.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new window.Image();
          img.src = src;
          if (typeof img.decode === "function") {
            img.decode().then(resolve).catch(resolve);
          } else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        }),
    );

    Promise.all(decodeAll).then(() => {
      clearTimeout(safetyTimer);
      requestAnimationFrame(start);
    });

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, []);

  const scrollToMenu = () => {
    document.querySelector("#menu")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className={`cine-hero${ready ? " is-playing" : ""}`}
      aria-label={`${settings.businessName} featured dish`}
    >
      {/* Unified 16:9 container-query cover scene: every layer stays mounted & GPU-synced */}
      <div className="cine-media">
        <div className="cine-scene">
          {/* z-index 1: Empty bowl base */}
          <img
            className="cine-frame frame-bowl"
            src="/assets/images/hero-seq-1-bowl.jpg"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
          />

          {/* z-index 2: Organic radial bloom + 540 tapered rice grains rendered on top so bouncing grains stay crisp until fade-out */}
          <img
            className="cine-drop-rice-bloom"
            src="/assets/images/hero-dark-drop-rice.png"
            alt=""
            aria-hidden="true"
            style={RICE_BOX}
          />

          <img
            className="cine-frame frame-rice"
            src="/assets/images/hero-seq-2-rice.jpg"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
          />

          <RicePourCanvas playing={ready} />

          {/* z-index 3: Chicken Piece 2 (side thigh, tucks seamlessly BEHIND the drumstick) */}
          <span
            className="cine-impact-glow glow-side"
            aria-hidden="true"
            style={{
              left: `calc(${CHICKEN_BOX.left} + ${CHICKEN_BOX.width} * 0.72)`,
              top: `calc(${CHICKEN_BOX.top} + ${CHICKEN_BOX.height} * 0.62)`,
            }}
          />
          <img
            className="cine-drop-chicken-side"
            src="/assets/images/hero-dark-drop-chicken-side.png"
            alt=""
            aria-hidden="true"
            style={CHICKEN_BOX}
          />

          {/* z-index 4: Chicken Piece 1 (100% whole uncut hero drumstick drops FIRST in front) */}
          <span
            className="cine-impact-glow glow-drum"
            aria-hidden="true"
            style={{
              left: `calc(${CHICKEN_BOX.left} + ${CHICKEN_BOX.width} * 0.36)`,
              top: `calc(${CHICKEN_BOX.top} + ${CHICKEN_BOX.height} * 0.62)`,
            }}
          />
          <img
            className="cine-drop-chicken-drum"
            src="/assets/images/hero-dark-drop-chicken-drum.png"
            alt=""
            aria-hidden="true"
            style={CHICKEN_BOX}
          />

          <img
            className="cine-frame frame-chicken"
            src="/assets/images/hero-seq-3-chicken.jpg"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
          />

          {/* z-index 5: Dark-lit mint, cashews, cardamom & star anise flutter from high above */}
          <div className="cine-garnish-layer" aria-hidden="true">
            {GARNISH_DROPS.map((item) => (
              <img
                key={item.id}
                src={item.src}
                alt=""
                className="cine-drop-garnish-exact"
                style={
                  {
                    left: item.left,
                    top: item.top,
                    width: item.width,
                    height: item.height,
                    animationDelay: item.delay,
                    "--drop-tilt": item.tilt,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* z-index 6: Steam-cleaned master final photo crossfades smoothly on top */}
          <img
            className="cine-frame frame-final"
            src="/assets/images/hero-biriyani-dark.jpg"
            alt="Chankile Biriyani — steaming Special Kerala Chicken Biriyani served with onion raita and curry"
            fetchPriority="high"
          />

          {/* z-index 7: Idle living glaze sheen & counter-phased moving shade strictly over the chicken */}
          <div
            className="cine-chicken-fx"
            aria-hidden="true"
            style={CHICKEN_BOX}
          >
            <span className="cine-chicken-shade" />
            <span className="cine-chicken-sheen" />
          </div>

          {/* z-index 8: Rich full-time continuous 6-wisp curling steam rising above the bowl */}
          <div
            className="cine-steam-live"
            style={STEAM_BOX}
            aria-hidden="true"
          >
            {STEAM_WISPS.map((w) => (
              <span
                key={w.id}
                style={{
                  left: w.left,
                  width: w.width,
                  animationDelay: w.delay,
                  animationDuration: w.duration,
                }}
              />
            ))}
          </div>
        </div>

        <div className="cine-spotlight" aria-hidden="true" />
      </div>

      {/* Left editorial copy column — rich, full, commanding (no inline buy widget) */}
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
          {primaryDish?.nameMl || "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി"} · Authentic Kerala
          taste
        </p>

        <div className="cine-cta-row">
          <a className="cine-cta-primary" href="#menu">
            <span>Explore Menu</span>
            <ArrowRight size={17} aria-hidden="true" />
          </a>
          <a className="cine-cta-outline" href="#party">
            Party &amp; Bulk Orders
          </a>
        </div>

        <p className="cine-hours-pill">
          <span className="cine-hours-dot" aria-hidden="true" />
          <Clock size={14} aria-hidden="true" />
          <span>Freshly cooked daily · Open till {closingFormatted}</span>
        </p>

        <ul className="cine-highlights" aria-label="Kitchen highlights">
          <li>
            <Flame size={15} aria-hidden="true" />
            <span>100% Fresh Daily</span>
          </li>
          <li>
            <UtensilsCrossed size={15} aria-hidden="true" />
            <span>Home Delivery &amp; Pickup</span>
          </li>
          <li>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>Raita &amp; Curry Included</span>
          </li>
        </ul>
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
