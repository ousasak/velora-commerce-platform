import { requestData } from "@/lib/api";
import type { AdminBrand } from "@/modules/brands/brands.types";

export async function loadBrands(): Promise<AdminBrand[]> {
  const result = await requestData<{ items: AdminBrand[] }>(
    "/admin/brands",
    undefined,
    "Unable to load brands."
  );
  return result.items ?? [];
}

export async function saveBrand(
  id: number | null,
  body: {
    name: string;
    description: string | null;
    is_active: boolean;
    sort_order: number;
  }
): Promise<AdminBrand> {
  const path = id ? `/admin/brands/${id}` : "/admin/brands";
  const result = await requestData<{ brand: AdminBrand }>(
    path,
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    },
    "Unable to save brand."
  );
  return result.brand;
}

export async function uploadBrandLogo(
  id: number,
  file: File
): Promise<AdminBrand> {
  const logoForm = new FormData();
  logoForm.append("logo", file);
  const result = await requestData<{ brand: AdminBrand }>(
    `/admin/brands/${id}/logo`,
    {
      method: "POST",
      body: logoForm,
    },
    "Unable to upload brand logo."
  );
  return result.brand;
}

export async function toggleBrandActive(
  id: number,
  isActive: boolean
): Promise<AdminBrand> {
  const result = await requestData<{ brand: AdminBrand }>(
    `/admin/brands/${id}`,
    {
      method: "PUT",
      body: JSON.stringify({ is_active: isActive }),
    },
    "Unable to update brand status."
  );
  return result.brand;
}

export async function deleteBrand(id: number): Promise<void> {
  await requestData<null>(
    `/admin/brands/${id}`,
    { method: "DELETE" },
    "Unable to delete brand."
  );
}
