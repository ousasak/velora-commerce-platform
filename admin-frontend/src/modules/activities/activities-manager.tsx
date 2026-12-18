"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ExternalLink,
  ImagePlus,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { formatDate } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import {
  createStoreActivity,
  deleteStoreActivity,
  loadStoreActivities,
  reorderStoreActivities,
  updateStoreActivity,
  uploadStoreActivityImage,
} from "@/services/activities";
import { useAuthStore } from "@/stores/auth-store";
import {
  ConfirmDialog,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusBadge,
  StatusToggleButton,
  TableActionButton,
  TableEmptyRow,
  TableLoadingRow,
  TableRowActions,
  TableToolbar,
  type BadgeVariant,
} from "@/components/shared";
import { ProductImage } from "@/components/shared/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type {
  StoreActivity,
  StoreActivityType,
} from "@/modules/activities/activities.types";
import { cn } from "cn";

const ACTIVITY_TYPES: Array<{
  value: StoreActivityType;
  label: string;
  variant: BadgeVariant;
}> = [
  { value: "promotion", label: "Promotion", variant: "accent" },
  { value: "event", label: "Event", variant: "info" },
  { value: "exhibition", label: "Exhibition", variant: "warning" },
  { value: "launch", label: "Launch", variant: "success" },
  { value: "community", label: "Community", variant: "neutral" },
];

function activityTypeMeta(type: StoreActivityType) {
  return (
    ACTIVITY_TYPES.find((entry) => entry.value === type) ?? ACTIVITY_TYPES[0]
  );
}

function canManageActivities(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

export function ActivitiesManager() {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canManage = canManageActivities(roleSlugs);

  const [items, setItems] = useState<StoreActivity[]>([]);
  const [counts, setCounts] = useState<{
    total: number;
    active: number;
    inactive: number;
  } | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StoreActivity | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [titleKm, setTitleKm] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionKm, setDescriptionKm] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [cloudinaryPublicId, setCloudinaryPublicId] = useState<string | null>(
    null
  );
  const [activityType, setActivityType] =
    useState<StoreActivityType>("promotion");
  const [location, setLocation] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const [deleting, setDeleting] = useState<StoreActivity | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const hasFilters = Boolean(search || typeFilter || activeFilter);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const fetchCounts = useCallback(async () => {
    try {
      const all = await loadStoreActivities({});
      const active = all.filter((item) => item.is_active).length;
      setCounts({
        total: all.length,
        active,
        inactive: all.length - active,
      });
    } catch {
      // Keep previous counts if background count refresh fails.
    }
  }, []);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await loadStoreActivities({
        search,
        activity_type: typeFilter,
        is_active: activeFilter,
      });
      setItems(data);
      if (!search && !typeFilter && !activeFilter) {
        const active = data.filter((item) => item.is_active).length;
        setCounts({
          total: data.length,
          active,
          inactive: data.length - active,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Unable to load store activities.")
      );
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, activeFilter, t]);

  useEffect(() => {
    let active = true;

    loadStoreActivities({
      search,
      activity_type: typeFilter,
      is_active: activeFilter,
    })
      .then((data) => {
        if (!active) return;
        setItems(data);
        setError(null);
        if (!search && !typeFilter && !activeFilter) {
          const activeCount = data.filter((item) => item.is_active).length;
          setCounts({
            total: data.length,
            active: activeCount,
            inactive: data.length - activeCount,
          });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : t("Unable to load store activities.")
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, typeFilter, activeFilter, t]);

  function openCreate() {
    setEditing(null);
    setTitleKm("");
    setTitleEn("");
    setDescriptionKm("");
    setDescriptionEn("");
    setImageUrl("");
    setCloudinaryPublicId(null);
    setActivityType("promotion");
    setLocation("");
    setActivityDate("");
    setLinkUrl("");
    setSortOrder(String(counts?.total ?? items.length));
    setIsActive(true);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(activity: StoreActivity) {
    setEditing(activity);
    setTitleKm(activity.title_km);
    setTitleEn(activity.title_en);
    setDescriptionKm(activity.description_km ?? "");
    setDescriptionEn(activity.description_en ?? "");
    setImageUrl(activity.image_url);
    setCloudinaryPublicId(activity.cloudinary_public_id);
    setActivityType(activity.activity_type);
    setLocation(activity.location ?? "");
    setActivityDate(activity.activity_date ?? "");
    setLinkUrl(activity.link_url ?? "");
    setSortOrder(String(activity.sort_order));
    setIsActive(activity.is_active);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError(t("Choose a JPG, PNG, or WebP photo up to 5 MB."));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError(t("Choose a JPG, PNG, or WebP photo up to 5 MB."));
      return;
    }

    setUploading(true);
    setFormError(null);

    try {
      const uploaded = await uploadStoreActivityImage(file);
      setImageUrl(uploaded.url);
      setCloudinaryPublicId(uploaded.public_id);
      setNotice(t("Activity photo uploaded."));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t("Unable to upload activity photo.")
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!titleKm.trim() || !titleEn.trim() || !imageUrl.trim()) {
      setFormError(
        t("Title (Khmer), Title (English), and Image URL are required.")
      );
      return;
    }

    setSaving(true);
    setNotice(null);

    const payload = {
      title_km: titleKm.trim(),
      title_en: titleEn.trim(),
      description_km: descriptionKm.trim() || null,
      description_en: descriptionEn.trim() || null,
      image_url: imageUrl.trim(),
      cloudinary_public_id: cloudinaryPublicId,
      activity_type: activityType,
      location: location.trim() || null,
      activity_date: activityDate.trim() || null,
      link_url: linkUrl.trim() || null,
      sort_order: Math.max(0, Number.parseInt(sortOrder || "0", 10) || 0),
      is_active: isActive,
    };

    try {
      if (editing) {
        await updateStoreActivity(editing.id, payload);
        setNotice(t("Activity updated."));
      } else {
        await createStoreActivity(payload);
        setNotice(t("Activity created."));
      }

      setDialogOpen(false);
      await fetchActivities();
      if (hasFilters) void fetchCounts();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("Unable to save store activity.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(activity: StoreActivity) {
    if (!canManage || updatingId === activity.id) return;
    setUpdatingId(activity.id);
    setError(null);
    setNotice(null);

    try {
      const updated = await updateStoreActivity(activity.id, {
        title_en: activity.title_en,
        title_km: activity.title_km,
        description_en: activity.description_en,
        description_km: activity.description_km,
        image_url: activity.image_url,
        cloudinary_public_id: activity.cloudinary_public_id,
        activity_type: activity.activity_type,
        location: activity.location,
        activity_date: activity.activity_date,
        link_url: activity.link_url,
        sort_order: activity.sort_order,
        is_active: !activity.is_active,
      });

      setItems((prev) =>
        prev
          .map((entry) => (entry.id === updated.id ? updated : entry))
          .filter((entry) => {
            if (activeFilter === "true") return entry.is_active;
            if (activeFilter === "false") return !entry.is_active;
            return true;
          })
      );
      setCounts((prev) => {
        if (!prev) return prev;
        const delta = updated.is_active ? 1 : -1;
        return {
          ...prev,
          active: prev.active + delta,
          inactive: prev.inactive - delta,
        };
      });
      setNotice(t("Activity updated."));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Unable to save store activity.")
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (
      reordering ||
      hasFilters ||
      targetIndex < 0 ||
      targetIndex >= items.length
    ) {
      return;
    }

    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);

    setReordering(true);
    setError(null);
    setNotice(null);

    try {
      const updated = await reorderStoreActivities(
        next.map((entry) => entry.id)
      );
      setItems(updated);
      setNotice(t("Activity order updated."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Unable to reorder store activities.")
      );
    } finally {
      setReordering(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setError(null);
    setNotice(null);

    try {
      await deleteStoreActivity(deleting.id);
      setDeleting(null);
      setNotice(t("Activity deleted."));
      await fetchActivities();
      if (hasFilters) void fetchCounts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Unable to delete store activity.")
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Store Activities")}
        description={t(
          "Manage promotional events, exhibitions, product launches, and community highlights displayed on the storefront."
        )}
        actions={
          canManage ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              {t("Add activity")}
            </Button>
          ) : null
        }
      />

      <SegmentedFilterTabs
        ariaLabel={t("Status")}
        value={activeFilter}
        options={[
          {
            value: "",
            label: counts ? `${t("All")} (${counts.total})` : t("All"),
          },
          {
            value: "true",
            label: counts ? `${t("Active")} (${counts.active})` : t("Active"),
          },
          {
            value: "false",
            label: counts
              ? `${t("Inactive")} (${counts.inactive})`
              : t("Inactive"),
          },
        ]}
        onChange={setActiveFilter}
      />

      <div className="space-y-4">
        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search by title, location, or description...")}
          extraFilters={
            <NativeSelect
              size="sm"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label={t("Activity type")}
              className="w-auto max-w-[170px]"
            >
              <NativeSelectOption value="">{t("All types")}</NativeSelectOption>
              {ACTIVITY_TYPES.map((entry) => (
                <NativeSelectOption key={entry.value} value={entry.value}>
                  {t(entry.label)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          }
          actions={
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label={t("View mode")}
                className="hidden items-center gap-0.5 rounded-lg border border-input bg-muted/40 p-0.5 md:flex"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  aria-label={t("Table view")}
                  aria-pressed={viewMode === "table"}
                  title={t("Table view")}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                    viewMode === "table"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label={t("Grid view")}
                  aria-pressed={viewMode === "grid"}
                  title={t("Grid view")}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                    viewMode === "grid"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={loading}
                onClick={() => void fetchActivities()}
                aria-label={t("Refresh")}
                title={t("Refresh")}
                className="text-muted-foreground hover:text-foreground"
              >
                <RefreshCw
                  className={cn("size-3.5", loading && "animate-spin")}
                  aria-hidden="true"
                />
              </Button>
            </div>
          }
        />

        <NoticeAlert
          message={notice}
          variant="success"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert message={error} variant="destructive" />

        {viewMode === "table" ? (
          <div
            role="region"
            aria-label={t("Store Activities")}
            tabIndex={0}
            className="hidden rounded-md border bg-card md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Table>
              <caption className="sr-only">{t("Store Activities")}</caption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Activity")}</TableHead>
                  <TableHead>{t("Type")}</TableHead>
                  <TableHead>{t("Date & Location")}</TableHead>
                  <TableHead>{t("Order")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="text-end">{t("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableLoadingRow colSpan={6} message={t("Loading...")} />
                ) : items.length === 0 ? (
                  <TableEmptyRow
                    colSpan={6}
                    message={t("No store activities found.")}
                  />
                ) : (
                  items.map((activity, index) => {
                    const typeMeta = activityTypeMeta(activity.activity_type);
                    return (
                      <TableRow key={activity.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-18 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                              <ProductImage
                                src={activity.image_url}
                                alt={activity.title_en}
                                fill
                                compact
                                className="object-cover"
                                sizes="72px"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {activity.title_km}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {activity.title_en}
                              </p>
                              {activity.link_url ? (
                                <a
                                  href={activity.link_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  <ExternalLink
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                  {activity.link_url}
                                </a>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={typeMeta.variant}>
                            {t(typeMeta.label)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <div className="space-y-1">
                            {activity.activity_date ? (
                              <span className="flex items-center gap-1.5">
                                <Calendar
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                {formatDate(activity.activity_date, language)}
                              </span>
                            ) : null}
                            {activity.location ? (
                              <span className="flex items-center gap-1.5">
                                <MapPin
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                {activity.location}
                              </span>
                            ) : null}
                            {!activity.activity_date && !activity.location
                              ? "—"
                              : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <span className="w-6 font-mono text-sm tabular-nums">
                              {activity.sort_order}
                            </span>
                            {canManage && !hasFilters ? (
                              <>
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  disabled={reordering || index === 0}
                                  aria-label={t("Move up")}
                                  onClick={() => void handleMove(index, -1)}
                                >
                                  <ArrowUp
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  disabled={
                                    reordering || index === items.length - 1
                                  }
                                  aria-label={t("Move down")}
                                  onClick={() => void handleMove(index, 1)}
                                >
                                  <ArrowDown
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          {canManage ? (
                            <StatusToggleButton
                              active={activity.is_active}
                              busy={updatingId === activity.id}
                              ariaLabel={`${activity.is_active ? t("Deactivate") : t("Activate")} ${activity.title_en}`}
                              onToggle={() => void handleToggleActive(activity)}
                            />
                          ) : (
                            <StatusBadge
                              status={activity.is_active ? "active" : "inactive"}
                              label={activity.is_active ? "Active" : "Inactive"}
                              variant={activity.is_active ? "success" : "neutral"}
                              capitalize
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {canManage ? (
                            <TableRowActions>
                              <TableActionButton
                                variant="outline"
                                onClick={() => openEdit(activity)}
                                label={`${t("Edit")} ${activity.title_en}`}
                                icon={
                                  <Pencil
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                }
                              />
                              <TableActionButton
                                variant="destructive"
                                onClick={() => setDeleting(activity)}
                                label={`${t("Delete")} ${activity.title_en}`}
                                icon={
                                  <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                }
                              />
                            </TableRowActions>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="hidden md:block">
            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border bg-card px-4 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t("Loading...")}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
                {t("No store activities found.")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((activity, index) => {
                  const typeMeta = activityTypeMeta(activity.activity_type);
                  return (
                    <Card
                      key={activity.id}
                      className="flex flex-col gap-0 overflow-hidden rounded-xl py-0 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div className="relative aspect-16/9 w-full overflow-hidden border-b border-border bg-muted">
                        <ProductImage
                          src={activity.image_url}
                          alt={activity.title_en}
                          fill
                          className="object-cover"
                          sizes="(max-width: 1280px) 50vw, 33vw"
                        />
                        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                          <Badge variant={typeMeta.variant}>
                            {t(typeMeta.label)}
                          </Badge>
                          <span className="rounded-md bg-background/90 px-2 py-0.5 font-mono text-xs font-medium text-foreground shadow-xs backdrop-blur-xs">
                            #{activity.sort_order}
                          </span>
                        </div>
                      </div>

                      <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                        <div className="space-y-1.5">
                          <p className="line-clamp-1 text-sm font-semibold text-foreground">
                            {activity.title_km}
                          </p>
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {activity.title_en}
                          </p>
                          {activity.description_km || activity.description_en ? (
                            <p className="line-clamp-2 pt-0.5 text-xs text-muted-foreground">
                              {language === "km"
                                ? (activity.description_km ??
                                  activity.description_en)
                                : (activity.description_en ??
                                  activity.description_km)}
                            </p>
                          ) : null}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
                            {activity.activity_date ? (
                              <span className="inline-flex items-center gap-1">
                                <Calendar
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                {formatDate(activity.activity_date, language)}
                              </span>
                            ) : null}
                            {activity.location ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                {activity.location}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-border/60 pt-3">
                          {canManage ? (
                            <StatusToggleButton
                              active={activity.is_active}
                              busy={updatingId === activity.id}
                              ariaLabel={`${activity.is_active ? t("Deactivate") : t("Activate")} ${activity.title_en}`}
                              onToggle={() => void handleToggleActive(activity)}
                            />
                          ) : (
                            <StatusBadge
                              status={activity.is_active ? "active" : "inactive"}
                              label={activity.is_active ? "Active" : "Inactive"}
                              variant={activity.is_active ? "success" : "neutral"}
                              capitalize
                            />
                          )}

                          {canManage ? (
                            <div className="flex items-center gap-1">
                              {!hasFilters ? (
                                <>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={reordering || index === 0}
                                    aria-label={t("Move up")}
                                    onClick={() => void handleMove(index, -1)}
                                  >
                                    <ArrowUp
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={
                                      reordering || index === items.length - 1
                                    }
                                    aria-label={t("Move down")}
                                    onClick={() => void handleMove(index, 1)}
                                  >
                                    <ArrowDown
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                </>
                              ) : null}
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="outline"
                                onClick={() => openEdit(activity)}
                                aria-label={`${t("Edit")} ${activity.title_en}`}
                              >
                                <Pencil
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="destructive"
                                onClick={() => setDeleting(activity)}
                                aria-label={`${t("Delete")} ${activity.title_en}`}
                              >
                                <Trash2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No store activities found.")}
            </div>
          ) : (
            items.map((activity) => {
              const typeMeta = activityTypeMeta(activity.activity_type);
              return (
                <div
                  key={activity.id}
                  className="space-y-3 rounded-lg border bg-card p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                      <ProductImage
                        src={activity.image_url}
                        alt={activity.title_en}
                        fill
                        compact
                        className="object-cover"
                        sizes="80px"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {activity.title_km}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {activity.title_en}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        {activity.activity_date ? (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3" aria-hidden="true" />
                            {formatDate(activity.activity_date, language)}
                          </span>
                        ) : null}
                        {activity.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" aria-hidden="true" />
                            {activity.location}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <div className="flex items-center gap-2">
                      <Badge variant={typeMeta.variant}>
                        {t(typeMeta.label)}
                      </Badge>
                      {canManage ? (
                        <StatusToggleButton
                          active={activity.is_active}
                          busy={updatingId === activity.id}
                          ariaLabel={`${activity.is_active ? t("Deactivate") : t("Activate")} ${activity.title_en}`}
                          onToggle={() => void handleToggleActive(activity)}
                        />
                      ) : (
                        <StatusBadge
                          status={activity.is_active ? "active" : "inactive"}
                          label={activity.is_active ? "Active" : "Inactive"}
                          variant={activity.is_active ? "success" : "neutral"}
                          capitalize
                        />
                      )}
                    </div>
                    {canManage ? (
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="outline"
                          onClick={() => openEdit(activity)}
                          aria-label={`${t("Edit")} ${activity.title_en}`}
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="destructive"
                          onClick={() => setDeleting(activity)}
                          aria-label={`${t("Delete")} ${activity.title_en}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("Edit activity") : t("Create activity")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "Manage promotional events, exhibitions, product launches, and community highlights displayed on the storefront."
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <NoticeAlert message={formError} variant="destructive" />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t("Title (Khmer)")} htmlFor="activity-title-km">
                <Input
                  id="activity-title-km"
                  required
                  value={titleKm}
                  onChange={(event) => setTitleKm(event.target.value)}
                />
              </FormField>
              <FormField label={t("Title (English)")} htmlFor="activity-title-en">
                <Input
                  id="activity-title-en"
                  required
                  value={titleEn}
                  onChange={(event) => setTitleEn(event.target.value)}
                />
              </FormField>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {t("Activity image")}
                </span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => void handleFileChange(event)}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="size-4" aria-hidden="true" />
                    {uploading ? t("Uploading...") : t("Upload photo")}
                  </Button>
                </div>
              </div>

              {imageUrl.trim() ? (
                <div className="relative h-40 w-full overflow-hidden rounded-lg border border-border bg-muted">
                  <ProductImage
                    src={imageUrl.trim()}
                    alt={titleEn || "Activity preview"}
                    fill
                    className="object-cover"
                    sizes="600px"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-background/60 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  <ImagePlus className="size-5 text-muted-foreground" aria-hidden="true" />
                  <span>{t("Choose a JPG, PNG, or WebP photo up to 5 MB.")}</span>
                </button>
              )}

              <FormField label={t("Image URL")} htmlFor="activity-image-url">
                <Input
                  id="activity-image-url"
                  required
                  value={imageUrl}
                  onChange={(event) => {
                    setImageUrl(event.target.value);
                    setCloudinaryPublicId(null);
                  }}
                  placeholder="/storage/images/banners/beauty-hero-banner.jpg"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label={t("Activity type")} htmlFor="activity-type">
                <NativeSelect
                  id="activity-type"
                  value={activityType}
                  onChange={(event) =>
                    setActivityType(event.target.value as StoreActivityType)
                  }
                >
                  {ACTIVITY_TYPES.map((entry) => (
                    <NativeSelectOption key={entry.value} value={entry.value}>
                      {t(entry.label)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </FormField>

              <FormField label={t("Activity date")} htmlFor="activity-date">
                <Input
                  id="activity-date"
                  type="date"
                  value={activityDate}
                  onChange={(event) => setActivityDate(event.target.value)}
                />
              </FormField>

              <FormField label={t("Sort order")} htmlFor="activity-sort-order">
                <Input
                  id="activity-sort-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t("Location")} htmlFor="activity-location">
                <Input
                  id="activity-location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Phnom Penh"
                />
              </FormField>
              <FormField label={t("Link URL (optional)")} htmlFor="activity-link">
                <Input
                  id="activity-link"
                  value={linkUrl}
                  onChange={(event) => setLinkUrl(event.target.value)}
                  placeholder="https://..."
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label={t("Description (Khmer)")}
                htmlFor="activity-desc-km"
              >
                <Textarea
                  id="activity-desc-km"
                  rows={3}
                  value={descriptionKm}
                  onChange={(event) => setDescriptionKm(event.target.value)}
                />
              </FormField>
              <FormField
                label={t("Description (English)")}
                htmlFor="activity-desc-en"
              >
                <Textarea
                  id="activity-desc-en"
                  rows={3}
                  value={descriptionEn}
                  onChange={(event) => setDescriptionEn(event.target.value)}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
              />
              {t("Show on storefront")}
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
              <Button type="submit" disabled={saving || uploading}>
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
        title={t("Delete activity")}
        description={
          deleting
            ? `${t("Delete")} "${deleting.title_km}"? ${t("Remove this activity from the storefront showcase?")}`
            : ""
        }
        confirmLabel={t("Delete")}
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
