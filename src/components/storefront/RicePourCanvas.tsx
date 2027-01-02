"use client";

import { useEffect, useRef } from "react";

interface RicePourCanvasProps {
  playing: boolean;
}

const CANVAS_W = 600;
const CANVAS_H = 580;
const GRAIN_COUNT = 540;
const FADE_START = 1.08;
const FADE_END = 1.38;

const GRAIN_PALETTE = [
  "#fff8ea", // pearly jasmine white
  "#fff4df", // warm steamed white
  "#f3e4c2", // ghee-kissed cream
  "#f8d472", // light saffron gold
  "#e8a832", // rich spiced amber
] as const;

interface Grain {
  tx: number;
  ty: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay: number;
  delay: number;
  len: number;
  wid: number;
  angle: number;
  spin: number;
  color: string;
  bounced: boolean;
  settled: boolean;
  bouncePeak: number;
}

// Deterministic mulberry32 PRNG for consistent, zero-hydration-flicker grain scatter
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGrains(): Grain[] {
  const rand = createRng(20270102);
  const cx = CANVAS_W * 0.5;
  const cy = CANVAS_H * 0.725;
  const rx = CANVAS_W * 0.435;
  const ry = CANVAS_H * 0.245;

  const grains: Grain[] = [];
  for (let i = 0; i < GRAIN_COUNT; i++) {
    // Uniform area distribution across the ENTIRE bowl mouth oval (never side-to-side!)
    const r = Math.sqrt(rand());
    const theta = rand() * Math.PI * 2;
    const rawX = Math.cos(theta) * r;
    const rawY = Math.sin(theta) * r;

    // Slight natural center mounding as rice piles into the vessel
    const moundLift = (1 - r * r) * 26;
    const tx = cx + rawX * rx;
    const ty = cy + rawY * ry - moundLift;

    const startX = tx + (rand() - 0.5) * 44;
    const startY = -20 - rand() * 96;
    const delay = 0.04 + rand() * 0.62;
    const ay = 2600 + rand() * 900;
    const initialVy = 190 + rand() * 220;
    const vx = (tx - startX) * 0.95;

    const colorPick = rand();
    const color =
      colorPick < 0.34
        ? GRAIN_PALETTE[0]
        : colorPick < 0.62
          ? GRAIN_PALETTE[1]
          : colorPick < 0.8
            ? GRAIN_PALETTE[2]
            : colorPick < 0.92
              ? GRAIN_PALETTE[3]
              : GRAIN_PALETTE[4];

    grains.push({
      tx,
      ty,
      x: startX,
      y: startY,
      vx,
      vy: initialVy,
      ay,
      delay,
      len: 8.5 + rand() * 4.5,
      wid: 2.5 + rand() * 1.1,
      angle: (rand() - 0.5) * Math.PI,
      spin: (rand() - 0.5) * 7.5,
      color,
      bounced: false,
      settled: false,
      bouncePeak: 0.19 + rand() * 0.08,
    });
  }

  // Sort back-to-front by landing Y for natural overlapping pile depth
  grains.sort((a, b) => a.ty - b.ty);
  return grains;
}

export function RicePourCanvas({ playing }: RicePourCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grains = buildGrains();
    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;

    // Gentle soft bottom curve clip matching the inside of the bowl rim
    const drawFrame = (now: number) => {
      if (!startTime) {
        startTime = now;
        lastTime = now;
      }
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      if (elapsed >= FADE_END) {
        return;
      }

      const globalAlpha =
        elapsed <= FADE_START
          ? 1
          : Math.max(0, 1 - (elapsed - FADE_START) / (FADE_END - FADE_START));

      ctx.save();
      ctx.globalAlpha = globalAlpha;

      // Clip bottom half softly to the bowl's inner curve so no grain spills outside the rim
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(CANVAS_W, 0);
      ctx.lineTo(CANVAS_W, CANVAS_H * 0.71);
      ctx.ellipse(
        CANVAS_W * 0.5,
        CANVAS_H * 0.715,
        CANVAS_W * 0.465,
        CANVAS_H * 0.275,
        0,
        0,
        Math.PI,
        false,
      );
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.clip();

      for (let i = 0; i < grains.length; i++) {
        const g = grains[i];
        if (elapsed < g.delay) continue;

        if (!g.settled) {
          g.vy += g.ay * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.angle += g.spin * dt;

          // Pull gently toward exact target x so every grain lands neatly on the bowl bed
          const xErr = g.tx - g.x;
          g.x += xErr * Math.min(1, dt * 6);

          if (g.y >= g.ty) {
            g.y = g.ty;
            if (!g.bounced) {
              g.bounced = true;
              g.vy = -g.vy * g.bouncePeak;
              g.vx = (g.tx - g.x) * 3.5;
              g.spin *= 0.35;
            } else {
              g.settled = true;
              g.x = g.tx;
              g.y = g.ty;
            }
          }
        }

        // Draw subtle contact shadow under grains near/on the rice bed
        const heightRatio = Math.max(0, Math.min(1, (g.ty - g.y) / 140));
        const alphaScale = elapsed - g.delay < 0.06 ? (elapsed - g.delay) / 0.06 : 1;

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.angle);
        if (alphaScale < 1) {
          ctx.globalAlpha = globalAlpha * alphaScale;
        }

        if (heightRatio < 0.45) {
          ctx.fillStyle = "rgba(18, 9, 4, 0.38)";
          ctx.beginPath();
          ctx.ellipse(
            0.8,
            1.6 + heightRatio * 3,
            g.len * 0.52,
            g.wid * 0.52,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }

        // Tapered elongated Kerala basmati/kaima rice grain shape
        const hl = g.len * 0.5;
        const hw = g.wid * 0.5;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.moveTo(-hl, 0);
        ctx.quadraticCurveTo(0, -hw * 1.35, hl, 0);
        ctx.quadraticCurveTo(0, hw * 1.35, -hl, 0);
        ctx.closePath();
        ctx.fill();

        // Subtle warm highlight stripe on top edge of grain for crisp photoreal sparkle
        ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-hl * 0.55, -hw * 0.25);
        ctx.quadraticCurveTo(0, -hw * 0.65, hl * 0.45, -hw * 0.2);
        ctx.stroke();

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    };
  }, [playing]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      className="cine-rice-canvas"
      style={{
        left: "45.16%",
        top: "0%",
        width: "45.98%",
        height: "78.84%",
      }}
      aria-hidden="true"
    />
  );
}
