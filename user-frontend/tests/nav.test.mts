import test from "node:test";
import assert from "node:assert/strict";
import { STORE_NAV_ITEMS } from "../src/config/navigation.ts";

test("STORE_NAV_ITEMS defines bilingual labels and valid storefront hrefs", () => {
  assert.ok(STORE_NAV_ITEMS.length > 0);
  for (const item of STORE_NAV_ITEMS) {
    assert.ok(item.labelEn.trim().length > 0);
    assert.ok(item.labelKm.trim().length > 0);
    assert.ok(item.href.startsWith("/"));
  }
});
