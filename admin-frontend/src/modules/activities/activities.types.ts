export type StoreActivityType =
  | "promotion"
  | "event"
  | "exhibition"
  | "launch"
  | "community";

export type StoreActivity = {
  id: number;
  title_en: string;
  title_km: string;
  description_en: string | null;
  description_km: string | null;
  image_url: string;
  cloudinary_public_id: string | null;
  activity_type: StoreActivityType;
  location: string | null;
  activity_date: string | null;
  link_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
};

export type StoreActivityPayload = {
  title_en: string;
  title_km: string;
  description_en: string | null;
  description_km: string | null;
  image_url: string;
  cloudinary_public_id?: string | null;
  activity_type: StoreActivityType;
  location: string | null;
  activity_date: string | null;
  link_url: string | null;
  is_active: boolean;
  sort_order?: number;
};

export type StoreActivityFilters = {
  search?: string;
  activity_type?: string;
  is_active?: string;
};
