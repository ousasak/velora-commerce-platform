import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { LOCALE_MODULES, MESSAGES, translate } from "../src/lib/i18n.ts";

test("en and km directories contain identical modular JSON files and keys", () => {
  const enDir = path.resolve(import.meta.dirname, "../src/locales/en");
  const kmDir = path.resolve(import.meta.dirname, "../src/locales/km");
  const enFiles = fs.readdirSync(enDir).sort();
  const kmFiles = fs.readdirSync(kmDir).sort();

  assert.deepEqual(enFiles, kmFiles);

  for (const file of enFiles) {
    const enJson = JSON.parse(fs.readFileSync(path.join(enDir, file), "utf8"));
    const kmJson = JSON.parse(fs.readFileSync(path.join(kmDir, file), "utf8"));
    assert.deepEqual(
      Object.keys(enJson).sort(),
      Object.keys(kmJson).sort(),
      `Mismatch in ${file}`
    );
  }
});

test("LOCALE_MODULES registers every namespace cleanly", () => {
  assert.deepEqual(
    Object.keys(LOCALE_MODULES.en).sort(),
    Object.keys(LOCALE_MODULES.km).sort()
  );
  assert.ok(Object.keys(MESSAGES.en).length > 500);
});

test("translate resolves global, namespaced, and fallback strings", () => {
  assert.equal(translate("Products", "en"), "Products");
  assert.equal(translate("Products", "km"), "ផលិតផល");
  assert.equal(translate("Add product", "km", undefined, "products"), "បន្ថែមផលិតផល");
  assert.equal(translate("Save", "km", undefined, "products"), "រក្សាទុក");
  assert.equal(translate("Untranslated custom key", "km"), "Untranslated custom key");
});
