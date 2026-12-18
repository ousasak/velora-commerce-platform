import { requestData } from "@/lib/api";
import type {
  SeoSettings,
  SettingsGroup,
  SiteBanner,
  SiteBannerPayload,
  SiteMediaKind,
  SiteSettingsData,
} from "@/modules/site-settings/site-settings.types";

export { ApiRequestError as SiteSettingsRequestError } from "@/lib/api";

export async function loadPublicSiteSettings(): Promise<SiteSettingsData> {
  return requestData<SiteSettingsData>("/site-settings");
}

export async function loadSiteSettings(): Promise<SiteSettingsData> {
  const groups = await Promise.all(
    (["branding", "contact", "footer", "seo"] as const).map(async (group) => {
      const result = await requestData<{
        group: SettingsGroup;
        data: SiteSettingsData[typeof group];
      }>(`/admin/site-settings/${group}`);
      return [group, result.data] as const;
    })
  );

  return Object.fromEntries(groups) as SiteSettingsData;
}

export async function loadSeoSettings(): Promise<SeoSettings> {
  const result = await requestData<{
    group: "seo";
    data: SeoSettings;
  }>("/admin/site-settings/seo");
  return result.data;
}

export async function saveSiteSettings<K extends SettingsGroup>(
  group: K,
  data: SiteSettingsData[K]
): Promise<{ group: K; data: SiteSettingsData[K] }> {
  return requestData(`/admin/site-settings/${group}`, {
    method: "PUT",
    body: JSON.stringify({ data }),
  });
}

export async function loadSiteBanners(): Promise<SiteBanner[]> {
  const result = await requestData<{ banners: SiteBanner[] }>("/admin/banners");
  return result.banners;
}

export async function createSiteBanner(
  banner: SiteBannerPayload
): Promise<SiteBanner> {
  const result = await requestData<{ banner: SiteBanner }>("/admin/banners", {
    method: "POST",
    body: JSON.stringify(banner),
  });
  return result.banner;
}

export async function updateSiteBanner(
  id: number,
  banner: SiteBannerPayload
): Promise<SiteBanner> {
  const result = await requestData<{ banner: SiteBanner }>(
    `/admin/banners/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(banner),
    }
  );
  return result.banner;
}

export async function deleteSiteBanner(id: number): Promise<void> {
  await requestData<null>(`/admin/banners/${id}`, { method: "DELETE" });
}

export async function reorderSiteBanners(ids: number[]): Promise<void> {
  await requestData<{ banners: SiteBanner[] }>("/admin/banners/reorder", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export async function uploadSiteMedia(
  file: File,
  kind: SiteMediaKind
): Promise<{ url: string; public_id: string; kind: SiteMediaKind }> {
  const formData = new FormData();
  formData.append("kind", kind);
  formData.append("file", file);

  return requestData<{ url: string; public_id: string; kind: SiteMediaKind }>(
    "/admin/media/site-settings",
    {
      method: "POST",
      body: formData,
    }
  );
}
