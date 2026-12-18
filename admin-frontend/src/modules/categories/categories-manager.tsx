"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useText } from "@/lib/i18n";
import {
  deleteCategory,
  loadCategories,
  saveCategory,
} from "@/services/categories";
import { useAuthStore } from "@/stores/auth-store";
import {
  ConfirmDialog,
  DataPagination,
  escapeCsvCell,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusBadge,
  TableEmptyRow,
  TableLoadingRow,
  TableToolbar,
  triggerFileDownload,
} from "@/components/shared";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { AdminCategory } from "@/modules/categories/categories.types";

function canManageCategories(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

export function CategoriesManager() {
  const t = useText();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canManage = canManageCategories(roleSlugs);

  const [items, setItems] = useState<AdminCategory[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const fetchCategories = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (activeFilter !== "") params.set("is_active", activeFilter);

    try {
      const data = await loadCategories(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        err instanceof Error ? err.message : "Unable to load categories."
      );
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, activeFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchCategories();
    });
    return () => {
      active = false;
    };
  }, [fetchCategories]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setName("");
    setSlug("");
    setParentId("");
    setDescription("");
    setImage("");
    setSortOrder("0");
    setIsActive(true);
    setMetaTitle("");
    setMetaDescription("");
    setDialogOpen(true);
  }

  function openEdit(category: AdminCategory) {
    setEditing(category);
    setFormError(null);
    setName(category.name);
    setSlug(category.slug);
    setParentId(category.parent_id ? String(category.parent_id) : "");
    setDescription(category.description ?? "");
    setImage(category.image ?? "");
    setSortOrder(String(category.sort_order ?? 0));
    setIsActive(category.is_active);
    setMetaTitle(category.meta_title ?? "");
    setMetaDescription(category.meta_description ?? "");
    setDialogOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || saving) return;

    setSaving(true);
    setFormError(null);
    setNotice(null);

    try {
      await saveCategory(editing?.id ?? null, {
        name: name.trim(),
        slug: slug.trim() || null,
        parent_id: parentId ? Number(parentId) : null,
        description: description.trim() || null,
        image: image.trim() || null,
        is_active: isActive,
        sort_order: Math.max(0, Number.parseInt(sortOrder || "0", 10) || 0),
        meta_title: metaTitle.trim() || null,
        meta_description: metaDescription.trim() || null,
      });
      setDialogOpen(false);
      setNotice(
        editing ? t("Category updated.") : t("Category created.")
      );
      await fetchCategories();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save category."
      );
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || !canManage || deleteBusy) return;
    setDeleteBusy(true);
    setError(null);
    setNotice(null);
    try {
      await deleteCategory(deleting.id);
      setDeleting(null);
      setNotice(t("Category deleted."));
      await fetchCategories();
    } catch (err) {
      setDeleting(null);
      setError(
        err instanceof Error ? err.message : "Unable to delete category."
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  function exportCategories(format: "csv" | "json") {
    if (items.length === 0) return;
    if (format === "json") {
      triggerFileDownload(
        JSON.stringify(items, null, 2),
        "application/json;charset=utf-8",
        "categories.json"
      );
    } else {
      const headers = ["ID", "Name", "Slug", "Parent", "Products", "Sort Order", "Status"];
      const rows = items.map((cat) =>
        [
          cat.id,
          cat.name,
          cat.slug,
          cat.parent?.name ?? "",
          cat.products_count ?? 0,
          cat.sort_order,
          cat.is_active ? "active" : "inactive",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "categories.csv"
      );
    }
    setNotice("Exported categories.");
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Categories")}
        description={t(
          "Organize beauty collections, hierarchy, and catalog visibility."
        )}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              {t("Add category")}
            </Button>
          ) : null
        }
      />

      <SegmentedFilterTabs
        ariaLabel={t("All status")}
        value={activeFilter}
        options={[
          { value: "", label: t("All") },
          { value: "true", label: t("Active") },
          { value: "false", label: t("Inactive") },
        ]}
        onChange={(next) => {
          setPage(1);
          setActiveFilter(next);
        }}
      />

      <div className="space-y-4">
        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search category name or slug...")}
          onExportCsv={() => exportCategories("csv")}
          onExportJson={() => exportCategories("json")}
          exportDisabled={items.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert message={error} variant="destructive" />

        <div
          role="region"
          aria-label={t("Categories")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Categories")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("Category")}</TableHead>
                <TableHead>{t("Parent")}</TableHead>
                <TableHead className="text-end">{t("Products")}</TableHead>
                <TableHead className="text-end">{t("Sort order")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                {canManage ? (
                  <TableHead className="text-end">{t("Actions")}</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow
                  colSpan={canManage ? 6 : 5}
                  message={t("Loading categories...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={canManage ? 6 : 5}
                  message={t("No categories found.")}
                />
              ) : (
                items.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                          <ProductImage
                            src={category.image}
                            alt={category.name}
                            fill
                            compact
                            className="object-cover"
                            sizes="40px"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {category.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {category.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {category.parent?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {category.products_count ?? 0}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {category.sort_order}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={category.is_active ? "active" : "inactive"}
                        label={category.is_active ? "Active" : "Inactive"}
                        variant={category.is_active ? "success" : "neutral"}
                        capitalize
                      />
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="outline"
                            onClick={() => openEdit(category)}
                            aria-label={`${t("Edit")} ${category.name}`}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="destructive"
                            onClick={() => setDeleting(category)}
                            aria-label={`${t("Delete")} ${category.name}`}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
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
              {t("Loading categories...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No categories found.")}
            </div>
          ) : (
            items.map((category) => (
              <div
                key={category.id}
                className="space-y-3 rounded-lg border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                      <ProductImage
                        src={category.image}
                        alt={category.name}
                        fill
                        compact
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {category.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {category.slug}
                      </p>
                    </div>
                  </div>
                  {canManage ? (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        onClick={() => openEdit(category)}
                        aria-label={`${t("Edit")} ${category.name}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="destructive"
                        onClick={() => setDeleting(category)}
                        aria-label={`${t("Delete")} ${category.name}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Parent")}
                    </p>
                    <p className="mt-0.5 font-medium">
                      {category.parent?.name ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Status")}
                    </p>
                    <div className="mt-0.5">
                      <StatusBadge
                        status={category.is_active ? "active" : "inactive"}
                        label={category.is_active ? "Active" : "Inactive"}
                        variant={category.is_active ? "success" : "neutral"}
                        capitalize
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Products")}
                    </p>
                    <p className="mt-0.5 font-medium tabular-nums">
                      {category.products_count ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Sort order")}
                    </p>
                    <p className="mt-0.5 font-medium tabular-nums">
                      {category.sort_order}
                    </p>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("Edit category") : t("Create category")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "Configure category details, hierarchy, and storefront visibility."
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <NoticeAlert message={formError} variant="destructive" />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Name" htmlFor="cat-name">
                <Input
                  id="cat-name"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </FormField>
              <FormField label="Slug" htmlFor="cat-slug">
                <Input
                  id="cat-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder={t("Auto-generated if left blank")}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Parent category" htmlFor="cat-parent">
                <NativeSelect
                  id="cat-parent"
                  value={parentId}
                  onChange={(event) => setParentId(event.target.value)}
                >
                  <NativeSelectOption value="">
                    {t("None (top-level)")}
                  </NativeSelectOption>
                  {items
                    .filter((entry) => entry.id !== editing?.id)
                    .map((entry) => (
                      <NativeSelectOption key={entry.id} value={entry.id}>
                        {entry.name}
                      </NativeSelectOption>
                    ))}
                </NativeSelect>
              </FormField>
              <FormField label="Sort order" htmlFor="cat-sort">
                <Input
                  id="cat-sort"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Image URL or path" htmlFor="cat-image">
              <Input
                id="cat-image"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                placeholder="/storage/images/categories/beauty/skincare.jpg"
              />
            </FormField>

            <FormField label="Description" htmlFor="cat-desc">
              <Textarea
                id="cat-desc"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="SEO Title" htmlFor="cat-meta-title">
                <Input
                  id="cat-meta-title"
                  value={metaTitle}
                  onChange={(event) => setMetaTitle(event.target.value)}
                />
              </FormField>
              <FormField label="SEO Description" htmlFor="cat-meta-desc">
                <Input
                  id="cat-meta-desc"
                  value={metaDescription}
                  onChange={(event) => setMetaDescription(event.target.value)}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
              />
              {t("Active category")}
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t("Saving...") : t("Save changes")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t("Delete category")}
        description={
          deleting
            ? `${t("Delete")} "${deleting.name}"? ${t("Categories linked to products cannot be deleted.")}`
            : ""
        }
        confirmLabel={t("Delete")}
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
