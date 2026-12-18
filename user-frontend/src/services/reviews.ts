import { api } from "@/lib/api";
import type {
  ProductReviewItem,
  ProductReviewsPayload,
} from "@/modules/products/products.types";

export async function fetchProductReviews(
  productKey: string,
  page = 1,
  perPage = 8
) {
  return api<ProductReviewsPayload>(
    `/products/${encodeURIComponent(productKey)}/reviews?page=${page}&per_page=${perPage}`,
    { method: "GET" }
  );
}

export async function submitProductReview(
  productKey: string,
  input: {
    rating: number;
    title: string;
    body: string;
    skin_type?: string | null;
    shade?: string | null;
  }
) {
  return api<{ review: ProductReviewItem }>(
    `/products/${encodeURIComponent(productKey)}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export async function updateCustomerReview(
  reviewId: number,
  input: {
    rating: number;
    title: string;
    body: string;
    skin_type?: string | null;
    shade?: string | null;
  }
) {
  return api<{ review: ProductReviewItem }>(`/reviews/${reviewId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}
