import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDate,
  formatMoney,
  getErrorMessage,
} from "../src/lib/format.ts";

test("formatMoney formats USD and falls back safely on invalid currency codes", () => {
  assert.equal(formatMoney(125.5, "USD"), "$125.50");
  assert.equal(formatMoney(Number.NaN, "USD"), "$0.00");
  assert.equal(formatMoney(42, "INVALID"), "$42.00");
});

test("formatDate formats valid dates and handles missing or invalid values", () => {
  assert.equal(formatDate(null, "en"), "—");
  assert.equal(formatDate("not-a-date", "en"), "—");
  assert.match(formatDate("2026-06-15T10:30:00Z", "en"), /2026/);
  assert.match(formatDate("2026-06-15T10:30:00Z", "KM", { includeTime: true }), /2026/);
});

test("getErrorMessage extracts Error message or returns fallback", () => {
  assert.equal(getErrorMessage(new Error("Boom"), "Fallback"), "Boom");
  assert.equal(getErrorMessage(new Error("   "), "Fallback"), "Fallback");
  assert.equal(getErrorMessage("raw string", "Fallback"), "Fallback");
});
