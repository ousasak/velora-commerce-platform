"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  ColorField,
  MediaPicker,
  moveItem,
  policyLabel,
  SectionHeading,
  TextAreaField,
  TextField,
} from "@/modules/site-settings/site-settings-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useText } from "@/lib/i18n";
import type {
  SettingsGroup,
  SiteMediaKind,
  SiteSettingsData,
} from "@/modules/site-settings/site-settings.types";

export function SettingsEditor({
  tab,
  settings,
  uploading,
  onChange,
  onUpload,
}: {
  tab: SettingsGroup;
  settings: SiteSettingsData;
  uploading: string | null;
  onChange: <K extends SettingsGroup, F extends keyof SiteSettingsData[K]>(
    group: K,
    field: F,
    value: SiteSettingsData[K][F]
  ) => void;
  onUpload: (
    file: File,
    kind: SiteMediaKind,
    key: string,
    onUploaded: (url: string) => void
  ) => void;
}) {
  const t = useText();

  if (tab === "branding") {
    const branding = settings.branding;
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Branding"
          description="Choose storefront logos, favicon, and brand colors."
        />
        <div className="grid gap-5 md:grid-cols-2">
          <MediaPicker
            id="branding-logo-light"
            label="Light logo"
            value={branding.logo_light}
            kind="logo"
            uploading={uploading === "branding-logo-light"}
            onChange={(value) => onChange("branding", "logo_light", value)}
            onUpload={onUpload}
          />
          <MediaPicker
            id="branding-logo-dark"
            label="Dark logo (optional)"
            value={branding.logo_dark}
            kind="logo"
            uploading={uploading === "branding-logo-dark"}
            onChange={(value) => onChange("branding", "logo_dark", value)}
            onUpload={onUpload}
          />
          <MediaPicker
            id="branding-favicon"
            label="Favicon"
            value={branding.favicon}
            kind="favicon"
            uploading={uploading === "branding-favicon"}
            onChange={(value) => onChange("branding", "favicon", value)}
            onUpload={onUpload}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField
              label="Primary color"
              value={branding.primary_color}
              onChange={(value) =>
                onChange("branding", "primary_color", value)
              }
            />
            <ColorField
              label="Secondary color"
              value={branding.secondary_color}
              onChange={(value) =>
                onChange("branding", "secondary_color", value)
              }
            />
          </div>
        </div>
        <p className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
          {t(
            "Brand colors are saved for later use; they will only affect storefront areas that already support theming."
          )}
        </p>
      </div>
    );
  }

  if (tab === "contact") {
    const contact = settings.contact;
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Contact & Social"
          description="Manage the contact details and social profiles shown to customers."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Phone" value={contact.phone} onChange={(value) => onChange("contact", "phone", value)} />
          <TextField label="Email" type="email" value={contact.email} onChange={(value) => onChange("contact", "email", value)} />
          <TextField label="WhatsApp link" type="url" value={contact.whatsapp_url} onChange={(value) => onChange("contact", "whatsapp_url", value)} />
          <TextField label="Google Maps link" type="url" value={contact.map_url} onChange={(value) => onChange("contact", "map_url", value)} />
          <TextField label="Facebook page URL" type="url" value={contact.facebook_url} onChange={(value) => onChange("contact", "facebook_url", value)} />
          <TextField label="Instagram URL" type="url" value={contact.instagram_url} onChange={(value) => onChange("contact", "instagram_url", value)} />
          <TextField label="TikTok URL" type="url" value={contact.tiktok_url} onChange={(value) => onChange("contact", "tiktok_url", value)} />
          <TextField label="Telegram channel URL" type="url" value={contact.telegram_url} onChange={(value) => onChange("contact", "telegram_url", value)} />
          <TextAreaField lang="km" label="Address (Khmer)" value={contact.address_km} onChange={(value) => onChange("contact", "address_km", value)} />
          <TextAreaField label="Address (English)" value={contact.address_en} onChange={(value) => onChange("contact", "address_en", value)} />
          <TextAreaField lang="km" label="Business hours (Khmer)" value={contact.business_hours_km} onChange={(value) => onChange("contact", "business_hours_km", value)} />
          <TextAreaField label="Business hours (English)" value={contact.business_hours_en} onChange={(value) => onChange("contact", "business_hours_en", value)} />
        </div>
      </div>
    );
  }

  if (tab === "footer") {
    const footer = settings.footer;
    const paymentMethods = [
      ["aba", "ABA"],
      ["acleda", "ACLEDA"],
      ["wing", "Wing"],
      ["khqr", "KHQR"],
      ["cash_on_delivery", "Cash on delivery"],
    ] as const;
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Footer"
          description="Edit the about text, link groups, payment options, and copyright."
        />
        <div className="grid gap-4 md:grid-cols-2">
          <TextAreaField lang="km" label="About text (Khmer)" value={footer.about_km} onChange={(value) => onChange("footer", "about_km", value)} />
          <TextAreaField label="About text (English)" value={footer.about_en} onChange={(value) => onChange("footer", "about_en", value)} />
        </div>
        <section className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-foreground">{t("Quick links")}</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                onChange("footer", "quick_links", [
                  ...footer.quick_links,
                  { label_km: "", label_en: "", url: "" },
                ])
              }
              className="text-primary"
            >
              <Plus className="size-4" aria-hidden="true" />
              {t("Add link")}
            </Button>
          </div>
          {footer.quick_links.map((link, index) => (
            <div key={`${index}-${link.url}`} className="grid gap-3 rounded-lg bg-muted/45 p-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
              <TextField id={`footer-link-${index}-km`} lang="km" label="Label (Khmer)" value={link.label_km} onChange={(value) => onChange("footer", "quick_links", footer.quick_links.map((item, i) => i === index ? { ...item, label_km: value } : item))} />
              <TextField id={`footer-link-${index}-en`} label="Label (English)" value={link.label_en} onChange={(value) => onChange("footer", "quick_links", footer.quick_links.map((item, i) => i === index ? { ...item, label_en: value } : item))} />
              <TextField id={`footer-link-${index}-url`} label="URL" value={link.url} onChange={(value) => onChange("footer", "quick_links", footer.quick_links.map((item, i) => i === index ? { ...item, url: value } : item))} />
              <div className="flex items-end gap-1 pb-0.5">
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`${t("Move quick link")} ${index + 1} ${t("up")}`} disabled={index === 0} onClick={() => onChange("footer", "quick_links", moveItem(footer.quick_links, index, index - 1))}><ArrowUp className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`${t("Move quick link")} ${index + 1} ${t("down")}`} disabled={index === footer.quick_links.length - 1} onClick={() => onChange("footer", "quick_links", moveItem(footer.quick_links, index, index + 1))}><ArrowDown className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`${t("Remove quick link")} ${index + 1}`} onClick={() => onChange("footer", "quick_links", footer.quick_links.filter((_, i) => i !== index))} className="text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /></Button>
              </div>
            </div>
          ))}
        </section>
        <section className="space-y-4 rounded-xl border border-border p-4">
          <h3 className="font-semibold text-foreground">{t("Policy links")}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {(["privacy", "returns", "shipping", "terms"] as const).map((key) => (
              <TextField key={key} label={policyLabel(key)} value={footer.policy_links[key]} onChange={(value) => onChange("footer", "policy_links", { ...footer.policy_links, [key]: value })} />
            ))}
          </div>
        </section>
        <section className="space-y-3 rounded-xl border border-border p-4">
          <h3 className="font-semibold text-foreground">{t("Payment methods")}</h3>
          <div className="flex flex-wrap gap-2">
            {paymentMethods.map(([key, label]) => (
              <label key={key} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm text-foreground">
                <Checkbox
                  checked={footer.payment_methods[key]}
                  onCheckedChange={(checked) =>
                    onChange("footer", "payment_methods", {
                      ...footer.payment_methods,
                      [key]: checked === true,
                    })
                  }
                />
                <span>{t(label)}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("The storefront uses its bundled local payment icons.")}
          </p>
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField lang="km" label="Copyright (Khmer)" value={footer.copyright_km} onChange={(value) => onChange("footer", "copyright_km", value)} />
          <TextField label="Copyright (English)" value={footer.copyright_en} onChange={(value) => onChange("footer", "copyright_en", value)} />
        </div>
      </div>
    );
  }

  const seo = settings.seo;
  return (
    <div className="space-y-6">
      <SectionHeading
        title="SEO"
        description="Set page metadata and social sharing defaults."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField lang="km" label="Site title (Khmer)" value={seo.site_title_km} onChange={(value) => onChange("seo", "site_title_km", value)} />
        <TextField label="Site title (English)" value={seo.site_title_en} onChange={(value) => onChange("seo", "site_title_en", value)} />
        <TextAreaField lang="km" label="Meta description (Khmer)" value={seo.meta_description_km} onChange={(value) => onChange("seo", "meta_description_km", value)} />
        <TextAreaField label="Meta description (English)" value={seo.meta_description_en} onChange={(value) => onChange("seo", "meta_description_en", value)} />
        <div className="md:col-span-2">
          <MediaPicker
            id="seo-og-image"
            label="Default share image (Open Graph)"
            value={seo.og_image}
            kind="banner_image"
            uploading={uploading === "seo-og-image"}
            onChange={(value) => onChange("seo", "og_image", value)}
            onUpload={onUpload}
          />
        </div>
        <TextField
          label="Keywords (comma-separated)"
          hint="Optional; up to 30 keywords."
          value={seo.keywords.join(", ")}
          onChange={(value) =>
            onChange(
              "seo",
              "keywords",
              value.split(",").map((keyword) => keyword.trim()).filter(Boolean)
            )
          }
        />
        <TextField
          label="Google Analytics ID"
          hint="Optional GA4 format, for example G-ABC1234567."
          value={seo.google_analytics_id}
          onChange={(value) => onChange("seo", "google_analytics_id", value)}
        />
      </div>
    </div>
  );
}
