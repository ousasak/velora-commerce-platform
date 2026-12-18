export type SettingsGroup = "branding" | "contact" | "footer" | "seo";

export type BrandingSettings = {
  logo_light: string | null;
  logo_dark: string | null;
  favicon: string | null;
  primary_color: string;
  secondary_color: string;
};

export type ContactSettings = {
  phone: string;
  whatsapp_url: string;
  email: string;
  address_km: string;
  address_en: string;
  map_url: string;
  facebook_url: string;
  instagram_url: string;
  tiktok_url: string;
  telegram_url: string;
  business_hours_km: string;
  business_hours_en: string;
};

export type FooterQuickLink = {
  label_km: string;
  label_en: string;
  url: string;
};

export type FooterSettings = {
  about_km: string;
  about_en: string;
  quick_links: FooterQuickLink[];
  policy_links: {
    privacy: string;
    returns: string;
    shipping: string;
    terms: string;
  };
  payment_methods: {
    aba: boolean;
    acleda: boolean;
    wing: boolean;
    khqr: boolean;
    cash_on_delivery: boolean;
  };
  copyright_km: string;
  copyright_en: string;
};

export type SeoSettings = {
  site_title_km: string;
  site_title_en: string;
  meta_description_km: string;
  meta_description_en: string;
  og_image: string;
  keywords: string[];
  google_analytics_id: string;
};

export type SiteSettingsData = {
  branding: BrandingSettings;
  contact: ContactSettings;
  footer: FooterSettings;
  seo: SeoSettings;
};

export type SiteBanner = {
  id: number | null;
  media_type: "image" | "video";
  media_url: string;
  mobile_media_url: string | null;
  poster_url: string | null;
  eyebrow_km: string;
  eyebrow_en: string;
  headline_km: string;
  headline_en: string;
  subtitle_km: string;
  subtitle_en: string;
  button_text_km: string;
  button_text_en: string;
  button_url: string;
  text_align: "left" | "center" | "right";
  overlay_opacity: number;
  is_active: boolean;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
};

export type SiteBannerPayload = Omit<SiteBanner, "id" | "media_type">;

export type SiteMediaKind =
  | "logo"
  | "favicon"
  | "banner_image"
  | "banner_video"
  | "poster"
  | "activity_image";
