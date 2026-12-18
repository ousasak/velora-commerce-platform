"use client";

import { Loader2, Plus, RotateCcw, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BannerEditor,
  BannerList,
  BannerPreview,
  BannerValidationSummary,
} from "@/modules/site-settings/banners-section";
import { SettingsEditor } from "@/modules/site-settings/settings-editor";
import { toApiDate } from "@/modules/site-settings/site-settings-fields";
import { useAuthStore } from "@/stores/auth-store";
import { useLanguage, useText } from "@/lib/i18n";
import { ConfirmDialog, NoticeAlert, PageHeader } from "@/components/shared";
import { getMediaLinkError } from "@/components/shared/media-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createSiteBanner,
  deleteSiteBanner,
  loadSiteBanners,
  loadSiteSettings,
  reorderSiteBanners,
  saveSiteSettings,
  updateSiteBanner,
  uploadSiteMedia,
  SiteSettingsRequestError,
} from "@/services/site-settings";
import type {
  SiteBanner,
  SiteBannerPayload,
  SiteMediaKind,
  SiteSettingsData,
  SettingsGroup,
} from "@/modules/site-settings/site-settings.types";

type SettingsTab = "banners" | SettingsGroup;

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "banners", label: "Banners" },
  { id: "branding", label: "Branding" },
  { id: "contact", label: "Contact & Social" },
  { id: "footer", label: "Footer" },
  { id: "seo", label: "SEO" },
];

const EMPTY_SETTINGS: SiteSettingsData = {
  branding: {
    logo_light: "",
    logo_dark: "",
    favicon: "",
    primary_color: "#21A8D8",
    secondary_color: "#F9318D",
  },
  contact: {
    phone: "",
    whatsapp_url: "",
    email: "",
    address_km: "",
    address_en: "",
    map_url: "",
    facebook_url: "",
    instagram_url: "",
    tiktok_url: "",
    telegram_url: "",
    business_hours_km: "",
    business_hours_en: "",
  },
  footer: {
    about_km: "",
    about_en: "",
    quick_links: [],
    policy_links: {
      privacy: "",
      returns: "",
      shipping: "",
      terms: "",
    },
    payment_methods: {
      aba: false,
      acleda: false,
      wing: false,
      khqr: false,
      cash_on_delivery: false,
    },
    copyright_km: "",
    copyright_en: "",
  },
  seo: {
    site_title_km: "",
    site_title_en: "",
    meta_description_km: "",
    meta_description_en: "",
    og_image: "",
    keywords: [],
    google_analytics_id: "",
  },
};

const EMPTY_BANNER: SiteBanner = {
  id: null,
  media_type: "image",
  media_url: "",
  mobile_media_url: null,
  poster_url: null,
  eyebrow_km: "",
  eyebrow_en: "",
  headline_km: "",
  headline_en: "",
  subtitle_km: "",
  subtitle_en: "",
  button_text_km: "",
  button_text_en: "",
  button_url: "",
  text_align: "left",
  overlay_opacity: 40,
  is_active: true,
  sort_order: 0,
  starts_at: null,
  ends_at: null,
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function emptyBanner(): SiteBanner {
  return { ...EMPTY_BANNER };
}

export function SiteSettingsManager() {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const canManage = useMemo(
    () =>
      user?.roles?.some((role) =>
        ["admin", "super-admin"].includes(role.slug)
      ) ?? false,
    [user]
  );
  const [tab, setTab] = useState<SettingsTab>("banners");
  const [settings, setSettings] = useState<SiteSettingsData>(EMPTY_SETTINGS);
  const [savedSettings, setSavedSettings] =
    useState<SiteSettingsData>(EMPTY_SETTINGS);
  const [banners, setBanners] = useState<SiteBanner[]>([]);
  const [savedBanners, setSavedBanners] = useState<SiteBanner[]>([]);
  const [selectedBanner, setSelectedBanner] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bannerFieldErrors, setBannerFieldErrors] = useState<Record<string, string>>({});
  const [bannerErrorIndex, setBannerErrorIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [deleteBannerIndex, setDeleteBannerIndex] = useState<number | null>(null);
  const [deletingBanner, setDeletingBanner] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextSettings, nextBanners] = await Promise.all([
        loadSiteSettings(),
        loadSiteBanners(),
      ]);
      setSettings(nextSettings);
      setSavedSettings(clone(nextSettings));
      setBanners(nextBanners);
      setSavedBanners(clone(nextBanners));
      setSelectedBanner(0);
    } catch (loadError) {
      setError(
        `${errorMessage(loadError, "Unable to load site settings.")} If the site settings tables are not installed locally, run the approved local migration and seed first.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManage) {
      void Promise.resolve().then(load);
    }
  }, [canManage, load]);

  const dirty =
    tab === "banners"
      ? JSON.stringify(banners) !== JSON.stringify(savedBanners)
      : JSON.stringify(settings[tab]) !== JSON.stringify(savedSettings[tab]);
  const hasUnsavedChanges =
    JSON.stringify(settings) !== JSON.stringify(savedSettings) ||
    JSON.stringify(banners) !== JSON.stringify(savedBanners);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function updateField<
    K extends SettingsGroup,
    F extends keyof SiteSettingsData[K],
  >(
    group: K,
    field: F,
    value: SiteSettingsData[K][F]
  ) {
    setSettings((current) => ({
      ...current,
      [group]: {
        ...current[group],
        [field]: value,
      },
    }));
    setNotice(null);
  }

  function updateBanner(index: number, patch: Partial<SiteBanner>) {
    setBanners((current) =>
      current.map((banner, currentIndex) =>
        currentIndex === index ? { ...banner, ...patch } : banner
      )
    );
    setBannerFieldErrors((current) => {
      const next = { ...current };
      for (const field of Object.keys(patch)) delete next[field];
      if ("headline_km" in patch || "headline_en" in patch) {
        delete next.headline_km;
        delete next.headline_en;
      }
      return next;
    });
    setNotice(null);
  }

  async function handleUpload(
    file: File,
    kind: SiteMediaKind,
    key: string,
    onUploaded: (url: string) => void
  ) {
    const acceptedExtensions: Record<SiteMediaKind, string[]> = {
      logo: ["jpg", "jpeg", "png", "webp", "svg"],
      favicon: ["jpg", "jpeg", "png", "webp"],
      banner_image: ["jpg", "jpeg", "png", "webp"],
      banner_video: ["mp4", "webm"],
      poster: ["jpg", "jpeg", "png", "webp"],
      activity_image: ["jpg", "jpeg", "png", "webp"],
    };
    const acceptedMimeTypes: Record<SiteMediaKind, string[]> = {
      logo: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
      favicon: ["image/jpeg", "image/png", "image/webp"],
      banner_image: ["image/jpeg", "image/png", "image/webp"],
      banner_video: ["video/mp4", "video/webm"],
      poster: ["image/jpeg", "image/png", "image/webp"],
      activity_image: ["image/jpeg", "image/png", "image/webp"],
    };
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const maxBytes = kind === "banner_video" ? 15 * 1024 * 1024 : 5 * 1024 * 1024;
    if (
      !acceptedExtensions[kind].includes(extension) ||
      (file.type !== "" && !acceptedMimeTypes[kind].includes(file.type))
    ) {
      setError(
        kind === "logo"
          ? "Choose a JPG, PNG, WebP, or SVG logo."
          : kind === "banner_video"
            ? "Choose an MP4 or WebM video."
            : "Choose a JPG, PNG, or WebP image."
      );
      return;
    }
    if (file.size > maxBytes) {
      setError(
        kind === "banner_video"
          ? "Video files must be 15 MB or smaller."
          : "Image files must be 5 MB or smaller."
      );
      return;
    }

    setUploading(key);
    setError(null);
    try {
      const result = await uploadSiteMedia(file, kind);
      onUploaded(result.url);
      setNotice("Media uploaded. Save this tab to apply it to the storefront.");
    } catch (uploadError) {
      setError(errorMessage(uploadError, "Unable to upload this media file."));
    } finally {
      setUploading(null);
    }
  }

  async function saveCurrentTab() {
    setSaving(true);
    setError(null);
    setBannerFieldErrors({});
    setNotice(null);
    try {
      if (tab === "banners") {
        for (const [index, banner] of banners.entries()) {
          const errors: Record<string, string> = {};
          const mediaError = banner.media_url
            ? getMediaLinkError(banner.media_url)
            : "Add a media file or direct HTTPS link before saving.";
          if (mediaError) errors.media_url = mediaError;

          const original = savedBanners[index];
          for (const [field, value, previous] of [
            ["mobile_media_url", banner.mobile_media_url, original?.mobile_media_url],
            ["poster_url", banner.poster_url, original?.poster_url],
          ] as const) {
            if (!value) continue;
            if (/^(blob:|data:)/i.test(value)) {
              errors[field] =
                "Temporary browser media URLs cannot be saved. Upload the file or use a direct HTTPS link.";
            } else if (value !== previous && getMediaLinkError(value)) {
              errors[field] =
                getMediaLinkError(value) ?? "Use a direct HTTPS media link.";
            }
          }
          if (/^(blob:|data:)/i.test(banner.button_url)) {
            errors.button_url =
              "Temporary browser URLs cannot be used as a button link.";
          }
          if (Object.keys(errors).length > 0) {
            setSelectedBanner(index);
            setBannerErrorIndex(index);
            setBannerFieldErrors(errors);
            return;
          }
        }

        const saved = [...banners];
        for (const [index, banner] of banners.entries()) {
          setBannerErrorIndex(index);
          setSelectedBanner(index);
          const {
            id,
            media_type: _mediaType,
            starts_at: startsAt,
            ends_at: endsAt,
            ...fields
          } = banner;
          void _mediaType;
          const payload: SiteBannerPayload = {
            ...fields,
            sort_order: index,
            starts_at: toApiDate(startsAt),
            ends_at: toApiDate(endsAt),
          };
          saved[index] =
            id === null
              ? await createSiteBanner(payload)
              : await updateSiteBanner(id, payload);
          setBanners([...saved]);
          setSavedBanners((current) => {
            const next = [...current];
            next[index] = saved[index];
            return next;
          });
        }
        if (saved.length > 0 && saved.every((banner) => banner.id !== null)) {
          await reorderSiteBanners(
            saved.flatMap((banner) => (banner.id === null ? [] : [banner.id]))
          );
        }
        setBanners(saved);
        setSavedBanners(clone(saved));
        setBannerFieldErrors({});
      } else {
        switch (tab) {
          case "branding":
            await saveSiteSettings("branding", settings.branding);
            break;
          case "contact":
            await saveSiteSettings("contact", settings.contact);
            break;
          case "footer":
            await saveSiteSettings("footer", settings.footer);
            break;
          case "seo":
            await saveSiteSettings("seo", settings.seo);
            break;
        }
        switch (tab) {
          case "branding":
            setSavedSettings((current) => ({
              ...current,
              branding: clone(settings.branding),
            }));
            break;
          case "contact":
            setSavedSettings((current) => ({
              ...current,
              contact: clone(settings.contact),
            }));
            break;
          case "footer":
            setSavedSettings((current) => ({
              ...current,
              footer: clone(settings.footer),
            }));
            break;
          case "seo":
            setSavedSettings((current) => ({
              ...current,
              seo: clone(settings.seo),
            }));
            break;
        }
      }
      setNotice("Site settings saved.");
    } catch (saveError) {
      if (tab === "banners" && saveError instanceof SiteSettingsRequestError) {
        setBannerFieldErrors(saveError.fieldErrors);
        if (Object.keys(saveError.fieldErrors).length === 0) {
          setError(
            `The banner save was rejected with HTTP ${saveError.status}, but the API returned no field details.`
          );
        }
      } else {
        setError(errorMessage(saveError, "Unable to save site settings."));
      }
    } finally {
      setSaving(false);
    }
  }

  function discardBanners() {
    setBanners(clone(savedBanners));
    setSelectedBanner(0);
    setBannerFieldErrors({});
    setBannerErrorIndex(null);
    setError(null);
    setNotice(null);
  }

  function requestRemoveBanner(index: number) {
    const banner = banners[index];
    if (!banner) return;
    if (banner.id === null) {
      setBanners((current) =>
        current.filter((_, currentIndex) => currentIndex !== index)
      );
      setSelectedBanner((current) =>
        Math.max(0, Math.min(current, banners.length - 2))
      );
      return;
    }
    setDeleteBannerIndex(index);
  }

  async function confirmRemoveBanner() {
    if (deleteBannerIndex === null) return;
    const banner = banners[deleteBannerIndex];
    if (!banner) {
      setDeleteBannerIndex(null);
      return;
    }

    setError(null);
    setDeletingBanner(true);
    try {
      if (banner.id !== null) {
        await deleteSiteBanner(banner.id);
        setSavedBanners((current) =>
          current.filter((saved) => saved.id !== banner.id)
        );
      }
      setBanners((current) =>
        current.filter((_, currentIndex) => currentIndex !== deleteBannerIndex)
      );
      setSelectedBanner((current) =>
        Math.max(0, Math.min(current, banners.length - 2))
      );
      setNotice(
        banner.id === null ? null : "Banner deleted. Uploaded media was kept."
      );
      setDeleteBannerIndex(null);
    } catch (deleteError) {
      setError(errorMessage(deleteError, "Unable to delete this banner."));
      setDeleteBannerIndex(null);
    } finally {
      setDeletingBanner(false);
    }
  }

  function moveBanner(from: number, to: number) {
    if (to < 0 || to >= banners.length || from === to) return;
    setBanners((current) => {
      const next = [...current];
      const [moving] = next.splice(from, 1);
      next.splice(to, 0, moving);
      return next.map((banner, index) => ({ ...banner, sort_order: index }));
    });
    setSelectedBanner(to);
  }

  if (!canManage) {
    return (
      <Card className="p-8">
        <h1 className="text-2xl font-semibold text-foreground">
          {t("Site Settings")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Only Admin and Super Admin roles can manage site settings.")}
        </p>
      </Card>
    );
  }

  const activeBanner = banners[selectedBanner];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={t("Site Settings")}
        description={t(
          "Manage the banners, branding, contact details, footer, and SEO shown on the public store."
        )}
        actions={
          tab !== "banners" ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void saveCurrentTab()}
              disabled={loading || saving || uploading !== null || !dirty}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {saving ? t("Saving...") : t("Save changes")}
            </Button>
          ) : null
        }
      />

      <NoticeAlert
        message={notice}
        variant="info"
        onDismiss={() => setNotice(null)}
      />
      <NoticeAlert
        message={error}
        variant="destructive"
        onRetry={loading ? undefined : () => void load()}
      />

      <Card className="gap-0 py-0">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as SettingsTab)}
          className="gap-0"
        >
          <TabsList
            variant="line"
            aria-label={t("Site settings sections")}
            className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border px-3 pt-3 pb-0 sm:px-5"
          >
            {TABS.map((item) => (
              <TabsTrigger
                key={item.id}
                value={item.id}
                className="min-h-11 flex-none rounded-t-lg rounded-b-none px-4 text-sm font-semibold data-active:bg-muted/70 data-active:text-primary after:bg-primary"
              >
                {t(item.label)}
                {item.id === tab && dirty ? (
                  <span className="ml-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle" />
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="min-h-96 p-4 sm:p-6">
            {loading ? (
              <div className="flex min-h-72 items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t("Loading site settings...")}
              </div>
            ) : error && banners.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {t("Site settings are unavailable until the API responds.")}
              </p>
            ) : (
              <>
                <TabsContent value="banners" className="space-y-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-foreground">
                        {t("Hero banners")}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t("Reorder, schedule, and preview the storefront hero banners.")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setBanners((current) => [...current, emptyBanner()]);
                        setSelectedBanner(banners.length);
                        setBannerFieldErrors({});
                        setBannerErrorIndex(null);
                      }}
                      className="rounded-lg text-primary"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      {t("Add banner")}
                    </Button>
                  </div>

                  {Object.keys(bannerFieldErrors).length > 0 ? (
                    <BannerValidationSummary
                      errors={bannerFieldErrors}
                      bannerNumber={
                        bannerErrorIndex === null ? null : bannerErrorIndex + 1
                      }
                    />
                  ) : null}

                  <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.8fr)]">
                    <div className="space-y-5">
                      <BannerList
                        banners={banners}
                        language={language}
                        selectedIndex={selectedBanner}
                        draggedIndex={draggedIndex}
                        onSelect={setSelectedBanner}
                        onDragStart={setDraggedIndex}
                        onDrop={(index) => {
                          if (draggedIndex !== null) moveBanner(draggedIndex, index);
                          setDraggedIndex(null);
                        }}
                        onDragEnd={() => setDraggedIndex(null)}
                      />
                      {activeBanner ? (
                        <BannerEditor
                          banner={activeBanner}
                          language={language}
                          index={selectedBanner}
                          bannerCount={banners.length}
                          uploading={uploading}
                          fieldErrors={
                            bannerErrorIndex === selectedBanner
                              ? bannerFieldErrors
                              : {}
                          }
                          onChange={(patch) => updateBanner(selectedBanner, patch)}
                          onMove={(to) => moveBanner(selectedBanner, to)}
                          onRemove={() => requestRemoveBanner(selectedBanner)}
                          onUpload={(file, kind, key, onUploaded) =>
                            void handleUpload(file, kind, key, onUploaded)
                          }
                        />
                      ) : (
                        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                          {t("No banners yet. Add one to configure the storefront hero.")}
                        </div>
                      )}
                    </div>
                    {activeBanner ? (
                      <BannerPreview banner={activeBanner} language={language} />
                    ) : null}
                  </div>
                </TabsContent>

                {(["branding", "contact", "footer", "seo"] as const).map((groupTab) => (
                  <TabsContent key={groupTab} value={groupTab}>
                    <SettingsEditor
                      tab={groupTab}
                      settings={settings}
                      uploading={uploading}
                      onChange={updateField}
                      onUpload={(file, kind, key, onUploaded) =>
                        void handleUpload(file, kind, key, onUploaded)
                      }
                    />
                  </TabsContent>
                ))}
              </>
            )}
          </div>
        </Tabs>

        {!loading && hasUnsavedChanges && tab !== "banners" ? (
          <div
            role="status"
            className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200 sm:px-6"
          >
            {t(
              "You have unsaved changes. Use Save changes in each edited section before leaving the page."
            )}
          </div>
        ) : null}
      </Card>

      {!loading && tab === "banners" && dirty ? (
        <div
          role="status"
          className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg backdrop-blur dark:border-amber-900/70 dark:bg-amber-950/90"
        >
          <span className="text-sm font-semibold text-amber-900 dark:text-amber-100">
            {t("Unsaved changes")}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={discardBanners}
              disabled={saving || uploading !== null}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {t("Discard")}
            </Button>
            <Button
              type="button"
              onClick={() => void saveCurrentTab()}
              disabled={saving || uploading !== null}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {saving ? t("Saving...") : t("Save banners")}
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleteBannerIndex !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteBannerIndex(null);
        }}
        title="Delete banner"
        description={t("Delete this banner? Its uploaded media will be kept.")}
        loading={deletingBanner}
        onConfirm={confirmRemoveBanner}
      />
    </div>
  );
}
