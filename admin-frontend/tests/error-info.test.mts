import test from "node:test";
import assert from "node:assert/strict";
import { isChunkLoadFailure, resolveErrorInfo } from "../src/lib/error-info.ts";

test("resolveErrorInfo maps 401, 403, 404, 429, 500, and 503 cleanly", () => {
  assert.equal(resolveErrorInfo(undefined, 404).titleKey, "Page not found");
  assert.equal(resolveErrorInfo({ status: 401 }).requiresSignIn, true);
  assert.equal(resolveErrorInfo({ status: 403 }).titleKey, "Access denied");
  assert.equal(resolveErrorInfo({ status: 429 }).titleKey, "Too many requests");
  assert.equal(
    resolveErrorInfo(new Error("Failed to fetch")).status,
    503
  );
  assert.equal(resolveErrorInfo(new Error("Boom")).status, 500);
});

test("isChunkLoadFailure detects dynamic chunk errors", () => {
  const chunkError = new Error("Loading chunk 123 failed.");
  chunkError.name = "ChunkLoadError";

  assert.equal(isChunkLoadFailure(chunkError), true);
  assert.equal(resolveErrorInfo(chunkError).isChunkError, true);
});
