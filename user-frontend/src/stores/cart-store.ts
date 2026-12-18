"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { CatalogProduct, ProductVariant } from "@/modules/catalog/catalog.types";
import { getProductImageUrls } from "@/modules/products/product-images";

export const CART_STORAGE_KEY = "velora-cart";
const CART_PERSIST_VERSION = 2;

export type CartItem = {
  key: string;
  productId: string;
  variantId: string | null;
  slug: string;
  productName: string;
  variantName: string | null;
  sku: string;
  price: number;
  quantity: number;
  image: string;
  attributeData: Record<string, string> | null;
  stockQuantity: number;
};

export type AddToCartResult =
  | { ok: true; key: string }
  | { ok: false; reason: "unavailable" | "variant_required" | "out_of_stock" };

type LegacyCartItem = {
  product?: Partial<CatalogProduct>;
  quantity?: unknown;
};

type CartState = {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (
    product: CatalogProduct,
    quantity?: number,
    variant?: ProductVariant | null
  ) => AddToCartResult;
  updateQuantity: (itemKey: string, quantity: number) => void;
  removeItem: (itemKey: string) => void;
  clearCart: () => void;
  getItemCount: () => number;
  getSubtotal: () => number;
  itemCount: () => number;
  subtotal: () => number;
};

export function buildCartItemKey(productId: string, variantId: string | null): string {
  return `${productId}::${variantId ?? "default"}`;
}

function clampSafeQuantity(value: unknown, maxStock: number): number {
  const numeric = typeof value === "number" ? value : Number(value);
  const integer = Number.isFinite(numeric) ? Math.floor(numeric) : 1;
  const upper = maxStock > 0 ? maxStock : 1;
  return Math.min(upper, Math.max(1, integer));
}

function normalizePersistedItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const candidate = raw as Partial<CartItem> & LegacyCartItem;

  // Migrate legacy v1 entries ({ product, quantity }) safely.
  if (candidate.product && typeof candidate.product === "object" && !candidate.productId) {
    const legacyProduct = candidate.product;
    if (!legacyProduct.id || !legacyProduct.name || !legacyProduct.slug) {
      return null;
    }

    const price = Number(legacyProduct.price);
    if (!Number.isFinite(price) || price < 0) {
      return null;
    }

    const stockQuantity =
      typeof legacyProduct.stockLeft === "number" && Number.isFinite(legacyProduct.stockLeft)
        ? Math.max(0, Math.floor(legacyProduct.stockLeft))
        : 999;

    const productId = String(legacyProduct.id);
    const images = getProductImageUrls({
      image: legacyProduct.image,
      images: legacyProduct.images,
    });

    return {
      key: buildCartItemKey(productId, null),
      productId,
      variantId: null,
      slug: String(legacyProduct.slug),
      productName: String(legacyProduct.name),
      variantName: null,
      sku: legacyProduct.sku ? String(legacyProduct.sku) : "",
      price,
      quantity: clampSafeQuantity(candidate.quantity, stockQuantity),
      image: images[0] ?? "",
      attributeData: null,
      stockQuantity,
    };
  }

  if (!candidate.productId || !candidate.productName) {
    return null;
  }

  const price = Number(candidate.price);
  if (!Number.isFinite(price) || price < 0) {
    return null;
  }

  const productId = String(candidate.productId);
  const variantId =
    candidate.variantId != null && String(candidate.variantId).trim() !== ""
      ? String(candidate.variantId)
      : null;
  const stockQuantity =
    typeof candidate.stockQuantity === "number" && Number.isFinite(candidate.stockQuantity)
      ? Math.max(0, Math.floor(candidate.stockQuantity))
      : 999;

  return {
    key: candidate.key ? String(candidate.key) : buildCartItemKey(productId, variantId),
    productId,
    variantId,
    slug: candidate.slug ? String(candidate.slug) : productId,
    productName: String(candidate.productName),
    variantName: candidate.variantName ? String(candidate.variantName) : null,
    sku: candidate.sku ? String(candidate.sku) : "",
    price,
    quantity: clampSafeQuantity(candidate.quantity, stockQuantity),
    image: candidate.image ? String(candidate.image) : "",
    attributeData:
      candidate.attributeData && typeof candidate.attributeData === "object"
        ? candidate.attributeData
        : null,
    stockQuantity,
  };
}

function normalizeItems(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  const deduped = new Map<string, CartItem>();
  for (const entry of rawItems) {
    const normalized = normalizePersistedItem(entry);
    if (!normalized || normalized.stockQuantity <= 0) {
      continue;
    }

    const existing = deduped.get(normalized.key);
    if (existing) {
      deduped.set(normalized.key, {
        ...existing,
        quantity: clampSafeQuantity(
          existing.quantity + normalized.quantity,
          existing.stockQuantity
        ),
      });
    } else {
      deduped.set(normalized.key, normalized);
    }
  }

  return Array.from(deduped.values());
}

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Ignore storage quota / privacy mode failures.
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore storage removal errors.
    }
  },
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
      addItem: (product, quantity = 1, variant = null) => {
        const activeVariants = (product.variants ?? []).filter((entry) => entry.isActive);
        const hasVariants = (product.variants?.length ?? 0) > 0;

        let chosenVariant: ProductVariant | null = null;
        if (hasVariants) {
          if (variant) {
            const matched = activeVariants.find((entry) => entry.id === variant.id);
            if (!matched || !matched.isActive) {
              return { ok: false, reason: "unavailable" };
            }
            chosenVariant = matched;
          } else {
            chosenVariant =
              activeVariants.find((entry) => entry.stockQuantity > 0) ?? null;
            if (!chosenVariant) {
              return { ok: false, reason: "out_of_stock" };
            }
          }

          if (chosenVariant.stockQuantity <= 0) {
            return { ok: false, reason: "out_of_stock" };
          }
        } else if (variant) {
          return { ok: false, reason: "unavailable" };
        }

        const stockQuantity = chosenVariant
          ? Math.max(0, Math.floor(chosenVariant.stockQuantity))
          : typeof product.stockLeft === "number"
            ? Math.max(0, Math.floor(product.stockLeft))
            : 999;

        if (stockQuantity <= 0) {
          return { ok: false, reason: "out_of_stock" };
        }

        const variantId = chosenVariant ? chosenVariant.id : null;
        const key = buildCartItemKey(product.id, variantId);
        const unitPrice = chosenVariant ? chosenVariant.price : product.price;
        const primaryImage = getProductImageUrls(product)[0] ?? "";

        set((state) => {
          const existing = state.items.find((item) => item.key === key);

          if (existing) {
            return {
              items: state.items.map((item) =>
                item.key === key
                  ? {
                      ...item,
                      productName: product.name,
                      variantName: chosenVariant ? chosenVariant.name : item.variantName,
                      sku: chosenVariant ? chosenVariant.sku : (product.sku ?? item.sku),
                      price: unitPrice,
                      image: primaryImage || item.image,
                      attributeData: chosenVariant
                        ? (chosenVariant.attributeData ?? null)
                        : item.attributeData,
                      stockQuantity,
                      quantity: clampSafeQuantity(
                        item.quantity + clampSafeQuantity(quantity, stockQuantity),
                        stockQuantity
                      ),
                    }
                  : item
              ),
              isOpen: true,
            };
          }

          const newItem: CartItem = {
            key,
            productId: product.id,
            variantId,
            slug: product.slug,
            productName: product.name,
            variantName: chosenVariant ? chosenVariant.name : null,
            sku: chosenVariant ? chosenVariant.sku : (product.sku ?? ""),
            price: unitPrice,
            quantity: clampSafeQuantity(quantity, stockQuantity),
            image: primaryImage,
            attributeData: chosenVariant ? (chosenVariant.attributeData ?? null) : null,
            stockQuantity,
          };

          return {
            items: [...state.items, newItem],
            isOpen: true,
          };
        });

        return { ok: true, key };
      },
      updateQuantity: (itemKey, quantity) => {
        if (!Number.isFinite(quantity) || quantity <= 0) {
          get().removeItem(itemKey);
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.key === itemKey
              ? { ...item, quantity: clampSafeQuantity(quantity, item.stockQuantity) }
              : item
          ),
        }));
      },
      removeItem: (itemKey) => {
        set((state) => ({
          items: state.items.filter((item) => item.key !== itemKey),
        }));
      },
      clearCart: () => set({ items: [] }),
      getItemCount: () =>
        get().items.reduce((total, item) => total + item.quantity, 0),
      getSubtotal: () =>
        get().items.reduce((total, item) => total + item.price * item.quantity, 0),
      itemCount: () =>
        get().items.reduce((total, item) => total + item.quantity, 0),
      subtotal: () =>
        get().items.reduce((total, item) => total + item.price * item.quantity, 0),
    }),
    {
      name: CART_STORAGE_KEY,
      version: CART_PERSIST_VERSION,
      storage: createJSONStorage(() => safeLocalStorage),
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== "object") {
          return { items: [] };
        }
        const record = persistedState as { items?: unknown };
        return { items: normalizeItems(record.items) };
      },
      merge: (persistedState, currentState) => {
        if (!persistedState || typeof persistedState !== "object") {
          return currentState;
        }
        const record = persistedState as { items?: unknown };
        return {
          ...currentState,
          items: normalizeItems(record.items),
        };
      },
    }
  )
);
