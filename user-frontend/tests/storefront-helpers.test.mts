import test from "node:test";
import assert from "node:assert/strict";
import { getProductImageUrls } from "../src/modules/products/product-images.ts";
import { formatMoneyForRegion, REGION_PRESETS } from "../src/stores/region-store.ts";

test("getProductImageUrls deduplicates primary and gallery image paths", () => {
  const urls = getProductImageUrls({
    image: " https://res.cloudinary.com/demo/a.jpg ",
    images: [
      "https://res.cloudinary.com/demo/a.jpg",
      "https://res.cloudinary.com/demo/b.jpg",
      "",
      null,
    ],
  });

  assert.deepEqual(urls, [
    "https://res.cloudinary.com/demo/a.jpg",
    "https://res.cloudinary.com/demo/b.jpg",
  ]);
});

test("formatMoneyForRegion formats USD and KHR using 4100 exchange rate", () => {
  const usd = formatMoneyForRegion(10, REGION_PRESETS[0]);
  const khr = formatMoneyForRegion(10, REGION_PRESETS[1]);

  assert.match(usd, /10\.00/);
  assert.match(khr, /41/);
});
