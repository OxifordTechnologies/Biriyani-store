import assert from "node:assert/strict";
import test from "node:test";
import {
  allowCustomerAuthAttempt,
  resetCustomerAuthRateLimitForTests,
  serializeCustomer,
} from "../src/lib/customer-auth";
import { normalizePhone, validIndianPhone } from "../src/lib/format";
import { hashPassword, verifyPassword } from "../src/lib/password";

test("serializeCustomer strips passwordHash and normalizes addresses and totalSpent", () => {
  const result = serializeCustomer({
    id: 42,
    name: "Arjun Nair",
    mobile: "9876543210",
    place: "Kaloor",
    email: "arjun@example.com",
    whatsapp: "9876543210",
    addresses: ["House 12, Kaloor", "", "  "],
    totalOrders: 3,
    totalSpent: "480.50",
    lastOrderDate: "2026-12-31",
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    passwordHash: "scrypt$secret$hash",
  });

  assert.equal("passwordHash" in result, false);
  assert.equal(result.totalSpent, 480.5);
  assert.equal(result.totalOrders, 3);
  assert.deepEqual(result.addresses, ["House 12, Kaloor"]);
  assert.equal(result.place, "Kaloor");
});

test("customer password hashing and verification round-trip", () => {
  const hash = hashPassword("Biriyani@123");
  assert.equal(verifyPassword("Biriyani@123", hash), true);
  assert.equal(verifyPassword("WrongPass", hash), false);
});

test("allowCustomerAuthAttempt rate limits after 12 attempts per window", () => {
  resetCustomerAuthRateLimitForTests();
  const key = "login-mob:9876543210";
  for (let i = 0; i < 12; i++) {
    assert.equal(allowCustomerAuthAttempt(key), true);
  }
  assert.equal(allowCustomerAuthAttempt(key), false);
  // Different key remains allowed
  assert.equal(allowCustomerAuthAttempt("login-mob:9123456789"), true);
});

test("Indian mobile validation and normalization for customer auth", () => {
  assert.equal(validIndianPhone("+91 98765 43210"), true);
  assert.equal(normalizePhone("+91 98765 43210"), "9876543210");
  assert.equal(validIndianPhone("12345"), false);
});
