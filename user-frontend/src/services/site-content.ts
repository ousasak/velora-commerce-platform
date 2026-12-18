import { laravelApiUrl } from "@/server/session";
import type {
  PublicSiteBanner,
  PublicStoreActivity,
} from "@/modules/home/home.types";

type SiteBannersResponse = {
  success: boolean;
  data?: {
    banners?: PublicSiteBanner[];
  };
};

type StoreActivitiesResponse = {
  success: boolean;
  data?: {
    activities?: PublicStoreActivity[];
  };
};

export async function fetchSiteBanners(): Promise<PublicSiteBanner[]> {
  try {
    const response = await fetch(laravelApiUrl("/banners"), {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return [];

    const payload = (await response.json()) as SiteBannersResponse;
    return payload.success && Array.isArray(payload.data?.banners)
      ? payload.data.banners
      : [];
  } catch {
    return [];
  }
}

export async function fetchStoreActivities(): Promise<PublicStoreActivity[]> {
  try {
    const response = await fetch(laravelApiUrl("/activities"), {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return [];

    const payload = (await response.json()) as StoreActivitiesResponse;
    return payload.success && Array.isArray(payload.data?.activities)
      ? payload.data.activities
      : [];
  } catch {
    return [];
  }
}
