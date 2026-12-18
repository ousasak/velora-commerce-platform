"use client";

import Image from "next/image";
import { type ChangeEvent, type HTMLInputTypeAttribute } from "react";
import { Loader2, Upload } from "lucide-react";
import { FormField } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useText } from "@/lib/i18n";
import type { SiteMediaKind } from "@/modules/site-settings/site-settings.types";

export function dateTimeLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function toApiDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function policyLabel(
  key: "privacy" | "returns" | "shipping" | "terms"
): string {
  return {
    privacy: "Privacy policy URL",
    returns: "Returns policy URL",
    shipping: "Shipping policy URL",
    terms: "Terms URL",
  }[key];
}

export function MediaPicker({
  id,
  label,
  value,
  kind,
  required = false,
  uploading,
  onChange,
  onUpload,
}: {
  id: string;
  label: string;
  value: string | null;
  kind: SiteMediaKind;
  required?: boolean;
  uploading: boolean;
  onChange: (value: string) => void;
  onUpload: (
    file: File,
    kind: SiteMediaKind,
    key: string,
    onUploaded: (url: string) => void
  ) => void;
}) {
  const t = useText();
  const accept =
    kind === "logo"
      ? ".jpg,.jpeg,.png,.webp,.svg"
      : kind === "banner_video"
        ? ".mp4,.webm"
        : ".jpg,.jpeg,.png,.webp";
  const isVideo = kind === "banner_video";

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onUpload(file, kind, id, onChange);
  }

  return (
    <div className="min-w-0 rounded-xl border border-border bg-muted/45 p-3">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {t(label)}
      </label>
      <div className="relative mt-2 flex min-h-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-card">
        {value ? (
          isVideo ? (
            <video
              src={value}
              muted
              playsInline
              controls
              className="max-h-44 w-full object-contain"
            />
          ) : (
            <Image
              src={value}
              alt={`${t(label)} ${t("preview")}`}
              width={280}
              height={160}
              unoptimized
              className="max-h-40 w-auto max-w-full object-contain"
              style={{ width: "auto", height: "auto" }}
            />
          )
        ) : (
          <span className="px-3 text-center text-xs text-muted-foreground">
            {t("No media selected")}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary hover:bg-muted ${
            uploading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {uploading ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-3.5" aria-hidden="true" />
          )}
          {uploading ? t("Uploading...") : value ? t("Replace media") : t("Choose media")}
        </label>
        {value && !required ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange("")}
            className="text-xs font-semibold text-destructive hover:bg-destructive/10"
          >
            {t("Remove")}
          </Button>
        ) : null}
        <span className="text-[11px] text-muted-foreground">
          {isVideo ? t("MP4 / WebM · max 15 MB") : t("JPG / PNG / WebP · max 5 MB")}
          {kind === "logo" ? ` · ${t("SVG allowed")}` : ""}
        </span>
      </div>
      <input
        id={id}
        type="file"
        accept={accept}
        onChange={selectFile}
        disabled={uploading}
        className="sr-only"
        aria-label={`${t("Choose")} ${t(label).toLowerCase()}`}
      />
    </div>
  );
}

export function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const t = useText();
  return (
    <div>
      <h2 className="text-xl font-semibold text-foreground">{t(title)}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t(description)}</p>
    </div>
  );
}

export function TextField({
  id: suppliedId,
  lang,
  label,
  value,
  onChange,
  type = "text",
  hint,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: HTMLInputTypeAttribute;
  hint?: string;
  error?: string;
  id?: string;
  lang?: string;
}) {
  const id =
    suppliedId ??
    `site-setting-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <FormField label={label} htmlFor={id} hint={hint} error={error}>
      <Input
        id={id}
        lang={lang}
        type={type}
        value={value}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
        className="bg-card"
      />
    </FormField>
  );
}

export function TextAreaField({
  id: suppliedId,
  lang,
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  id?: string;
  lang?: string;
}) {
  const id =
    suppliedId ??
    `site-setting-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <Textarea
        id={id}
        lang={lang}
        rows={3}
        value={value}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
        className="resize-y bg-card"
      />
    </FormField>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useText();
  const id = `color-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <FormField label={label} htmlFor={id}>
      <div className="flex h-10 items-center gap-2 rounded-lg border border-input bg-card px-2">
        <input
          id={id}
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#0077b6"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label={t(label)}
        />
        <span className="font-mono text-xs text-muted-foreground">{value}</span>
      </div>
    </FormField>
  );
}
