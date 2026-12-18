"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Minus, Plus, Trash2, X } from "lucide-react";
import { useFormatMoney } from "@/hooks/use-format-money";
import { useCartStore } from "@/stores/cart-store";
import { ProductImage } from "@/components/shared/product-image";
import { useLocaleText } from "@/components/shared/locale-text";

function CartItemQuantity({
  itemKey,
  quantity,
  maxQuantity,
}: {
  itemKey: string;
  quantity: number;
  maxQuantity: number;
}) {
  const t = useLocaleText();
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const [draftQuantity, setDraftQuantity] = useState<string | null>(null);
  const displayValue = draftQuantity ?? String(quantity);

  const clampQuantity = (value: number) =>
    Math.min(maxQuantity, Math.max(1, Math.floor(value)));

  const applyQuantity = (value: number) => {
    const next = clampQuantity(value);
    updateQuantity(itemKey, next);
    setDraftQuantity(null);
  };

  return (
    <div className="inline-flex items-center rounded-md border border-border">
      <button
        type="button"
        className="px-2 py-1"
        aria-label={t("Decrease quantity", "បន្ថយចំនួន")}
        onClick={() => {
          setDraftQuantity(null);
          updateQuantity(itemKey, quantity - 1);
        }}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={maxQuantity}
        aria-label={t("Quantity", "ចំនួន")}
        value={displayValue}
        onChange={(event) => {
          const raw = event.target.value;
          setDraftQuantity(raw);
          const parsed = Number(raw);
          if (Number.isFinite(parsed) && parsed >= 1) {
            updateQuantity(itemKey, clampQuantity(parsed));
          }
        }}
        onBlur={() => {
          const parsed = Number(displayValue);
          applyQuantity(Number.isFinite(parsed) ? parsed : quantity);
        }}
        className="w-10 border-x border-border bg-transparent py-1 text-center text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        className="px-2 py-1 disabled:opacity-40"
        aria-label={t("Increase quantity", "បង្កើនចំនួន")}
        disabled={quantity >= maxQuantity}
        onClick={() => applyQuantity(quantity + 1)}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function CartDrawer() {
  const t = useLocaleText();
  const formatMoney = useFormatMoney();
  const isOpen = useCartStore((state) => state.isOpen);
  const items = useCartStore((state) => state.items);
  const closeCart = useCartStore((state) => state.closeCart);
  const removeItem = useCartStore((state) => state.removeItem);

  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70]">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={t("Close cart overlay", "បិទផ្ទាំងកន្ត្រក")}
        onClick={closeCart}
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold">{t("Your cart", "កន្ត្រករបស់អ្នក")}</h2>
          <button
            type="button"
            onClick={closeCart}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border"
            aria-label={t("Close cart", "បិទកន្ត្រក")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <p className="text-muted-foreground">
                {t("Your cart is empty :(", "កន្ត្រករបស់អ្នកមិនទាន់មានទំនិញទេ")}
              </p>
              <button
                type="button"
                onClick={closeCart}
                className="rounded-lg border border-foreground px-5 py-2.5 text-sm font-semibold uppercase tracking-wide"
              >
                {t("Continue shopping", "បន្តទិញទំនិញ")}
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => {
                const maxQty = item.stockQuantity > 0 ? item.stockQuantity : 999;
                const lineTotal = item.price * item.quantity;
                const displayLabel = item.variantName
                  ? `${item.productName} (${item.variantName})`
                  : item.productName;

                return (
                  <li key={item.key} className="flex gap-3 border-b border-border pb-4">
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={closeCart}
                      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted"
                    >
                      <ProductImage
                        src={item.image}
                        alt={displayLabel}
                        fill
                        compact
                        className="object-contain p-1"
                        sizes="80px"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${item.slug}`}
                        onClick={closeCart}
                        className="block truncate text-sm font-semibold transition hover:text-primary"
                      >
                        {item.productName}
                      </Link>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {item.variantName ? (
                          <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
                            {item.variantName}
                          </span>
                        ) : null}
                        {item.sku ? (
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {item.sku}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="text-muted-foreground">
                          {formatMoney(item.price)}
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatMoney(lineTotal)}
                        </span>
                      </div>

                      {item.stockQuantity > 0 && item.stockQuantity <= 5 ? (
                        <p className="mt-1 text-xs text-accent">
                          {t(
                            `Only ${item.stockQuantity} left in stock`,
                            `នៅសល់តែ ${item.stockQuantity} ក្នុងស្តុក`
                          )}
                        </p>
                      ) : null}

                      <div className="mt-3 flex items-center gap-2">
                        <CartItemQuantity
                          itemKey={item.key}
                          quantity={item.quantity}
                          maxQuantity={maxQty}
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          className="ml-auto text-muted-foreground hover:text-error"
                          aria-label={t(`Remove ${displayLabel}`, `ដក ${displayLabel} ចេញ`)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 ? (
          <div className="border-t border-border px-5 py-5">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {t("Estimated total", "សរុបប៉ាន់ស្មាន")}
              </span>
              <span className="text-lg font-bold">{formatMoney(subtotal)}</span>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
              {t(
                "Tax included. Shipping and discounts calculated at checkout.",
                "រួមបញ្ចូលពន្ធរួចហើយ។ ថ្លៃដឹកជញ្ជូន និងការបញ្ចុះតម្លៃនឹងគណនានៅពេលទូទាត់។"
              )}
            </p>
            <Link
              href="/checkout"
              onClick={closeCart}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-foreground px-4 py-3 text-sm font-semibold uppercase tracking-wide text-background"
            >
              <Lock className="h-4 w-4" />
              {t("Checkout", "ទូទាត់ប្រាក់")}
            </Link>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
