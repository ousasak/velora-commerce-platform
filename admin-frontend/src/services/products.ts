import { api, requestData } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AdminProduct,
  CatalogOptionsData,
  ProductsListData,
} from "@/modules/products/products.types";

export type CloudinarySignature = {
  mode?: "cloudinary" | "local";
  cloud_name?: string;
  api_key?: string;
  timestamp?: number;
  folder?: string;
  signature?: string;
  upload_url: string;
};

export type CloudinaryUploadResult = {
  secure_url: string;
  public_id: string;
  width?: number;
  height?: number;
  format?: string;
};

export async function loadCatalogOptions(): Promise<CatalogOptionsData> {
  return requestData<CatalogOptionsData>(
    "/admin/catalog/options",
    undefined,
    "Unable to load catalog options."
  );
}

export async function loadProducts(
  params: URLSearchParams
): Promise<ProductsListData> {
  return requestData<ProductsListData>(
    `/admin/products?${params.toString()}`,
    undefined,
    "Unable to load products."
  );
}

export async function saveProduct(
  id: number | null,
  body: Record<string, unknown>
): Promise<AdminProduct> {
  const path = id ? `/admin/products/${id}` : "/admin/products";
  const result = await requestData<{ product: AdminProduct }>(
    path,
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    },
    "Unable to save product."
  );
  return result.product;
}

export async function deleteProduct(id: number): Promise<void> {
  await requestData<null>(
    `/admin/products/${id}`,
    { method: "DELETE" },
    "Unable to delete product."
  );
}

export async function toggleProductActive(
  id: number,
  isActive: boolean
): Promise<AdminProduct> {
  const result = await requestData<{ product: AdminProduct }>(
    `/admin/products/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_active: isActive }),
    },
    "Unable to update product status."
  );
  return result.product;
}

export async function uploadProductImageToCloudinary(
  file: File
): Promise<CloudinaryUploadResult> {
  const { ok, payload } = await api<CloudinarySignature>(
    "/admin/media/cloudinary-signature",
    { method: "POST", body: "{}" }
  );

  if (!ok || !payload.success || !payload.data) {
    throw new Error(payload.message || "Unable to initialize image upload.");
  }

  const signed = payload.data;
  if (signed.mode === "local" || !signed.cloud_name || !signed.api_key || !signed.signature) {
    const localForm = new FormData();
    localForm.append("file", file);

    return requestData<CloudinaryUploadResult>(
      "/admin/media/local-upload",
      {
        method: "POST",
        body: localForm,
      },
      "Local image upload failed."
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.api_key);
  formData.append("timestamp", String(signed.timestamp ?? ""));
  formData.append("signature", signed.signature);
  formData.append("folder", signed.folder ?? "");

  const response = await fetch(signed.upload_url, {
    method: "POST",
    body: formData,
  });

  const result = (await response.json()) as CloudinaryUploadResult & {
    error?: { message?: string };
  };

  if (!response.ok || !result.secure_url) {
    throw new Error(result.error?.message || "Cloudinary upload failed.");
  }

  return result;
}

export async function attachProductImage(
  productId: number,
  path: string,
  altText?: string
): Promise<ApiResponse<{ product: unknown }>> {
  const { ok, payload } = await api<{ product: unknown }>(
    `/admin/products/${productId}/images`,
    {
      method: "POST",
      body: JSON.stringify({
        path,
        alt_text: altText ?? null,
        is_primary: true,
      }),
    }
  );

  if (!ok || !payload.success) {
    throw new Error(payload.message || "Unable to attach product image.");
  }

  return payload;
}
