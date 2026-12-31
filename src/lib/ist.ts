// IST (Asia/Kolkata, UTC+05:30, no DST) helpers for business reporting.

const IST_TZ = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60 * 1000;

export type DatePreset = "today" | "yesterday" | "this_week" | "this_month" | "custom";

export interface DateRange {
  preset: DatePreset;
  from: string; // YYYY-MM-DD (IST, inclusive)
  to: string;   // YYYY-MM-DD (IST, inclusive)
  label: string;
}

export function getIstNow(): Date {
  return new Date();
}

export function getIstDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getIstTimeString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function shiftIstDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return utc.toISOString().slice(0, 10);
}

export function isValidYmd(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getDateRangePreset(
  presetRaw: string | null | undefined,
  customFrom?: string | null,
  customTo?: string | null,
  now: Date = new Date(),
): DateRange {
  const today = getIstDateString(now);
  const preset: DatePreset =
    presetRaw === "yesterday" ||
    presetRaw === "this_week" ||
    presetRaw === "this_month" ||
    presetRaw === "custom"
      ? presetRaw
      : "today";

  if (preset === "yesterday") {
    const y = shiftIstDate(today, -1);
    return { preset, from: y, to: y, label: "Yesterday (IST)" };
  }

  if (preset === "this_week") {
    // Monday-based ISO week in IST
    const istWall = new Date(now.getTime() + IST_OFFSET_MS);
    const day = istWall.getUTCDay(); // 0=Sun, 1=Mon...
    const diffFromMonday = day === 0 ? 6 : day - 1;
    const monday = shiftIstDate(today, -diffFromMonday);
    return { preset, from: monday, to: today, label: "This Week (IST)" };
  }

  if (preset === "this_month") {
    const first = today.slice(0, 7) + "-01";
    return { preset, from: first, to: today, label: "This Month (IST)" };
  }

  if (preset === "custom" && isValidYmd(customFrom) && isValidYmd(customTo)) {
    const [from, to] = customFrom <= customTo ? [customFrom, customTo] : [customTo, customFrom];
    return { preset, from, to, label: `${from} to ${to} (IST)` };
  }

  return { preset: "today", from: today, to: today, label: "Today (IST)" };
}

export function isKitchenOpenNow(
  openingTime: string,
  closingTime: string,
  now: Date = new Date(),
): boolean {
  const current = getIstTimeString(now);
  return current >= openingTime && current < closingTime;
}

export function formatIstDisplayDate(ymd: string): string {
  if (!isValidYmd(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
