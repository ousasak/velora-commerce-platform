import { requestData } from "@/lib/api";
import type { AdminReview, ReviewsListData } from "@/modules/reviews/reviews.types";

export async function loadReviews(
  params: URLSearchParams
): Promise<ReviewsListData> {
  return requestData<ReviewsListData>(
    `/admin/reviews?${params.toString()}`,
    undefined,
    "Unable to load reviews."
  );
}

export async function approveReview(id: number): Promise<AdminReview> {
  const result = await requestData<{ review: AdminReview }>(
    `/admin/reviews/${id}/approve`,
    { method: "POST" },
    "Unable to approve review."
  );
  return result.review;
}

export async function rejectReview(
  id: number,
  reason: string
): Promise<AdminReview> {
  const result = await requestData<{ review: AdminReview }>(
    `/admin/reviews/${id}/reject`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
    "Unable to reject review."
  );
  return result.review;
}
