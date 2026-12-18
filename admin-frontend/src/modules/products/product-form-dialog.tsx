"use client";

import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import { Loader2 } from "lucide-react";
import { FormField, NoticeAlert } from "@/components/shared";
import { ProductImage } from "@/components/shared/product-image";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useText } from "@/lib/i18n";
import type {
  AdminProduct,
  CatalogOption,
  ProductFormValues,
} from "@/modules/products/products.types";

export function ProductFormDialog({
  open,
  editing,
  saving,
  form,
  formErrors,
  modalError,
  imagePreview,
  imageFile,
  fileInputRef,
  categories,
  brands,
  onClose,
  onSubmit,
  onImageSelected,
  setForm,
}: {
  open: boolean;
  editing: AdminProduct | null;
  saving: boolean;
  form: ProductFormValues;
  formErrors: Record<string, string[]>;
  modalError: string | null;
  imagePreview: string | null;
  imageFile: File | null;
  fileInputRef: RefObject<HTMLInputElement | null>;
  categories: CatalogOption[];
  brands: CatalogOption[];
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  onImageSelected: (file: File | null) => void;
  setForm: Dispatch<SetStateAction<ProductFormValues>>;
}) {
  const t = useText();

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {editing ? t("Edit product") : t("Add product")}
          </DialogTitle>
          <DialogDescription>
            {t("Fill in catalog details, pricing, and stock.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-5">
          <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative size-28 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                <ProductImage
                  src={imagePreview}
                  alt={t("Product preview")}
                  fill
                  className="object-cover"
                  sizes="112px"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {t("Product image (Cloudinary)")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("JPG, PNG, or WebP. Uploads to your Cloudinary cloud")}{" "}
                  <span className="font-semibold">Velora Store</span>.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) =>
                    onImageSelected(event.target.files?.[0] ?? null)
                  }
                  className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground"
                />
                {imageFile ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => onImageSelected(null)}
                    className="px-1 text-[#fa896b] hover:text-destructive"
                  >
                    {t("Clear selected file")}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Name"
              htmlFor="product-name"
              required
              error={formErrors.name?.[0]}
            >
              <Input
                id="product-name"
                required
                value={form.name}
                aria-invalid={Boolean(formErrors.name?.[0])}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="SKU"
              htmlFor="product-sku"
              required
              error={formErrors.sku?.[0]}
            >
              <Input
                id="product-sku"
                required
                value={form.sku}
                aria-invalid={Boolean(formErrors.sku?.[0])}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    sku: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Slug"
              htmlFor="product-slug"
              error={formErrors.slug?.[0]}
            >
              <Input
                id="product-slug"
                value={form.slug}
                placeholder={t("Auto-generated if empty")}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    slug: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Price"
              htmlFor="product-price"
              required
              error={formErrors.price?.[0]}
            >
              <Input
                id="product-price"
                required
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                aria-invalid={Boolean(formErrors.price?.[0])}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    price: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Compare at price"
              htmlFor="product-compare-price"
              error={formErrors.compare_at_price?.[0]}
            >
              <Input
                id="product-compare-price"
                type="number"
                min="0"
                step="0.01"
                value={form.compare_at_price}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    compare_at_price: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Cost price"
              htmlFor="product-cost-price"
              error={formErrors.cost_price?.[0]}
            >
              <Input
                id="product-cost-price"
                type="number"
                min="0"
                step="0.01"
                value={form.cost_price}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    cost_price: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Stock quantity"
              htmlFor="product-stock"
              required
              error={formErrors.stock_quantity?.[0]}
            >
              <Input
                id="product-stock"
                required
                type="number"
                min="0"
                step="1"
                value={form.stock_quantity}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    stock_quantity: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Category"
              htmlFor="product-category"
              error={formErrors.category_id?.[0]}
            >
              <NativeSelect
                id="product-category"
                value={form.category_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    category_id: event.target.value,
                  }))
                }
              >
                <NativeSelectOption value="">{t("No category")}</NativeSelectOption>
                {categories.map((category) => (
                  <NativeSelectOption key={category.id} value={category.id}>
                    {category.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormField>
            <FormField
              label="Brand"
              htmlFor="product-brand"
              error={formErrors.brand_id?.[0]}
            >
              <NativeSelect
                id="product-brand"
                value={form.brand_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    brand_id: event.target.value,
                  }))
                }
              >
                <NativeSelectOption value="">{t("No brand")}</NativeSelectOption>
                {brands.map((brand) => (
                  <NativeSelectOption key={brand.id} value={brand.id}>
                    {brand.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormField>
          </div>

          <FormField
            label="Short description"
            htmlFor="product-short-desc"
            error={formErrors.short_description?.[0]}
          >
            <Textarea
              id="product-short-desc"
              rows={2}
              value={form.short_description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  short_description: event.target.value,
                }))
              }
            />
          </FormField>

          <FormField
            label="Description"
            htmlFor="product-desc"
            error={formErrors.description?.[0]}
          >
            <Textarea
              id="product-desc"
              rows={4}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Meta title"
              htmlFor="product-meta-title"
              error={formErrors.meta_title?.[0]}
            >
              <Input
                id="product-meta-title"
                value={form.meta_title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    meta_title: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              label="Meta description"
              htmlFor="product-meta-desc"
              error={formErrors.meta_description?.[0]}
            >
              <Input
                id="product-meta-desc"
                value={form.meta_description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    meta_description: event.target.value,
                  }))
                }
              />
            </FormField>
          </div>

          <div className="flex flex-wrap gap-5 rounded-xl bg-muted/60 px-4 py-3">
            <Toggle
              label="Active"
              checked={form.is_active}
              onChange={(checked) =>
                setForm((current) => ({ ...current, is_active: checked }))
              }
            />
            <Toggle
              label="Featured"
              checked={form.is_featured}
              onChange={(checked) =>
                setForm((current) => ({ ...current, is_featured: checked }))
              }
            />
            <Toggle
              label="Track inventory"
              checked={form.track_inventory}
              onChange={(checked) =>
                setForm((current) => ({
                  ...current,
                  track_inventory: checked,
                }))
              }
            />
          </div>

          <NoticeAlert message={modalError} variant="destructive" />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {editing ? t("Save changes") : t("Create product")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useText();
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      />
      {t(label)}
    </label>
  );
}
