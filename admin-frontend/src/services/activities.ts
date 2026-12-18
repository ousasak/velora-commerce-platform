import { requestData } from "@/lib/api";
import { uploadSiteMedia } from "@/services/site-settings";
import type {
  StoreActivity,
  StoreActivityFilters,
  StoreActivityPayload,
} from "@/modules/activities/activities.types";

export async function loadStoreActivities(
  filters: StoreActivityFilters = {}
): Promise<StoreActivity[]> {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.activity_type) params.set("activity_type", filters.activity_type);
  if (filters.is_active) params.set("is_active", filters.is_active);

  const query = params.toString();
  const result = await requestData<{ activities: StoreActivity[] }>(
    `/admin/activities${query ? `?${query}` : ""}`
  );
  return result.activities;
}

export async function createStoreActivity(
  payload: StoreActivityPayload
): Promise<StoreActivity> {
  const result = await requestData<{ activity: StoreActivity }>(
    "/admin/activities",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return result.activity;
}

export async function updateStoreActivity(
  id: number,
  payload: StoreActivityPayload
): Promise<StoreActivity> {
  const result = await requestData<{ activity: StoreActivity }>(
    `/admin/activities/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  return result.activity;
}

export async function deleteStoreActivity(id: number): Promise<void> {
  await requestData<null>(`/admin/activities/${id}`, { method: "DELETE" });
}

export async function reorderStoreActivities(
  ids: number[]
): Promise<StoreActivity[]> {
  const result = await requestData<{ activities: StoreActivity[] }>(
    "/admin/activities/reorder",
    {
      method: "POST",
      body: JSON.stringify({ ids }),
    }
  );
  return result.activities;
}

export async function uploadStoreActivityImage(
  file: File
): Promise<{ url: string; public_id: string }> {
  const uploaded = await uploadSiteMedia(file, "activity_image");
  return {
    url: uploaded.url,
    public_id: uploaded.public_id,
  };
}
