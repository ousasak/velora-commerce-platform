export type PublicSiteBanner = {
  id: number;
  media_type: "image" | "video";
  media_url: string;
  mobile_media_url: string | null;
  poster_url: string | null;
  eyebrow_km: string | null;
  eyebrow_en: string | null;
  headline_km: string;
  headline_en: string;
  subtitle_km: string | null;
  subtitle_en: string | null;
  button_text_km: string | null;
  button_text_en: string | null;
  button_url: string | null;
  text_align: "left" | "center" | "right";
  overlay_opacity: number;
};

export type PublicStoreActivity = {
  id: number;
  title_en: string;
  title_km: string;
  description_en: string | null;
  description_km: string | null;
  image_url: string;
  activity_type: string;
  location: string | null;
  activity_date: string | null;
  link_url: string | null;
  sort_order: number;
};
