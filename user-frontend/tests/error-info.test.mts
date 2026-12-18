import test from "node:test";
import assert from "node:assert/strict";
import { isChunkLoadFailure, resolveStoreErrorInfo } from "../src/lib/error-info.ts";

test("resolveStoreErrorInfo maps 400, 401, 403, 404, 429, 500, and 503", () => {
  assert.equal(resolveStoreErrorInfo(undefined, 404).titleKey, "notFoundTitle");
  assert.equal(resolveStoreErrorInfo({ status: 400 }).titleKey, "badRequestTitle");
  assert.equal(resolveStoreErrorInfo({ status: 401 }).requiresSignIn, true);
  assert.equal(resolveStoreErrorInfo({ status: 403 }).titleKey, "forbiddenTitle");
  assert.equal(resolveStoreErrorInfo({ status: 429 }).titleKey, "rateLimitTitle");
  assert.equal(
    resolveStoreErrorInfo(new Error("NetworkError when attempting to fetch")).status,
    503
  );
  assert.equal(resolveStoreErrorInfo(new Error("Unexpected")).status, 500);
});

test("isChunkLoadFailure detects dynamic module errors", () => {
  const err = new Error("Failed to fetch dynamically imported module");
  assert.equal(isChunkLoadFailure(err), true);
  assert.equal(resolveStoreErrorInfo(err).isChunkError, true);
});
