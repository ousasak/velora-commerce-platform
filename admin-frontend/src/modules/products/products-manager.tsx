"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { ApiRequestError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { ProductFormDialog } from "@/modules/products/product-form-dialog";
import { ProductImage } from "@/components/shared/product-image";
import {
  attachProductImage,
  deleteProduct,
  loadCatalogOptions,
  loadProducts as fetchProducts,
  saveProduct,
  toggleProductActive,
  uploadProductImageToCloudinary,
} from "@/services/products";
import { useAuthStore } from "@/stores/auth-store";
import { useText } from "@/lib/i18n";
import {
  ConfirmDialog,
  DataPagination,
  escapeCsvCell,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  SortableTableHead,
  StatusBadge,
  StatusToggleButton,
  TableActionButton,
  TableEmptyRow,
  TableLoadingRow,
  TableRowActions,
  TableToolbar,
  triggerFileDownload,
  type ColumnToggleOption,
  type SortDirection,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AdminProduct,
  CatalogOption,
  ProductFormValues,
} from "@/modules/products/products.types";

const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const EMPTY_FORM: ProductFormValues = {
  category_id: "",
  brand_id: "",
  name: "",
  slug: "",
  sku: "",
  short_description: "",
  description: "",
  price: "",
  compare_at_price: "",
  cost_price: "",
  stock_quantity: "0",
  track_inventory: true,
  is_active: true,
  is_featured: false,
  meta_title: "",
  meta_description: "",
};

function primaryImageUrl(product?: AdminProduct | null): string | null {
  return (
    product?.primary_image?.url?.trim() ||
    product?.primary_image?.path?.trim() ||
    null
  );
}

type ProductSortKey = "name" | "sku" | "price" | "stock_quantity" | "is_active";
type ProductColumnKey = "sku" | "category" | "price" | "stock" | "status" | "featured";

const PRODUCT_COLUMN_OPTIONS: Array<ColumnToggleOption<ProductColumnKey>> = [
  { key: "sku", label: "SKU" },
  { key: "category", label: "Category" },
  { key: "price", label: "Price" },
  { key: "stock", label: "Stock" },
  { key: "status", label: "Status" },
  { key: "featured", label: "Featured" },
];

function canManageCatalog(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

function toFormValues(product: AdminProduct): ProductFormValues {
  return {
    category_id: product.category_id?.toString() ?? "",
    brand_id: product.brand_id?.toString() ?? "",
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    short_description: product.short_description ?? "",
    description: product.description ?? "",
    price: String(product.price),
    compare_at_price:
      product.compare_at_price !== null ? String(product.compare_at_price) : "",
    cost_price: product.cost_price !== null ? String(product.cost_price) : "",
    stock_quantity: String(product.stock_quantity),
    track_inventory: product.track_inventory,
    is_active: product.is_active,
    is_featured: product.is_featured,
    meta_title: product.meta_title ?? "",
    meta_description: product.meta_description ?? "",
  };
}

function toPayload(form: ProductFormValues) {
  return {
    category_id: form.category_id ? Number(form.category_id) : null,
    brand_id: form.brand_id ? Number(form.brand_id) : null,
    name: form.name.trim(),
    slug: form.slug.trim() || undefined,
    sku: form.sku.trim(),
    short_description: form.short_description.trim() || null,
    description: form.description.trim() || null,
    price: Number(form.price),
    compare_at_price: form.compare_at_price
      ? Number(form.compare_at_price)
      : null,
    cost_price: form.cost_price ? Number(form.cost_price) : null,
    stock_quantity: Number(form.stock_quantity),
    track_inventory: form.track_inventory,
    is_active: form.is_active,
    is_featured: form.is_featured,
    meta_title: form.meta_title.trim() || null,
    meta_description: form.meta_description.trim() || null,
  };
}

export function ProductsManager() {
  const t = useText();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const urlCreate = searchParams.get("create") === "1";
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canManage = canManageCatalog(roleSlugs);

  const [items, setItems] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<CatalogOption[]>([]);
  const [brands, setBrands] = useState<CatalogOption[]>([]);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [prevUrlCreate, setPrevUrlCreate] = useState(false);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [search, setSearch] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortBy, setSortBy] = useState<ProductSortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [visibleColumns, setVisibleColumns] = useState<
    Record<ProductColumnKey, boolean>
  >({
    sku: true,
    category: true,
    price: true,
    stock: true,
    status: true,
    featured: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState<ProductFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setSearch(urlSearch);
    setPage(1);
  }

  if (urlCreate && canManage && !prevUrlCreate) {
    setPrevUrlCreate(true);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalError(null);
    setImageFile(null);
    setImagePreview(null);
    setModalOpen(true);
  } else if (!urlCreate && prevUrlCreate) {
    setPrevUrlCreate(false);
  }

  useEffect(() => {
    if (urlCreate && canManage) {
      router.replace("/products", { scroll: false });
    }
  }, [urlCreate, canManage, router]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const loadOptions = useCallback(async () => {
    try {
      const data = await loadCatalogOptions();
      setCategories(data.categories);
      setBrands(data.brands);
    } catch {
      // Ignore option load failures; filters remain usable.
    }
  }, []);

  const loadProducts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (categoryFilter) params.set("category_id", categoryFilter);
    if (statusFilter === "active") params.set("is_active", "1");
    if (statusFilter === "inactive") params.set("is_active", "0");
    if (sortBy) {
      params.set("sort_by", sortBy);
      params.set("sort_dir", sortDir);
    }

    try {
      const data = await fetchProducts(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
      setLiveStatus(`${data.meta.total} ${t("results")}`);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load products.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, categoryFilter, statusFilter, sortBy, sortDir, t]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadOptions();
    });
    return () => {
      active = false;
    };
  }, [loadOptions]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadProducts();
    });
    return () => {
      active = false;
    };
  }, [loadProducts]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalError(null);
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setModalOpen(true);
  }

  function openEdit(product: AdminProduct) {
    setEditing(product);
    setForm(toFormValues(product));
    setFormErrors({});
    setModalError(null);
    setImageFile(null);
    setImagePreview(primaryImageUrl(product));
    if (fileInputRef.current) fileInputRef.current.value = "";
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    setFormErrors({});
    setModalError(null);
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onImageSelected(file: File | null) {
    setModalError(null);
    if (!file) {
      setImageFile(null);
      setImagePreview(primaryImageUrl(editing));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setModalError("Choose a JPG, PNG, or WebP image.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setModalError("Image files must be 5 MB or smaller.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(file);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormErrors({});
    setModalError(null);
    setNotice(null);

    let savedProduct: AdminProduct;
    try {
      savedProduct = await saveProduct(editing?.id ?? null, toPayload(form));
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiRequestError) {
        setFormErrors(err.rawErrors);
      }
      setModalError(
        err instanceof Error ? err.message : "Unable to save product."
      );
      return;
    }

    if (imageFile) {
      try {
        const uploaded = await uploadProductImageToCloudinary(imageFile);
        await attachProductImage(
          savedProduct.id,
          uploaded.secure_url,
          form.name.trim() || undefined
        );
      } catch (uploadError) {
        setSaving(false);
        setModalError(
          uploadError instanceof Error
            ? uploadError.message
            : "Product saved, but image upload failed."
        );
        await loadProducts();
        return;
      }
    }

    setSaving(false);
    setNotice(editing ? "Product updated." : "Product created.");
    closeModal();
    await loadProducts();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setNotice(null);
    setError(null);
    try {
      await deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Product deleted.");
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete product."
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function toggleActive(product: AdminProduct) {
    if (!canManage || updatingId === product.id) return;

    setUpdatingId(product.id);
    setError(null);
    try {
      const updated = await toggleProductActive(
        product.id,
        !product.is_active
      );
      setNotice(
        updated.is_active ? "Product published." : "Product unpublished."
      );
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update product status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function handleSort(column: ProductSortKey) {
    const nextDir: SortDirection =
      sortBy === column && sortDir === "asc" ? "desc" : "asc";
    setSortBy(column);
    setSortDir(nextDir);
    setPage(1);
  }

  function exportProducts(format: "csv" | "json") {
    if (items.length === 0) return;

    if (format === "json") {
      const payload = items.map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category?.name ?? null,
        price: product.price,
        stock_quantity: product.stock_quantity,
        is_active: product.is_active,
        is_featured: product.is_featured,
      }));
      triggerFileDownload(
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8",
        "products.json"
      );
    } else {
      const headers = [
        "ID",
        "Name",
        "SKU",
        "Category",
        "Price (USD)",
        "Stock",
        "Status",
        "Featured",
      ];
      const rows = items.map((product) =>
        [
          product.id,
          product.name,
          product.sku,
          product.category?.name ?? "",
          product.price,
          product.stock_quantity,
          product.is_active ? "active" : "inactive",
          product.is_featured ? "yes" : "no",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "products.csv"
      );
    }
    setNotice("Exported products.");
  }

  const visibleColCount =
    1 +
    (visibleColumns.sku ? 1 : 0) +
    (visibleColumns.category ? 1 : 0) +
    (visibleColumns.price ? 1 : 0) +
    (visibleColumns.stock ? 1 : 0) +
    (visibleColumns.status ? 1 : 0) +
    (visibleColumns.featured ? 1 : 0) +
    (canManage ? 1 : 0);

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Products")}
        description={t(
          "Manage the Velora Store catalog, inventory levels, pricing, and visibility."
        )}
        actions={
          canManage ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              {t("Add product")}
            </Button>
          ) : null
        }
      />

      <SegmentedFilterTabs
        ariaLabel={t("All status")}
        value={statusFilter}
        options={[
          { value: "all", label: t("All") },
          { value: "active", label: t("Active") },
          { value: "inactive", label: t("Inactive") },
        ]}
        onChange={(next) => {
          setPage(1);
          setStatusFilter(next);
        }}
      />

      <div className="space-y-4">
        <div
          data-slot="live-region"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {liveStatus}
        </div>

        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search by name, SKU, or slug...")}
          extraFilters={
            <NativeSelect
              size="sm"
              aria-label={t("All categories")}
              value={categoryFilter}
              onChange={(event) => {
                setPage(1);
                setCategoryFilter(event.target.value);
              }}
              className="w-auto max-w-[180px]"
            >
              <NativeSelectOption value="">
                {t("All categories")}
              </NativeSelectOption>
              {categories.map((category) => (
                <NativeSelectOption key={category.id} value={category.id}>
                  {category.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          }
          columns={PRODUCT_COLUMN_OPTIONS.map((col) => ({
            key: col.key,
            label: t(col.label),
          }))}
          visibleColumns={visibleColumns}
          onToggleColumn={(key, checked) =>
            setVisibleColumns((prev) => ({ ...prev, [key]: checked }))
          }
          onExportCsv={() => exportProducts("csv")}
          onExportJson={() => exportProducts("json")}
          exportDisabled={items.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert
          message={error}
          variant="destructive"
          onRetry={() => void loadProducts()}
        />

        <div
          role="region"
          aria-label={t("Products")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Products")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortableTableHead
                  column="name"
                  label={t("Product")}
                  activeSort={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                {visibleColumns.sku ? (
                  <SortableTableHead
                    column="sku"
                    label={t("SKU")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.category ? (
                  <TableHead scope="col">{t("Category")}</TableHead>
                ) : null}
                {visibleColumns.price ? (
                  <SortableTableHead
                    column="price"
                    label={t("Price")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.stock ? (
                  <SortableTableHead
                    column="stock_quantity"
                    label={t("Stock")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.status ? (
                  <SortableTableHead
                    column="is_active"
                    label={t("Status")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.featured ? (
                  <TableHead scope="col">{t("Featured")}</TableHead>
                ) : null}
                {canManage ? (
                  <TableHead scope="col" className="text-end">
                    {t("Actions")}
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow
                  colSpan={visibleColCount}
                  message={t("Loading products...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={visibleColCount}
                  message={t("No products found.")}
                />
              ) : (
                items.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex min-w-[200px] items-center gap-3">
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted/50">
                          <ProductImage
                            src={primaryImageUrl(product)}
                            alt={product.primary_image?.alt_text ?? product.name}
                            fill
                            compact
                            className="object-cover"
                            sizes="40px"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {product.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {product.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    {visibleColumns.sku ? (
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {product.sku}
                      </TableCell>
                    ) : null}
                    {visibleColumns.category ? (
                      <TableCell className="text-muted-foreground">
                        {product.category?.name ?? "—"}
                      </TableCell>
                    ) : null}
                    {visibleColumns.price ? (
                      <TableCell className="text-end font-semibold tabular-nums text-foreground">
                        {formatMoney(product.price)}
                      </TableCell>
                    ) : null}
                    {visibleColumns.stock ? (
                      <TableCell className="text-end tabular-nums">
                        <span
                          className={
                            product.stock_quantity <= 5
                              ? "font-semibold text-destructive"
                              : "text-foreground"
                          }
                        >
                          {product.stock_quantity}
                        </span>
                      </TableCell>
                    ) : null}
                    {visibleColumns.status ? (
                      <TableCell>
                        {canManage ? (
                          <StatusToggleButton
                            active={product.is_active}
                            busy={updatingId === product.id}
                            ariaLabel={`${product.is_active ? t("Deactivate") : t("Activate")} ${product.name}`}
                            onToggle={() => void toggleActive(product)}
                          />
                        ) : (
                          <StatusBadge
                            status={product.is_active ? "active" : "inactive"}
                            label={product.is_active ? "Active" : "Inactive"}
                            variant={product.is_active ? "success" : "neutral"}
                          />
                        )}
                      </TableCell>
                    ) : null}
                    {visibleColumns.featured ? (
                      <TableCell>
                        {product.is_featured ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                            <Check className="size-3.5" aria-hidden="true" />
                            {t("Yes")}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {t("No")}
                          </span>
                        )}
                      </TableCell>
                    ) : null}
                    {canManage ? (
                      <TableCell>
                        <TableRowActions>
                          <TableActionButton
                            variant="outline"
                            onClick={() => openEdit(product)}
                            label={`${t("Edit")} ${product.name}`}
                            icon={<Pencil className="size-3.5" aria-hidden="true" />}
                          />
                          <TableActionButton
                            variant="destructive"
                            onClick={() => setDeleteTarget(product)}
                            disabled={deleting && deleteTarget?.id === product.id}
                            label={`${t("Delete")} ${product.name}`}
                            icon={<Trash2 className="size-3.5" aria-hidden="true" />}
                          />
                        </TableRowActions>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading products...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No products found.")}
            </div>
          ) : (
            items.map((product) => (
              <div
                key={product.id}
                className="space-y-3 rounded-lg border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted/50">
                      <ProductImage
                        src={primaryImageUrl(product)}
                        alt={product.primary_image?.alt_text ?? product.name}
                        fill
                        compact
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {product.name}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {product.sku}
                      </p>
                    </div>
                  </div>
                  {canManage ? (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => openEdit(product)}
                        aria-label={`${t("Edit")} ${product.name}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(product)}
                        aria-label={`${t("Delete")} ${product.name}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Price")}
                    </p>
                    <p className="mt-0.5 font-semibold tabular-nums">
                      {formatMoney(product.price)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Stock")}
                    </p>
                    <p
                      className={
                        product.stock_quantity <= 5
                          ? "mt-0.5 font-semibold text-destructive tabular-nums"
                          : "mt-0.5 font-medium tabular-nums"
                      }
                    >
                      {product.stock_quantity}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Category")}
                    </p>
                    <p className="mt-0.5 font-medium">
                      {product.category?.name ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Status")}
                    </p>
                    <div className="mt-0.5">
                      {canManage ? (
                        <StatusToggleButton
                          active={product.is_active}
                          busy={updatingId === product.id}
                          ariaLabel={`${product.is_active ? t("Deactivate") : t("Activate")} ${product.name}`}
                          onToggle={() => void toggleActive(product)}
                        />
                      ) : (
                        <StatusBadge
                          status={product.is_active ? "active" : "inactive"}
                          label={product.is_active ? "Active" : "Inactive"}
                          variant={product.is_active ? "success" : "neutral"}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <DataPagination
          currentPage={meta.current_page}
          lastPage={meta.last_page}
          perPage={perPage}
          total={meta.total}
          loading={loading}
          onPageChange={setPage}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>

      <ProductFormDialog
        open={modalOpen}
        editing={editing}
        saving={saving}
        form={form}
        formErrors={formErrors}
        modalError={modalError}
        imagePreview={imagePreview}
        imageFile={imageFile}
        fileInputRef={fileInputRef}
        categories={categories}
        brands={brands}
        onClose={closeModal}
        onSubmit={onSubmit}
        onImageSelected={onImageSelected}
        setForm={setForm}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete"
        description={
          deleteTarget
            ? `${t("Delete")} “${deleteTarget.name}”? ${t("This soft-deletes the product from the catalog.")}`
            : ""
        }
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

