import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWhatsAppUrl,
  formatINR,
  generateOrderCode,
  normalizePhone,
  validIndianPhone,
} from "../src/lib/format";
import { getDateRangePreset, getIstDateString, isKitchenOpenNow, shiftIstDate } from "../src/lib/ist";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { hasPermission } from "../src/lib/rbac";

test("password hashing uses unique random salts and verifies cleanly", () => {
  const h1 = hashPassword("Chankile@2026");
  const h2 = hashPassword("Chankile@2026");
  assert.notEqual(h1, h2);
  assert.equal(verifyPassword("Chankile@2026", h1), true);
  assert.equal(verifyPassword("WrongPassword", h1), false);
  assert.equal(verifyPassword("", h1), false);
  assert.equal(verifyPassword("Chankile@2026", "invalid-hash"), false);
});

test("RBAC matrix enforces super_admin, manager, and staff boundaries", () => {
  assert.equal(hasPermission("super_admin", "settings:manage"), true);
  assert.equal(hasPermission("super_admin", "users:manage"), true);
  assert.equal(hasPermission("super_admin", "profit:view"), true);

  assert.equal(hasPermission("manager", "orders:manage"), true);
  assert.equal(hasPermission("manager", "inventory:manage"), true);
  assert.equal(hasPermission("manager", "expenses:manage"), true);
  assert.equal(hasPermission("manager", "settings:manage"), false);
  assert.equal(hasPermission("manager", "users:manage"), false);
  assert.equal(hasPermission("manager", "audit:view"), false);

  assert.equal(hasPermission("staff", "orders:view"), true);
  assert.equal(hasPermission("staff", "orders:manage"), true);
  assert.equal(hasPermission("staff", "sales:create"), true);
  assert.equal(hasPermission("staff", "expenses:manage"), false);
  assert.equal(hasPermission("staff", "profit:view"), false);
  assert.equal(hasPermission("staff", "settings:manage"), false);
  assert.equal(hasPermission("staff", "users:manage"), false);
});

test("IST date presets align cleanly to Asia/Kolkata boundaries", () => {
  // 2026-12-30T20:00:00Z is 2026-12-31 01:30 AM IST (Wednesday/Thursday boundary)
  const utcLateNight = new Date("2026-12-30T20:00:00.000Z");
  assert.equal(getIstDateString(utcLateNight), "2026-12-31");

  const today = getDateRangePreset("today", null, null, utcLateNight);
  assert.equal(today.from, "2026-12-31");
  assert.equal(today.to, "2026-12-31");

  const yesterday = getDateRangePreset("yesterday", null, null, utcLateNight);
  assert.equal(yesterday.from, "2026-12-30");
  assert.equal(yesterday.to, "2026-12-30");

  // 2026-12-31 is Thursday -> Monday of that week is 2026-12-28
  const week = getDateRangePreset("this_week", null, null, utcLateNight);
  assert.equal(week.from, "2026-12-28");
  assert.equal(week.to, "2026-12-31");

  const month = getDateRangePreset("this_month", null, null, utcLateNight);
  assert.equal(month.from, "2026-12-01");
  assert.equal(month.to, "2026-12-31");

  const custom = getDateRangePreset("custom", "2026-12-20", "2026-12-10", utcLateNight);
  assert.equal(custom.from, "2026-12-10");
  assert.equal(custom.to, "2026-12-20");

  assert.equal(shiftIstDate("2026-12-31", 1), "2027-01-01");
  assert.equal(isKitchenOpenNow("10:00", "18:00", new Date("2026-12-31T07:00:00.000Z")), true); // 12:30 IST
  assert.equal(isKitchenOpenNow("10:00", "18:00", new Date("2026-12-31T13:00:00.000Z")), false); // 18:30 IST
});

test("INR formatting, Indian phone validation, order code & WhatsApp URL", () => {
  assert.equal(formatINR(120), "₹120");
  assert.equal(formatINR(12500), "₹12,500");
  assert.equal(validIndianPhone("+91 96565 67490"), true);
  assert.equal(validIndianPhone("8547251619"), true);
  assert.equal(validIndianPhone("12345"), false);
  assert.equal(normalizePhone("+91 96565-67490"), "9656567490");

  const code = generateOrderCode();
  assert.match(code, /^KSB-[A-Z0-9]+-[A-Z0-9]{3}$/);

  const url = buildWhatsAppUrl("919656567490", "Hello Biriyani");
  assert.equal(url, "https://wa.me/919656567490?text=Hello%20Biriyani");
});
