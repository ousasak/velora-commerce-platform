"use client";

import Image from "next/image";
import { useId, useState, type ChangeEvent } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { useText } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SiteMediaKind } from "@/modules/site-settings/site-settings.types";

type MediaType = "image" | "video";
type InputMode = "upload" | "link";

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const VIDEO_EXTENSIONS = ["mp4", "webm"];
const FILE_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

function extensionFromPath(path: string): string {
  return path.split(".").pop()?.toLowerCase() ?? "";
}

export function detectMediaType(url: string): MediaType | null {
  const path = url.split(/[?#]/, 1)[0] ?? "";
  const extension = extensionFromPath(path);
  if (IMAGE_EXTENSIONS.includes(extension)) return "image";
  if (VIDEO_EXTENSIONS.includes(extension)) return "video";
  return null;
}

export function getMediaLinkError(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "Use a direct HTTPS link.";
    if (url.username || url.password) return "Links with embedded credentials are not allowed.";
    if (!detectMediaType(url.pathname)) {
      return "Use a JPG, JPEG, PNG, WebP, MP4, or WebM file link.";
    }
    return null;
  } catch {
    return "Enter a valid HTTPS link.";
  }
}

export function MediaInput({
  id,
  label,
  value,
  uploading,
  error,
  allowVideo = true,
  optional = false,
  imageUploadKind = "banner_image",
  onChange,
  onUpload,
}: {
  id: string;
  label: string;
  value: string | null;
  uploading: boolean;
  error?: string;
  allowVideo?: boolean;
  optional?: boolean;
  imageUploadKind?: SiteMediaKind;
  onChange: (value: string) => void;
  onUpload: (
    file: File,
    kind: SiteMediaKind,
    key: string,
    onUploaded: (url: string) => void
  ) => void;
}) {
  const t = useText();
  const generatedId = useId();
  const [mode, setMode] = useState<InputMode>("upload");
  const [clientError, setClientError] = useState<string | null>(null);
  const inputId = `${id}-${generatedId.replace(/:/g, "")}`;
  const mediaType = value ? detectMediaType(value) : null;
  const fileAccept = allowVideo
    ? ".jpg,.jpeg,.png,.webp,.mp4,.webm"
    : ".jpg,.jpeg,.png,.webp";
  const fieldError = clientError ?? error;

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const extension = extensionFromPath(file.name);
    const isVideo = VIDEO_EXTENSIONS.includes(extension);
    const maxBytes = isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024;
    if (
      !FILE_MIME_TYPES[extension] ||
      (!allowVideo && isVideo) ||
      (file.type !== "" && file.type !== FILE_MIME_TYPES[extension])
    ) {
      setClientError(
        allowVideo
          ? "Choose a JPG, JPEG, PNG, WebP, MP4, or WebM file."
          : "Choose a JPG, JPEG, PNG, or WebP image."
      );
      return;
    }
    if (file.size > maxBytes) {
      setClientError(
        isVideo
          ? "Video files must be 15 MB or smaller."
          : "Image files must be 5 MB or smaller."
      );
      return;
    }

    setClientError(null);
    onUpload(
      file,
      isVideo ? "banner_video" : imageUploadKind,
      id,
      onChange
    );
  }

  function updateLink(value: string) {
    setClientError(getMediaLinkError(value));
    onChange(value);
  }

  const previewSrc =
    value && !/^(blob:|data:)/i.test(value) ? value : null;

  return (
    <section
      aria-label={t(label)}
      className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">
          {t(label)}
          {optional ? (
            <span className="ml-1 font-normal text-muted-foreground">
              ({t("optional")})
            </span>
          ) : null}
        </h4>
        <div
          role="radiogroup"
          aria-label={`${t(label)} ${t("input method")}`}
          className="inline-flex rounded-lg bg-muted p-1"
        >
          {(
            [
              ["upload", "Upload file"],
              ["link", "Paste link"],
            ] as const
          ).map(([valueMode, caption]) => (
            <button
              key={valueMode}
              type="button"
              role="radio"
              aria-checked={mode === valueMode}
              onClick={() => {
                setMode(valueMode);
                setClientError(null);
              }}
              className={`min-h-8 rounded-md px-2.5 text-xs font-medium transition ${
                mode === valueMode
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(caption)}
            </button>
          ))}
        </div>
      </div>

      {mode === "upload" ? (
        <label
          htmlFor={inputId}
          className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-primary/40 bg-muted/45 px-3 py-2 text-sm font-medium text-primary hover:bg-muted ${
            uploading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-4" aria-hidden="true" />
          )}
          {uploading ? t("Uploading...") : t("Choose a file")}
          <input
            id={inputId}
            type="file"
            accept={fileAccept}
            onChange={selectFile}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      ) : (
        <div>
          <label htmlFor={`${inputId}-url`} className="sr-only">
            {t(label)} HTTPS URL
          </label>
          <Input
            id={`${inputId}-url`}
            type="url"
            inputMode="url"
            autoComplete="url"
            value={value ?? ""}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={`${inputId}-hint ${inputId}-error`}
            onChange={(event) => updateLink(event.target.value)}
            placeholder="https://example.com/banner.webp"
            className="min-h-11 bg-card"
          />
          <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-muted-foreground">
            {t(
              "YouTube/Facebook links will not work as background. Use a direct file link."
            )}
          </p>
        </div>
      )}

      {previewSrc ? (
        <div className="relative aspect-[16/7] overflow-hidden rounded-lg border border-border bg-muted">
          {mediaType === "video" ? (
            <video
              src={previewSrc}
              muted
              loop
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-contain"
            />
          ) : (
            <Image
              src={previewSrc}
              alt={`${t(label)} ${t("preview")}`}
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 600px"
              className="object-contain"
            />
          )}
          <Badge
            variant="secondary"
            className="absolute top-2 left-2 bg-slate-900/75 text-white"
          >
            {mediaType === "video"
              ? t("Video")
              : mediaType === "image"
                ? t("Image")
                : t("Unsupported")}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setClientError(null);
              onChange("");
            }}
            className="absolute top-2 right-2 rounded-full bg-card/95 shadow"
          >
            <X className="size-3.5" aria-hidden="true" />
            {t("Remove")}
          </Button>
        </div>
      ) : (
        <p className="rounded-lg bg-muted/50 px-3 py-4 text-center text-xs text-muted-foreground">
          {optional
            ? t("No media selected (optional).")
            : t("Select or link media before saving.")}
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        {t("Images")}: 5 MB {t("max")} · {t("Videos")}: 15 MB {t("max")}
      </p>
      <p
        id={`${inputId}-error`}
        role={fieldError ? "alert" : undefined}
        className={`text-xs ${fieldError ? "text-destructive" : "sr-only"}`}
      >
        {fieldError ? t(fieldError) : ""}
      </p>
    </section>
  );
}
