"use client";

import Image from "next/image";
import { type DragEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import {
  dateTimeLocal,
  TextAreaField,
  TextField,
} from "@/modules/site-settings/site-settings-fields";
import { detectMediaType, MediaInput } from "@/components/shared/media-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useText, type Language } from "@/lib/i18n";
import type { SiteBanner, SiteMediaKind } from "@/modules/site-settings/site-settings.types";

export function BannerList({
  banners,
  language,
  selectedIndex,
  draggedIndex,
  onSelect,
  onDragStart,
  onDrop,
  onDragEnd,
}: {
  banners: SiteBanner[];
  language: Language;
  selectedIndex: number;
  draggedIndex: number | null;
  onSelect: (index: number) => void;
  onDragStart: (index: number) => void;
  onDrop: (index: number) => void;
  onDragEnd: () => void;
}) {
  const t = useText();
  if (banners.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
        {t("No banners have been created.")}
      </p>
    );
  }

  return (
    <ul className="space-y-2" aria-label={t("Banner order")}>
      {banners.map((banner, index) => (
        <li
          key={banner.id ?? `new-${index}`}
          draggable
          onDragStart={(event: DragEvent<HTMLLIElement>) => {
            event.dataTransfer.effectAllowed = "move";
            onDragStart(index);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            onDrop(index);
          }}
          onDragEnd={onDragEnd}
          className={`rounded-xl border transition ${
            draggedIndex === index
              ? "border-primary opacity-60"
              : selectedIndex === index
                ? "border-primary bg-muted/60"
                : "border-border bg-card"
          }`}
        >
          <div className="flex items-center gap-2 p-2.5">
            <GripVertical
              className="size-4 shrink-0 cursor-grab text-muted-foreground"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => onSelect(index)}
              className="min-w-0 flex-1 text-left"
            >
              <span lang={language} className="block truncate text-sm font-semibold text-foreground">
                {(language === "km" ? banner.headline_km : banner.headline_en) ||
                  (language === "km" ? `បដាទី ${index + 1}` : `Banner ${index + 1}`)}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {banner.media_type === "video" ? t("Video") : t("Image")} ·{" "}
                {banner.is_active ? t("Active") : t("Inactive")}
              </span>
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BannerEditor({
  banner,
  language,
  index,
  bannerCount,
  uploading,
  fieldErrors,
  onChange,
  onMove,
  onRemove,
  onUpload,
}: {
  banner: SiteBanner;
  language: Language;
  index: number;
  bannerCount: number;
  uploading: string | null;
  fieldErrors: Record<string, string>;
  onChange: (patch: Partial<SiteBanner>) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
  onUpload: (
    file: File,
    kind: SiteMediaKind,
    key: string,
    onUploaded: (url: string) => void
  ) => void;
}) {
  const t = useText();
  const prefix = `banner-${banner.id ?? `new-${index}`}`;
  const detectedType = detectMediaType(banner.media_url);
  const isKhmer = language === "km";
  const headline = isKhmer ? banner.headline_km : banner.headline_en;

  return (
    <section className="space-y-5 rounded-2xl border border-border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 lang={language} className="font-semibold text-foreground">
          {headline || (isKhmer ? `បដាទី ${index + 1}` : `Banner ${index + 1}`)}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 text-sm font-medium text-foreground">
            <Checkbox
              checked={banner.is_active}
              onCheckedChange={(checked) => onChange({ is_active: checked === true })}
            />
            {t("Active")}
          </label>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`${t("Move banner")} ${index + 1} ${t("up")}`}
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`${t("Move banner")} ${index + 1} ${t("down")}`}
            disabled={index === bannerCount - 1}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDown className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="icon"
            aria-label={`${t("Delete banner")} ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <MediaInput
        id={`${prefix}-media`}
        label="Media"
        value={banner.media_url}
        uploading={uploading === `${prefix}-media`}
        error={fieldErrors.media_url}
        onChange={(value) =>
          onChange({
            media_url: value,
            media_type: detectMediaType(value) ?? banner.media_type,
            poster_url:
              detectMediaType(value) === "video" ? banner.poster_url : null,
          })
        }
        onUpload={onUpload}
      />

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{t("Text")}</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Add a headline in Khmer or English; one language is enough.")}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl bg-muted/45 p-3">
            <h5 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Khmer")}</h5>
            <TextField id={`${prefix}-headline-km`} lang="km" label="Headline" value={banner.headline_km} error={fieldErrors.headline_km} onChange={(value) => onChange({ headline_km: value })} />
            <TextAreaField id={`${prefix}-subtitle-km`} lang="km" label="Subtitle" value={banner.subtitle_km} error={fieldErrors.subtitle_km} onChange={(value) => onChange({ subtitle_km: value })} />
            <TextField id={`${prefix}-button-text-km`} lang="km" label="Button text" value={banner.button_text_km} error={fieldErrors.button_text_km} onChange={(value) => onChange({ button_text_km: value })} />
          </div>
          <div className="space-y-3 rounded-xl bg-muted/45 p-3">
            <h5 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("English")}</h5>
            <TextField id={`${prefix}-headline-en`} label="Headline" value={banner.headline_en} error={fieldErrors.headline_en} onChange={(value) => onChange({ headline_en: value })} />
            <TextAreaField id={`${prefix}-subtitle-en`} label="Subtitle" value={banner.subtitle_en} error={fieldErrors.subtitle_en} onChange={(value) => onChange({ subtitle_en: value })} />
            <TextField id={`${prefix}-button-text-en`} label="Button text" value={banner.button_text_en} error={fieldErrors.button_text_en} onChange={(value) => onChange({ button_text_en: value })} />
          </div>
          <TextField
            label="Button URL (HTTPS or /relative-path)"
            value={banner.button_url}
            error={fieldErrors.button_url}
            onChange={(value) => onChange({ button_url: value })}
          />
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-sm font-medium text-foreground">{t("Text alignment")}</span>
        <div role="group" aria-label={t("Banner text alignment")} className="inline-flex rounded-lg bg-muted p-1">
          {(["left", "center", "right"] as const).map((alignment) => (
            <button
              key={alignment}
              type="button"
              aria-pressed={banner.text_align === alignment}
              onClick={() => onChange({ text_align: alignment })}
              className={`min-h-9 rounded-md px-3 text-sm font-medium capitalize transition ${
                banner.text_align === alignment
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(alignment)}
            </button>
          ))}
        </div>
      </div>

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer select-none text-sm font-semibold text-foreground">
          {t("More text options")}
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField lang="km" label="Eyebrow (Khmer)" value={banner.eyebrow_km} error={fieldErrors.eyebrow_km} onChange={(value) => onChange({ eyebrow_km: value })} />
          <TextField label="Eyebrow (English)" value={banner.eyebrow_en} error={fieldErrors.eyebrow_en} onChange={(value) => onChange({ eyebrow_en: value })} />
        </div>
      </details>

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer select-none text-sm font-semibold text-foreground">
          {t("Advanced options")}
        </summary>
        <div className="mt-4 space-y-4">
          <MediaInput
            id={`${prefix}-mobile-media`}
            label="Mobile media"
            optional
            value={banner.mobile_media_url}
            uploading={uploading === `${prefix}-mobile-media`}
            error={fieldErrors.mobile_media_url}
            onChange={(value) => onChange({ mobile_media_url: value || null })}
            onUpload={onUpload}
          />
          {detectedType === "video" ? (
            <MediaInput
              id={`${prefix}-poster`}
              label="Poster / fallback image"
              optional
              allowVideo={false}
              imageUploadKind="poster"
              value={banner.poster_url}
              uploading={uploading === `${prefix}-poster`}
              error={fieldErrors.poster_url}
              onChange={(value) => onChange({ poster_url: value || null })}
              onUpload={onUpload}
            />
          ) : null}
          <div>
            <label htmlFor={`${prefix}-overlay`} className="flex items-center justify-between text-sm font-medium text-foreground">
              <span>{t("Overlay darkness")}</span>
              <span className="text-xs text-muted-foreground">{banner.overlay_opacity}%</span>
            </label>
            <input
              id={`${prefix}-overlay`}
              type="range"
              min="0"
              max="80"
              value={banner.overlay_opacity}
              onChange={(event) => onChange({ overlay_opacity: Number(event.target.value) })}
              className="mt-3 w-full accent-primary"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Starts at"
              type="datetime-local"
              value={dateTimeLocal(banner.starts_at)}
              error={fieldErrors.starts_at}
              onChange={(value) => onChange({ starts_at: value || null })}
            />
            <TextField
              label="Ends at"
              type="datetime-local"
              value={dateTimeLocal(banner.ends_at)}
              error={fieldErrors.ends_at}
              onChange={(value) => onChange({ ends_at: value || null })}
            />
          </div>
        </div>
      </details>
    </section>
  );
}

export function BannerPreview({
  banner,
  language,
}: {
  banner: SiteBanner;
  language: Language;
}) {
  const t = useText();
  const mobileSrc = banner.mobile_media_url || banner.media_url;
  return (
    <aside className="space-y-4">
      <div>
        <h3 className="font-semibold text-foreground">{t("Live preview")}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Preview updates as you edit; it is not published until saved.")}
        </p>
      </div>
      <PreviewFrame
        title="Desktop"
        banner={banner}
        language={language}
        media={banner.media_url}
        className="aspect-[16/7]"
      />
      <PreviewFrame
        title="Mobile"
        banner={banner}
        language={language}
        media={mobileSrc}
        className="mx-auto aspect-[9/14] max-w-[16rem]"
      />
    </aside>
  );
}

export function BannerValidationSummary({
  errors,
  bannerNumber,
}: {
  errors: Record<string, string>;
  bannerNumber: number | null;
}) {
  const t = useText();
  const fieldLabels: Record<string, string> = {
    media_url: "Media",
    mobile_media_url: "Mobile media",
    poster_url: "Poster image",
    eyebrow_km: "Khmer eyebrow",
    eyebrow_en: "English eyebrow",
    headline_km: "Khmer headline",
    headline_en: "English headline",
    subtitle_km: "Khmer subtitle",
    subtitle_en: "English subtitle",
    button_text_km: "Khmer button text",
    button_text_en: "English button text",
    button_url: "Button URL",
    text_align: "Text alignment",
    overlay_opacity: "Overlay darkness",
    starts_at: "Starts at",
    ends_at: "Ends at",
  };
  return (
    <Alert variant="destructive">
      <AlertTitle>
        {t("Please fix these banner fields")}
        {bannerNumber ? ` (${t("banner")} ${bannerNumber})` : ""}:
      </AlertTitle>
      <AlertDescription>
        <ul className="mt-1 list-inside list-disc space-y-1">
          {Object.entries(errors).map(([field, message]) => (
            <li key={field}>
              <span className="font-medium">{t(fieldLabels[field] ?? field)}:</span>{" "}
              {t(message)}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function PreviewFrame({
  title,
  banner,
  language,
  media,
  className,
}: {
  title: string;
  banner: SiteBanner;
  language: Language;
  media: string;
  className: string;
}) {
  const t = useText();
  const isKhmer = language === "km";
  const eyebrow = isKhmer ? banner.eyebrow_km : banner.eyebrow_en;
  const headline = isKhmer ? banner.headline_km : banner.headline_en;
  const subtitle = isKhmer ? banner.subtitle_km : banner.subtitle_en;
  const buttonText = isKhmer ? banner.button_text_km : banner.button_text_en;
  const textAlign =
    banner.text_align === "center"
      ? "items-center text-center"
      : banner.text_align === "right"
        ? "items-end text-right"
        : "items-start text-left";
  const previewType = detectMediaType(media) ?? banner.media_type;
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t(title)}</p>
      <div className={`relative isolate overflow-hidden rounded-xl border border-border bg-muted ${className}`}>
        {media && previewType === "video" ? (
          <video
            src={media}
            poster={banner.poster_url || undefined}
            muted
            loop
            playsInline
            autoPlay
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : media ? (
          <Image
            src={media}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 600px"
            className="object-cover"
          />
        ) : null}
        <div
          className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent"
          style={{ opacity: banner.overlay_opacity / 80 }}
        />
        <div className={`absolute inset-0 flex flex-col justify-center gap-1 p-4 text-white sm:p-6 ${textAlign}`}>
          <span
            lang={language}
            className="text-[9px] font-semibold uppercase tracking-[0.18em] text-cyan-100 sm:text-xs"
          >
            {eyebrow || (isKhmer ? "ការប្រមូលថ្មី" : "New collection")}
          </span>
          <span
            lang={language}
            className="max-w-[90%] text-lg font-bold leading-tight sm:text-2xl"
          >
            {headline || (isKhmer ? "ចំណងជើងបដា" : "Banner headline")}
          </span>
          {subtitle ? (
            <span
              lang={language}
              className="max-w-[90%] text-[10px] text-white/85 sm:text-xs"
            >
              {subtitle}
            </span>
          ) : null}
          {buttonText ? (
            <span
              lang={language}
              className="mt-1 inline-flex rounded-md bg-primary px-2.5 py-1 text-[9px] font-semibold sm:text-xs"
            >
              {buttonText}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
