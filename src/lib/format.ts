import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = typeof amount === "string" ? Number(amount) : (amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  }).format(safe);
}

// Migrated from legacy scripts/logic.js
export function validIndianPhone(value: string): boolean {
  return /^(\+?91)?[6-9]\d{9}$/.test(value.replace(/[\s-]/g, ""));
}

export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

// Preserves existing KSB- order ID format
export function generateOrderCode(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase().padEnd(3, "0");
  return `KSB-${ts}-${rand}`;
}

export function buildWhatsAppUrl(whatsappNumber: string, text: string): string {
  const clean = whatsappNumber.replace(/\D/g, "");
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${mStr ?? "00"} ${suffix}`;
}
