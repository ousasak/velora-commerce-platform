import { requestData } from "@/lib/api";
import type { AdminCategory, CategoriesListData } from "@/modules/categories/categories.types";

export async function loadCategories(
  params: URLSearchParams
): Promise<CategoriesListData> {
  return requestData<CategoriesListData>(
    `/admin/categories?${params.toString()}`,
    undefined,
    "Unable to load categories."
  );
}

export async function saveCategory(
  id: number | null,
  body: {
    parent_id: number | null;
    name: string;
    slug?: string | null;
    description?: string | null;
    image?: string | null;
    is_active: boolean;
    sort_order: number;
    meta_title?: string | null;
    meta_description?: string | null;
  }
): Promise<AdminCategory> {
  const result = await requestData<{ category: AdminCategory }>(
    id ? `/admin/categories/${id}` : "/admin/categories",
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    },
    "Unable to save category."
  );
  return result.category;
}

export async function deleteCategory(id: number): Promise<void> {
  await requestData<null>(
    `/admin/categories/${id}`,
    { method: "DELETE" },
    "Unable to delete category."
  );
}
