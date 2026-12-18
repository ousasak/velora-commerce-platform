"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ProductImage } from "@/components/shared/product-image";
import { useText } from "@/lib/i18n";
import { ApiRequestError } from "@/lib/api";
import {
  deleteBrand,
  loadBrands as fetchBrands,
  saveBrand as persistBrand,
  toggleBrandActive,
  uploadBrandLogo,
} from "@/services/brands";
import { useAuthStore } from "@/stores/auth-store";
import {
  ConfirmDialog,
  escapeCsvCell,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusToggleButton,
  TableEmptyRow,
  TableToolbar,
  triggerFileDownload,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { AdminBrand, BrandFormValues } from "@/modules/brands/brands.types";

const EMPTY_FORM: BrandFormValues = {
  name: "",
  description: "",
  is_active: true,
  sort_order: "0",
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ACCEPTED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function compressLogoImage(file: File): Promise<File> {
  const image = await createImageBitmap(file);

  try {
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to create an image canvas.");

    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("Unable to compress the image.")),
        "image/webp",
        0.86
      );
    });

    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", {
      type: "image/webp",
    });
  } finally {
    image.close();
  }
}

function updateBrandList(items: AdminBrand[], brand: AdminBrand) {
  const existingIndex = items.findIndex((item) => item.id === brand.id);
  if (existingIndex < 0) return [...items, brand];

  return items.map((item) => (item.id === brand.id ? brand : item));
}

export function BrandsView() {
  const t = useText();
  const user = useAuthStore((state) => state.user);
  const canManage = useMemo(
    () => user?.roles?.some((role) => role.slug === "super-admin") ?? false,
    [user]
  );
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBrand | null>(null);
  const [form, setForm] = useState<BrandFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBrand | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadBrands = useCallback(async () => {
    try {
      const items = await fetchBrands();
      setLoadError(false);
      setBrands(items);
    } catch (error) {
      console.error("[brands] Could not load brands.", error);
      setLoadError(true);
      setBrands([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canManage) return;

    let active = true;
    queueMicrotask(() => {
      if (active) void loadBrands();
    });

    return () => {
      active = false;
    };
  }, [canManage, loadBrands]);

  function revokeLogoPreview() {
    if (logoPreview?.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoPreview(null);
  }

  function closeForm() {
    revokeLogoPreview();
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormError(null);
    setLogoFile(null);
  }

  function openCreateForm() {
    revokeLogoPreview();
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormError(null);
    setLogoFile(null);
    setModalOpen(true);
  }

  function openEditForm(brand: AdminBrand) {
    revokeLogoPreview();
    setEditing(brand);
    setForm({
      name: brand.name,
      description: brand.description ?? "",
      is_active: brand.is_active,
      sort_order: String(brand.sort_order),
    });
    setFormErrors({});
    setFormError(null);
    setLogoFile(null);
    setLogoPreview(brand.logo_url);
    setModalOpen(true);
  }

  async function handleLogoChange(file: File | undefined) {
    if (!file) return;
    setFormError(null);
    if (!ACCEPTED_LOGO_TYPES.includes(file.type)) {
      setFormError("Logo must be JPG, PNG, or WebP and no more than 2 MB.");
      return;
    }

    setCompressing(true);
    try {
      const compressed = await compressLogoImage(file);
      if (compressed.size > MAX_LOGO_BYTES) {
        setFormError("Logo must be JPG, PNG, or WebP and no more than 2 MB.");
        return;
      }

      revokeLogoPreview();
      setLogoFile(compressed);
      setLogoPreview(URL.createObjectURL(compressed));
    } catch (error) {
      console.error("[brands] Could not process the logo image.", error);
      setFormError("Unable to process logo image.");
    } finally {
      setCompressing(false);
    }
  }

  async function saveBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setNoticeIsError(false);
    setFormError(null);
    setFormErrors({});

    const name = form.name.trim();
    if (!name) {
      setFormError("Brand name is required.");
      setFormErrors({ name: ["Brand name is required."] });
      return;
    }

    setSaving(true);
    try {
      let savedBrand: AdminBrand;
      try {
        savedBrand = await persistBrand(editing?.id ?? null, {
          name,
          description: form.description.trim() || null,
          is_active: form.is_active,
          sort_order: Number(form.sort_order) || 0,
        });
      } catch (error) {
        console.error("[brands] Could not save brand.", error);
        if (error instanceof ApiRequestError) {
          setFormErrors(error.rawErrors);
        }
        setFormError("Unable to save brand.");
        return;
      }

      if (logoFile) {
        try {
          savedBrand = await uploadBrandLogo(savedBrand.id, logoFile);
        } catch (error) {
          console.error("[brands] Brand saved, but logo upload failed.", error);
          setBrands((current) => updateBrandList(current, savedBrand));
          setEditing(savedBrand);
          setFormError("Brand details were saved, but the logo upload failed.");
          return;
        }
      }

      setBrands((current) => updateBrandList(current, savedBrand));
      closeForm();
      setNotice(editing ? "Brand updated." : "Brand created.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(brand: AdminBrand) {
    setUpdatingId(brand.id);
    setNotice(null);
    setNoticeIsError(false);
    try {
      const updated = await toggleBrandActive(brand.id, !brand.is_active);
      setBrands((current) => updateBrandList(current, updated));
      setNotice("Brand status updated.");
    } catch (error) {
      console.error("[brands] Could not update brand status.", error);
      setNotice("Unable to update brand status.");
      setNoticeIsError(true);
    } finally {
      setUpdatingId(null);
    }
  }

  async function confirmDeleteBrand() {
    if (!deleteTarget) return;

    setDeleting(true);
    setNotice(null);
    setNoticeIsError(false);
    try {
      await deleteBrand(deleteTarget.id);
      setBrands((current) =>
        current.filter((item) => item.id !== deleteTarget.id)
      );
      setNotice("Brand deleted.");
      setDeleteTarget(null);
    } catch (error) {
      console.error("[brands] Could not delete brand.", error);
      setNotice("Unable to delete brand.");
      setNoticeIsError(true);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const filteredBrands = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    return brands.filter((brand) => {
      if (statusFilter === "active" && !brand.is_active) return false;
      if (statusFilter === "inactive" && brand.is_active) return false;
      if (!query) return true;
      return (
        brand.name.toLowerCase().includes(query) ||
        brand.slug.toLowerCase().includes(query)
      );
    });
  }, [brands, searchInput, statusFilter]);

  if (!canManage) {
    return (
      <Card className="p-6 text-sm text-muted-foreground">
        {t("You do not have access to this module.")}
      </Card>
    );
  }

  function exportBrands(format: "csv" | "json") {
    if (filteredBrands.length === 0) return;
    if (format === "json") {
      triggerFileDownload(
        JSON.stringify(filteredBrands, null, 2),
        "application/json;charset=utf-8",
        "brands.json"
      );
    } else {
      const headers = ["ID", "Name", "Slug", "Products", "Status"];
      const rows = filteredBrands.map((brand) =>
        [
          brand.id,
          brand.name,
          brand.slug,
          brand.product_count,
          brand.is_active ? "active" : "inactive",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "brands.csv"
      );
    }
    setNotice("Exported brands.");
    setNoticeIsError(false);
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Brands")}
        description={t("Manage product brands, logos, and visibility.")}
        actions={
          <Button type="button" size="sm" onClick={openCreateForm}>
            <Plus className="size-4" aria-hidden="true" />
            {t("Add brand")}
          </Button>
        }
      />

      <SegmentedFilterTabs
        ariaLabel={t("Status")}
        value={statusFilter}
        options={[
          { value: "all", label: t("All") },
          { value: "active", label: t("Active") },
          { value: "inactive", label: t("Inactive") },
        ]}
        onChange={setStatusFilter}
      />

      <div className="space-y-4">
        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search")}
          onExportCsv={() => exportBrands("csv")}
          onExportJson={() => exportBrands("json")}
          exportDisabled={filteredBrands.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant={noticeIsError ? "destructive" : "success"}
          onDismiss={() => setNotice(null)}
        />

        {loadError ? (
          <NoticeAlert
            message="Unable to load brands."
            variant="destructive"
            onRetry={() => {
              setLoading(true);
              setLoadError(false);
              void loadBrands();
            }}
          />
        ) : (
          <>
            <div
              role="region"
              aria-label={t("Brands")}
              tabIndex={0}
              className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Table>
                <caption className="sr-only">{t("Brands")}</caption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t("Logo")}</TableHead>
                    <TableHead>{t("Brand name")}</TableHead>
                    <TableHead className="text-end">{t("Product count")}</TableHead>
                    <TableHead>{t("Status")}</TableHead>
                    <TableHead className="text-end">{t("Actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }, (_, index) => (
                      <TableRow key={index} aria-hidden="true">
                        <TableCell colSpan={5} className="p-2">
                          <Skeleton className="h-10 w-full rounded-md" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredBrands.length === 0 ? (
                    <TableEmptyRow colSpan={5} message={t("No brands found.")} />
                  ) : (
                    filteredBrands.map((brand) => (
                      <TableRow key={brand.id}>
                        <TableCell>
                          <div className="relative size-10 overflow-hidden rounded-md border border-border bg-muted/40">
                            <ProductImage
                              src={brand.logo_url}
                              alt={brand.name}
                              fill
                              sizes="40px"
                              compact
                              className="object-contain p-1"
                            />
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-foreground">
                            {brand.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {brand.slug}
                          </p>
                        </TableCell>
                        <TableCell className="text-end tabular-nums text-foreground">
                          {brand.product_count}
                        </TableCell>
                        <TableCell>
                          <StatusToggleButton
                            active={brand.is_active}
                            busy={updatingId === brand.id}
                            ariaLabel={`${brand.is_active ? t("Deactivate") : t("Activate")} ${brand.name}`}
                            onToggle={() => void toggleActive(brand)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              onClick={() => openEditForm(brand)}
                              aria-label={`${t("Edit")} ${brand.name}`}
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon-sm"
                              onClick={() => setDeleteTarget(brand)}
                              disabled={deleting && deleteTarget?.id === brand.id}
                              aria-label={`${t("Delete")} ${brand.name}`}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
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
                  {t("Loading...")}
                </div>
              ) : filteredBrands.length === 0 ? (
                <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
                  {t("No brands found.")}
                </div>
              ) : (
                filteredBrands.map((brand) => (
                  <div
                    key={brand.id}
                    className="space-y-3 rounded-lg border bg-card p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted/40">
                          <ProductImage
                            src={brand.logo_url}
                            alt={brand.name}
                            fill
                            sizes="40px"
                            compact
                            className="object-contain p-1"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {brand.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {brand.slug}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => openEditForm(brand)}
                          aria-label={`${t("Edit")} ${brand.name}`}
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(brand)}
                          aria-label={`${t("Delete")} ${brand.name}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-xs text-muted-foreground">
                        {t("Product count")}: {brand.product_count}
                      </span>
                      <StatusToggleButton
                        active={brand.is_active}
                        busy={updatingId === brand.id}
                        ariaLabel={`${brand.is_active ? t("Deactivate") : t("Activate")} ${brand.name}`}
                        onToggle={() => void toggleActive(brand)}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && !saving && !compressing) closeForm();
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {t(editing ? "Edit brand" : "Create brand")}
            </DialogTitle>
            <DialogDescription>
              {t("The brand logo is optional.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={saveBrand} className="space-y-4">
            <FormField
              label="Brand name"
              htmlFor="brand-name"
              required
              error={formErrors.name?.[0]}
            >
              <Input
                id="brand-name"
                required
                maxLength={100}
                value={form.name}
                aria-invalid={Boolean(formErrors.name?.[0])}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </FormField>

            <FormField label="Description" htmlFor="brand-description">
              <Textarea
                id="brand-description"
                rows={3}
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
              <FormField label="Sort order" htmlFor="brand-sort-order">
                <Input
                  id="brand-sort-order"
                  type="number"
                  min="0"
                  step="1"
                  value={form.sort_order}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sort_order: event.target.value,
                    }))
                  }
                />
              </FormField>
              <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-border bg-muted/45 px-3 py-2.5">
                <Checkbox
                  checked={form.is_active}
                  onCheckedChange={(checked) =>
                    setForm((current) => ({
                      ...current,
                      is_active: checked === true,
                    }))
                  }
                />
                <span className="text-sm font-medium text-foreground">
                  {t("Active")}
                </span>
              </label>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-foreground">
                {t("Logo")}
              </span>
              <div className="flex items-center gap-4">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/40">
                  <ProductImage
                    src={logoPreview ?? editing?.logo_url}
                    alt={form.name || t("Brand name")}
                    fill
                    sizes="80px"
                    compact
                    className="object-contain p-2"
                  />
                </div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-muted">
                  <Upload className="size-4" aria-hidden="true" />
                  {compressing ? t("Compressing...") : t("Upload logo")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={compressing || saving}
                    onChange={(event) => {
                      void handleLogoChange(event.target.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("Logo must be JPG, PNG, or WebP and no more than 2 MB.")}
              </p>
            </div>

            <NoticeAlert message={formError} variant="destructive" />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeForm}
                disabled={saving || compressing}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={saving || compressing}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                {saving ? t("Saving...") : t("Save brand")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete"
        description={
          deleteTarget
            ? `${t("Delete")} “${deleteTarget.name}”? ${t("Delete this brand? Products will remain but will no longer be assigned to it.")}`
            : ""
        }
        loading={deleting}
        onConfirm={confirmDeleteBrand}
      />
    </div>
  );
}
